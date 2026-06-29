import type {
  CreateQrInput,
  ListQrParams,
  PageMeta,
  QrAnalytics,
  QrCode,
  UpdateQrInput,
} from "./types";

// Base URL of the microservice. Override per-environment via .env.local.
export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/$/, "") ?? "http://localhost:3001";

/** Error carrying the backend's message + optional field-level validation details. */
export class ApiError extends Error {
  status: number;
  details?: { source?: string; path?: string; message: string }[];

  constructor(
    message: string,
    status: number,
    details?: ApiError["details"]
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.details = details;
  }
}

interface Envelope<T> {
  success: boolean;
  message: string;
  data: T;
  meta?: PageMeta;
}

async function request<T>(path: string, init?: RequestInit): Promise<Envelope<T>> {
  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      headers: { "Content-Type": "application/json", ...init?.headers },
      cache: "no-store",
    });
  } catch {
    throw new ApiError("Cannot reach the server. Is the API running?", 0);
  }

  const payload = await res.json().catch(() => ({}));
  if (!res.ok || payload?.success === false) {
    throw new ApiError(
      payload?.message || "Request failed",
      res.status,
      payload?.details
    );
  }
  return payload as Envelope<T>;
}

/** Absolute URL for a QR image (used by <img> and download links). */
export function qrImageUrl(
  id: string,
  opts: { format?: "png" | "svg"; download?: boolean } = {}
): string {
  const params = new URLSearchParams();
  if (opts.format) params.set("format", opts.format);
  if (opts.download) params.set("download", "true");
  const qs = params.toString();
  return `${API_BASE_URL}/api/v1/qr-codes/${id}/image${qs ? `?${qs}` : ""}`;
}

export async function listQrCodes(
  params: ListQrParams = {}
): Promise<{ items: QrCode[]; meta: PageMeta }> {
  const qs = new URLSearchParams();
  if (params.page) qs.set("page", String(params.page));
  if (params.limit) qs.set("limit", String(params.limit));
  if (params.search) qs.set("search", params.search);
  if (params.status) qs.set("status", params.status);
  const query = qs.toString();
  const res = await request<QrCode[]>(`/api/v1/qr-codes${query ? `?${query}` : ""}`);
  return { items: res.data, meta: res.meta as PageMeta };
}

export async function getQrCode(id: string): Promise<QrCode> {
  return (await request<QrCode>(`/api/v1/qr-codes/${id}`)).data;
}

export async function createQrCode(input: CreateQrInput): Promise<QrCode> {
  return (
    await request<QrCode>(`/api/v1/qr-codes`, {
      method: "POST",
      body: JSON.stringify(input),
    })
  ).data;
}

export async function updateQrCode(id: string, input: UpdateQrInput): Promise<QrCode> {
  return (
    await request<QrCode>(`/api/v1/qr-codes/${id}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    })
  ).data;
}

export async function deleteQrCode(id: string): Promise<void> {
  await request<{ id: string }>(`/api/v1/qr-codes/${id}`, { method: "DELETE" });
}

export async function getQrAnalytics(
  id: string,
  period = "total"
): Promise<QrAnalytics> {
  return (await request<QrAnalytics>(`/api/v1/qr-codes/${id}/analytics?period=${period}`)).data;
}
