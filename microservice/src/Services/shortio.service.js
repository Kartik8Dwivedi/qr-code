import { StatusCodes } from 'http-status-codes';

import AppConfig from '../Config/AppConfig.js';
import logger from '../Config/logger.js';
import AppError, { ConflictError } from '../Utils/errors/AppError.js';

const { SHORTIO } = AppConfig;

// Abort any Short.io call that takes too long so requests never hang.
const REQUEST_TIMEOUT_MS = 10_000;

// QR images encode the (stable) short URL, so they never change for a link.
// Cache the bytes in-process to avoid re-hitting Short.io on every render —
// the dashboard alone would otherwise fire one QR request per row.
const qrImageCache = new Map();

// Short-lived cache of per-link click totals so the dashboard (one stats call
// per row) stays responsive without showing badly stale numbers.
const clickCountCache = new Map();
const CLICK_TTL_MS = 30_000;

/**
 * Gateway for the Short.io REST API. This is the ONLY place that talks to
 * Short.io and the ONLY place the secret API key is used — keeping it in one
 * server-side module is what satisfies the "never expose the key to the
 * frontend" requirement.
 *
 * It speaks two hosts:
 *   - api.short.io          → link CRUD + QR image generation
 *   - statistics.short.io   → click analytics
 *
 * Every method returns plain data (or a Buffer for the QR image) and throws an
 * {@link AppError} on failure, so callers never deal with raw fetch/Response.
 */
class ShortioService {
  constructor(config = SHORTIO) {
    this.config = config;
    this.authHeader = { Authorization: config.API_KEY };
  }

  /**
   * Low-level JSON request helper. Normalises Short.io's failure responses into
   * AppErrors with sensible HTTP status codes for our own clients.
   */
  async #request(url, { method = 'GET', body, accept = 'application/json' } = {}) {
    let res;
    try {
      res = await fetch(url, {
        method,
        headers: {
          ...this.authHeader,
          accept,
          ...(body ? { 'content-type': 'application/json' } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch (err) {
      logger.error('Short.io request failed (network):', err);
      throw new AppError('QR provider is unreachable', StatusCodes.BAD_GATEWAY);
    }

    if (!res.ok) {
      throw await this.#toError(res);
    }

    if (res.status === StatusCodes.NO_CONTENT) return null;
    return res.json();
  }

  /** Map a non-2xx Short.io response to the appropriate AppError. */
  async #toError(res) {
    const payload = await res.json().catch(() => ({}));
    const message = payload.error || payload.message || 'QR provider request failed';

    // Slug already taken by a different destination.
    if (res.status === StatusCodes.CONFLICT) {
      return new ConflictError('That custom slug is already in use — try another');
    }
    // A bad/expired key or a domain the key can't access is OUR misconfiguration,
    // so surface it as a 502 rather than leaking a 401 to the client.
    if (res.status === StatusCodes.UNAUTHORIZED || res.status === StatusCodes.FORBIDDEN) {
      logger.error('Short.io auth/access error:', message);
      return new AppError('QR provider rejected the request', StatusCodes.BAD_GATEWAY);
    }
    if (res.status === StatusCodes.NOT_FOUND) {
      return new AppError('Link not found on the QR provider', StatusCodes.NOT_FOUND);
    }
    if (res.status === StatusCodes.BAD_REQUEST) {
      return new AppError(message, StatusCodes.BAD_REQUEST);
    }
    logger.error(`Short.io error ${res.status}:`, message);
    return new AppError('QR provider request failed', StatusCodes.BAD_GATEWAY);
  }

  /**
   * Normalise a Short.io link object into the stable shape the rest of the app
   * relies on. Short.io's real response varies (e.g. `id` is a string, the
   * domain id may be absent or capitalised), so we absorb all of that here.
   */
  #normalizeLink(link = {}) {
    return {
      idString: link.idString || link.id,
      linkId: String(link.id ?? link.idString ?? ''),
      domainId: link.DomainId ?? link.domainId ?? this.config.DOMAIN_ID,
      originalURL: link.originalURL,
      shortURL: link.shortURL || link.secureShortURL,
      path: link.path,
      title: link.title || '',
    };
  }

  /** Create a dynamic short link. Returns a normalised link object. */
  async createLink({ destinationUrl, slug, title }) {
    const raw = await this.#request(`${this.config.API_URL}/links`, {
      method: 'POST',
      body: {
        originalURL: destinationUrl,
        domain: this.config.DOMAIN,
        ...(slug ? { path: slug } : {}),
        ...(title ? { title } : {}),
        allowDuplicates: false,
      },
    });
    return this.#normalizeLink(raw);
  }

  /** Fetch a single link by its string id. */
  async getLink(idString) {
    const raw = await this.#request(`${this.config.API_URL}/links/${encodeURIComponent(idString)}`);
    return this.#normalizeLink(raw);
  }

  /**
   * Update the destination URL and/or title. Because the link is dynamic,
   * changing `originalURL` does NOT change the short URL or the QR image.
   */
  async updateLink(idString, { destinationUrl, title }) {
    const raw = await this.#request(`${this.config.API_URL}/links/${encodeURIComponent(idString)}`, {
      method: 'POST',
      body: {
        ...(destinationUrl !== undefined ? { originalURL: destinationUrl } : {}),
        ...(title !== undefined ? { title } : {}),
      },
    });
    return this.#normalizeLink(raw);
  }

  /** Permanently delete a link on Short.io. */
  async deleteLink(idString) {
    return this.#request(`${this.config.API_URL}/links/${encodeURIComponent(idString)}`, {
      method: 'DELETE',
    });
  }

  /**
   * Full analytics for one link (totals + breakdowns by country/browser/device/
   * referrer + clicks over time).
   * @param {string} idString
   * @param {{ period?: string }} [opts]
   */
  async getLinkStatistics(idString, { period = 'total' } = {}) {
    const url = new URL(`${this.config.STATS_URL}/statistics/link/${encodeURIComponent(idString)}`);
    url.searchParams.set('period', period);
    return this.#request(url.toString(), { method: 'GET' });
  }

  /**
   * Total click count for a single link, read from the per-link statistics
   * endpoint (the batch domain endpoint only keys on numeric ids, which this
   * account doesn't expose). Cached briefly and degrades to 0 on failure so the
   * dashboard never blocks on it.
   * @param {string} idString
   */
  async getLinkClicks(idString) {
    const cached = clickCountCache.get(idString);
    if (cached && cached.expires > Date.now()) return cached.value;

    try {
      const stats = await this.getLinkStatistics(idString, { period: 'total' });
      const value = Number(stats?.totalClicks ?? stats?.clicks ?? 0);
      clickCountCache.set(idString, { value, expires: Date.now() + CLICK_TTL_MS });
      return value;
    } catch (err) {
      logger.warn(`Failed to fetch click count for ${idString}:`, err.message);
      return cached?.value ?? 0;
    }
  }

  /**
   * Generate the QR image for a link. Returns the raw bytes plus content type so
   * the controller can stream it straight to the browser.
   * @param {string} idString
   * @param {{ type?: 'png' | 'svg' }} [opts]
   * @returns {Promise<{ buffer: Buffer, contentType: string }>}
   */
  async getQrImage(idString, { type = 'png' } = {}) {
    const cacheKey = `${idString}:${type}`;
    const cached = qrImageCache.get(cacheKey);
    if (cached) return cached;

    const url = `${this.config.API_URL}/links/qr/${encodeURIComponent(idString)}`;
    let res;
    try {
      res = await fetch(url, {
        method: 'POST',
        headers: { ...this.authHeader, 'content-type': 'application/json' },
        body: JSON.stringify({ type }),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch (err) {
      logger.error('Short.io QR request failed (network):', err);
      throw new AppError('QR provider is unreachable', StatusCodes.BAD_GATEWAY);
    }

    if (!res.ok) throw await this.#toError(res);

    // Short.io sometimes returns the image as application/octet-stream. Trust the
    // format we asked for instead, otherwise the browser (with nosniff) won't
    // render it as an image.
    const upstream = res.headers.get('content-type') || '';
    const contentType = upstream.startsWith('image/')
      ? upstream
      : type === 'svg'
        ? 'image/svg+xml'
        : 'image/png';
    const result = { buffer: Buffer.from(await res.arrayBuffer()), contentType };
    qrImageCache.set(cacheKey, result);
    return result;
  }
}

export default ShortioService;
