// Shapes returned by the microservice. Kept in one place so pages and
// components share a single source of truth.

export type QrStatus = "active" | "archived";

export interface QrCode {
  id: string;
  title: string;
  destinationUrl: string;
  shortUrl: string;
  slug: string;
  status: QrStatus;
  clicks: number;
  qrImageUrl: string; // relative path on the backend, e.g. /api/v1/qr-codes/:id/image
  createdAt: string;
  updatedAt: string;
}

export interface PageMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface AnalyticsBreakdown {
  label: string;
  value: number;
}

export interface QrAnalytics {
  totalClicks: number;
  humanClicks: number | null;
  botClicks: number | null;
  totalClicksChange: string | null;
  humanClicksChange: string | null;
  lastClick: string | null;
  byCountry: AnalyticsBreakdown[];
  byCity: AnalyticsBreakdown[];
  byBrowser: AnalyticsBreakdown[];
  byOs: AnalyticsBreakdown[];
  byDevice: AnalyticsBreakdown[];
  byReferrer: AnalyticsBreakdown[];
  clicksChart: { date: string | null; clicks: number }[];
}

export interface CreateQrInput {
  destinationUrl: string;
  title?: string;
  slug?: string;
}

export interface UpdateQrInput {
  destinationUrl?: string;
  title?: string;
}

export interface ListQrParams {
  page?: number;
  limit?: number;
  search?: string;
  status?: QrStatus;
}
