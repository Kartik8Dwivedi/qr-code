import { StatusCodes } from 'http-status-codes';

import { QrService } from '../Services/index.js';
import { sendSuccess } from '../Utils/index.js';

/**
 * HTTP adapters for the trackable-QR feature. Thin by design: read the validated
 * request, delegate to the service, shape the response. One shared (stateless)
 * service instance is fine.
 */
const qrService = new QrService();

export const createQr = async (req, res) => {
  const qr = await qrService.create(req.body);
  sendSuccess(res, { statusCode: StatusCodes.CREATED, data: qr, message: 'QR code created' });
};

export const listQrs = async (req, res) => {
  const { items, meta } = await qrService.list(req.query);
  sendSuccess(res, { data: items, meta, message: 'QR codes fetched' });
};

export const getQr = async (req, res) => {
  const qr = await qrService.getById(req.params.id);
  sendSuccess(res, { data: qr });
};

export const updateQr = async (req, res) => {
  const qr = await qrService.update(req.params.id, req.body);
  sendSuccess(res, { data: qr, message: 'QR code updated' });
};

export const deleteQr = async (req, res) => {
  const result = await qrService.remove(req.params.id);
  sendSuccess(res, { data: result, message: 'QR code deleted' });
};

export const getQrAnalytics = async (req, res) => {
  const analytics = await qrService.getAnalytics(req.params.id, { period: req.query.period });
  sendSuccess(res, { data: analytics });
};

/**
 * Streams the QR image straight from Short.io. This proxy is what keeps the
 * Short.io API key server-side while still letting the browser render/download
 * the image via a plain URL.
 */
export const getQrImage = async (req, res) => {
  const { buffer, contentType } = await qrService.getQrImage(req.params.id, { type: req.query.format });

  res.set('Content-Type', contentType);
  // QR images never change for a link, so allow long-lived browser caching.
  res.set('Cache-Control', 'public, max-age=86400, immutable');
  if (req.query.download) {
    res.set('Content-Disposition', `attachment; filename="qr-${req.params.id}.${req.query.format}"`);
  }
  res.status(StatusCodes.OK).send(buffer);
};
