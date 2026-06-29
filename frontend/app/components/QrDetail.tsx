"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import { useEffect, useState } from "react";

import { ApiError, deleteQrCode, getQrAnalytics, getQrCode, qrImageUrl } from "../lib/api";
import type { QrAnalytics, QrCode } from "../lib/types";
import { Analytics } from "./Analytics";
import { CopyButton } from "./CopyButton";
import { DeleteDialog } from "./DeleteDialog";
import { useToast } from "./Toast";
import { Badge, Button, Card, LinkButton, PageHeader, Spinner } from "./ui";

export function QrDetail({ id }: { id: string }) {
  const router = useRouter();
  const toast = useToast();
  const [qr, setQr] = useState<QrCode | null>(null);
  const [analytics, setAnalytics] = useState<QrAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const [qrData, analyticsData] = await Promise.all([
          getQrCode(id),
          getQrAnalytics(id).catch(() => null), // analytics is non-critical
        ]);
        if (!active) return;
        setQr(qrData);
        setAnalytics(analyticsData);
      } catch (err) {
        if (active) setError(err instanceof ApiError ? err.message : "Failed to load QR code");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [id]);

  const onDelete = async () => {
    try {
      await deleteQrCode(id);
      toast.success("QR code deleted successfully");
      router.push("/qr-codes");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to delete");
    }
  };

  if (loading) {
    return (
      <div className="flex items-center gap-2 py-16 text-sm text-zinc-500">
        <Spinner /> Loading…
      </div>
    );
  }

  if (error || !qr) {
    return (
      <Card>
        <p className="text-sm text-red-600">{error ?? "QR code not found"}</p>
        <LinkButton href="/qr-codes" variant="secondary" className="mt-3">
          Back to dashboard
        </LinkButton>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={qr.title || qr.slug}
        subtitle="QR detail & analytics"
        action={
          <div className="flex gap-2">
            <LinkButton href={`/qr-codes/${qr.id}/edit`} variant="secondary">
              Edit
            </LinkButton>
            <Button variant="danger" onClick={() => setConfirmOpen(true)}>
              Delete
            </Button>
          </div>
        }
      />

      <div className="grid gap-6 md:grid-cols-[260px_1fr]">
        <Card className="flex flex-col items-center gap-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={qrImageUrl(qr.id)}
            alt="QR code"
            className="h-48 w-48 rounded-lg bg-white object-contain p-2"
          />
          <div className="flex w-full gap-2">
            <a
              href={qrImageUrl(qr.id, { format: "png", download: true })}
              className="flex-1 rounded-lg border border-zinc-300 px-3 py-1.5 text-center text-xs font-medium hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-800"
            >
              Download PNG
            </a>
            <a
              href={qrImageUrl(qr.id, { format: "svg", download: true })}
              className="flex-1 rounded-lg border border-zinc-300 px-3 py-1.5 text-center text-xs font-medium hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-800"
            >
              Download SVG
            </a>
          </div>
        </Card>

        <Card className="space-y-4">
          <Row label="Status">
            <Badge status={qr.status} />
          </Row>
          <Row label="Short URL">
            <div className="flex items-center gap-2">
              <a
                href={qr.shortUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="font-mono text-sm text-blue-600 hover:underline"
              >
                {qr.shortUrl}
              </a>
              <CopyButton text={qr.shortUrl} successMessage="Short URL copied" />
            </div>
          </Row>
          <Row label="Destination URL">
            <div className="flex items-center gap-2">
              <span className="break-all text-sm text-zinc-700 dark:text-zinc-300">{qr.destinationUrl}</span>
              <CopyButton text={qr.destinationUrl} successMessage="Destination URL copied" />
            </div>
          </Row>
          <Row label="Slug">
            <span className="font-mono text-sm text-zinc-600 dark:text-zinc-400">{qr.slug}</span>
          </Row>
          <Row label="Created">
            <span className="text-sm text-zinc-600 dark:text-zinc-400">
              {new Date(qr.createdAt).toLocaleString()}
            </span>
          </Row>
          <Row label="Last updated">
            <span className="text-sm text-zinc-600 dark:text-zinc-400">
              {new Date(qr.updatedAt).toLocaleString()}
            </span>
          </Row>
        </Card>
      </div>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Analytics</h2>
        {analytics ? (
          <Analytics data={analytics} createdAt={qr.createdAt} />
        ) : (
          <Card>
            <p className="text-sm text-zinc-500">No analytics available yet.</p>
          </Card>
        )}
      </section>

      <Link href="/qr-codes" className="inline-block text-sm text-zinc-500 hover:underline">
        ← Back to dashboard
      </Link>

      <DeleteDialog open={confirmOpen} onClose={() => setConfirmOpen(false)} onConfirm={onDelete} />
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1 sm:flex-row sm:items-center">
      <span className="w-36 shrink-0 text-xs uppercase tracking-wide text-zinc-400">{label}</span>
      <div>{children}</div>
    </div>
  );
}
