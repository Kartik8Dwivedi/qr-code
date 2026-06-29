"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { ApiError, getQrCode } from "../lib/api";
import type { QrCode } from "../lib/types";
import { QrForm } from "./QrForm";
import { Card, LinkButton, PageHeader, Spinner } from "./ui";

export function QrEdit({ id }: { id: string }) {
  const [qr, setQr] = useState<QrCode | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const data = await getQrCode(id);
        if (active) setQr(data);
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
    <div className="mx-auto max-w-xl space-y-6">
      <PageHeader title="Edit QR code" subtitle="Update the destination without changing the QR image." />
      <Card>
        <QrForm mode="edit" initial={qr} />
      </Card>
      <Link href={`/qr-codes/${qr.id}`} className="text-sm text-zinc-500 hover:underline">
        ← Back to detail
      </Link>
    </div>
  );
}
