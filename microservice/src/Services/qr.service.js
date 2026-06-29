import CrudService from './crud.service.js';
import ShortioService from './shortio.service.js';
import { QrRepository } from '../Repository/index.js';

/**
 * Business logic for trackable QR codes.
 *
 * It coordinates two collaborators:
 *   - {@link QrRepository}  → our local mapping/metadata (list, search, ownership)
 *   - {@link ShortioService} → the real short link, QR image, and analytics
 *
 * It extends {@link CrudService} only to reuse `this.repository`; every method is
 * overridden because each operation has a Short.io side effect.
 */
class QrService extends CrudService {
  /**
   * @param {{ qrRepository?: QrRepository, shortioService?: ShortioService }} [deps]
   */
  constructor({ qrRepository = new QrRepository(), shortioService = new ShortioService() } = {}) {
    super(qrRepository);
    this.shortio = shortioService;
  }

  /** Create the Short.io link, then persist the local mapping. */
  async create({ destinationUrl, title, slug }) {
    const link = await this.shortio.createLink({ destinationUrl, title, slug });

    const doc = await this.repository.create({
      shortioIdString: link.idString,
      shortioLinkId: link.linkId,
      domainId: link.domainId,
      title: link.title || title || '',
      destinationUrl: link.originalURL || destinationUrl,
      shortUrl: link.shortURL,
      slug: link.path,
    });

    return this.#toResponse(doc, 0);
  }

  /** Paginated list, enriched with live click counts from Short.io. */
  async list({ search, status, page, limit } = {}) {
    const { items, meta } = await this.repository.searchAndPaginate(
      { search, status },
      { page, limit }
    );

    const clicks = await Promise.all(items.map((doc) => this.shortio.getLinkClicks(doc.shortioIdString)));

    return {
      items: items.map((doc, i) => this.#toResponse(doc, clicks[i])),
      meta,
    };
  }

  /**
   * Single QR. The click total is intentionally not fetched here (the detail
   * page reads it from the analytics endpoint) so this stays a fast DB-only read.
   */
  async getById(id) {
    const doc = await this.repository.findByIdOrFail(id);
    return this.#toResponse(doc, 0);
  }

  /** Edit destination URL and/or title — the short URL and QR stay unchanged. */
  async update(id, { destinationUrl, title }) {
    const doc = await this.repository.findByIdOrFail(id);

    await this.shortio.updateLink(doc.shortioIdString, { destinationUrl, title });

    const updated = await this.repository.update(id, {
      ...(destinationUrl !== undefined ? { destinationUrl } : {}),
      ...(title !== undefined ? { title } : {}),
    });

    return this.#toResponse(updated, 0);
  }

  /** Delete on Short.io, then remove the local mapping. */
  async remove(id) {
    const doc = await this.repository.findByIdOrFail(id);

    try {
      await this.shortio.deleteLink(doc.shortioIdString);
    } catch (err) {
      // If it's already gone upstream, still clean up locally; rethrow anything else.
      if (err.statusCode !== 404) throw err;
    }

    await this.repository.destroy(id);
    return { id };
  }

  /** Full analytics for a QR, normalised into a stable, frontend-friendly shape. */
  async getAnalytics(id, { period } = {}) {
    const doc = await this.repository.findByIdOrFail(id);
    const raw = await this.shortio.getLinkStatistics(doc.shortioIdString, { period });
    return normaliseAnalytics(raw);
  }

  /** Stream-ready QR image bytes for a QR. */
  async getQrImage(id, { type } = {}) {
    const doc = await this.repository.findByIdOrFail(id);
    return this.shortio.getQrImage(doc.shortioIdString, { type });
  }

  /** Shape a Mongoose document into the public API response. */
  #toResponse(doc, clicks) {
    const json = doc.toJSON();
    return {
      id: json.id,
      title: json.title,
      destinationUrl: json.destinationUrl,
      shortUrl: json.shortUrl,
      slug: json.slug,
      status: json.status,
      clicks,
      qrImageUrl: `/api/v1/qr-codes/${json.id}/image`,
      createdAt: json.createdAt,
      updatedAt: json.updatedAt,
    };
  }
}

/**
 * Map Short.io's real statistics payload into a stable, frontend-friendly shape.
 * Short.io returns breakdowns as top-level arrays (`country`, `browser`, `os`,
 * `device`, `referer`, `city`) of `{ <field>, score }`, and the time series as
 * `clickStatistics.datasets[0].data` of `{ x, y }`. We tolerate the older nested
 * shape too, in case a different plan/endpoint returns it.
 */
const normaliseAnalytics = (raw = {}) => {
  const s = raw.statistics ?? raw ?? {};

  const breakdown = (rows, labelKeys) =>
    (Array.isArray(rows) ? rows : []).map((row) => ({
      label: labelKeys.map((k) => row[k]).find((v) => v != null && v !== '') ?? 'Unknown',
      value: Number(row.score ?? row.clicks ?? row.value ?? 0),
    }));

  const clicksChart = (s.clickStatistics?.datasets?.[0]?.data ?? s.clicksChart ?? []).map((p) => ({
    date: p.x ?? p.date ?? null,
    clicks: Number(p.y ?? p.clicks ?? 0),
  }));

  // This stats endpoint has no last-click timestamp, so approximate it from the
  // most recent non-zero bucket in the time series.
  const lastActive = [...clicksChart].reverse().find((p) => p.clicks > 0);

  const totalClicks = Number(s.totalClicks ?? s.clicks ?? 0);
  const humanClicks = s.humanClicks != null ? Number(s.humanClicks) : null;

  return {
    totalClicks,
    humanClicks,
    botClicks: humanClicks != null ? Math.max(0, totalClicks - humanClicks) : null,
    totalClicksChange: s.totalClicksChange ?? null,
    humanClicksChange: s.humanClicksChange ?? null,
    lastClick: s.lastClick ?? lastActive?.date ?? null,
    byCountry: breakdown(s.country ?? s.byCountry, ['countryName', 'country']),
    byCity: breakdown(s.city, ['name', 'city']),
    byBrowser: breakdown(s.browser ?? s.byBrowser, ['browser']),
    byOs: breakdown(s.os, ['os']),
    byDevice: breakdown(s.device ?? s.byDevice, ['device']),
    byReferrer: breakdown(s.referer ?? s.byReferrer, ['referer', 'referrer']).map((r) => ({
      ...r,
      label: r.label === 'Unknown' ? 'Direct' : r.label,
    })),
    clicksChart,
  };
};

export default QrService;
