"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import { ApiError, deleteQrCode, listQrCodes, qrImageUrl } from "../lib/api";
import type { PageMeta, QrCode } from "../lib/types";
import { CopyButton } from "../components/CopyButton";
import { DeleteDialog } from "../components/DeleteDialog";
import { useToast } from "../components/Toast";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  LinkButton,
  PageHeader,
  Spinner,
} from "../components/ui";

const LIMIT = 20;

export default function DashboardPage() {
  const toast = useToast();
  const [items, setItems] = useState<QrCode[]>([]);
  const [meta, setMeta] = useState<PageMeta | null>(null);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<QrCode | null>(null);

  const load = useCallback(async (currentPage: number, currentSearch: string) => {
    setLoading(true);
    setError(null);
    try {
      const { items: data, meta: m } = await listQrCodes({
        page: currentPage,
        limit: LIMIT,
        search: currentSearch || undefined,
      });
      setItems(data);
      setMeta(m);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load QR codes");
    } finally {
      setLoading(false);
    }
  }, []);

  // Debounce search; reset to page 1 whenever the term changes.
  useEffect(() => {
    const t = setTimeout(() => {
      setPage(1);
      load(1, search);
    }, 350);
    return () => clearTimeout(t);
  }, [search, load]);

  const goToPage = (next: number) => {
    setPage(next);
    load(next, search);
  };

  const confirmDelete = async () => {
    if (!toDelete) return;
    try {
      await deleteQrCode(toDelete.id);
      toast.success("QR code deleted successfully");
      setToDelete(null);
      // Reload; step back a page if we just removed the last item on it.
      const nextPage = items.length === 1 && page > 1 ? page - 1 : page;
      goToPage(nextPage);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to delete");
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="QR Codes"
        subtitle="Create and track branded dynamic QR codes."
        action={<LinkButton href="/qr-codes/create">+ Create QR</LinkButton>}
      />

      <div className="max-w-sm">
        <Input
          placeholder="Search by title, URL or slug…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {loading ? (
        <div className="flex items-center gap-2 py-16 text-sm text-zinc-500">
          <Spinner /> Loading dashboard…
        </div>
      ) : error ? (
        <Card>
          <p className="text-sm text-red-600">{error}</p>
          <Button variant="secondary" className="mt-3" onClick={() => load(page, search)}>
            Retry
          </Button>
        </Card>
      ) : items.length === 0 ? (
        <EmptyState
          title={search ? "Search returned no results" : "No QR codes found"}
          description={
            search ? "Try a different search term." : "Create your first trackable QR code to get started."
          }
          action={!search && <LinkButton href="/qr-codes/create">+ Create QR</LinkButton>}
        />
      ) : (
        <>
          <Card className="overflow-x-auto p-0">
            <table className="w-full text-sm">
              <thead className="border-b border-zinc-200 text-left text-xs uppercase tracking-wide text-zinc-500 dark:border-zinc-800">
                <tr>
                  <th className="px-4 py-3 font-medium">QR</th>
                  <th className="px-4 py-3 font-medium">Title</th>
                  <th className="px-4 py-3 font-medium">Short URL</th>
                  <th className="px-4 py-3 font-medium">Destination</th>
                  <th className="px-4 py-3 font-medium">Clicks</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {items.map((qr) => (
                  <tr key={qr.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-900/50">
                    <td className="px-4 py-3">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={qrImageUrl(qr.id)}
                        alt="QR preview"
                        className="h-12 w-12 rounded bg-white object-contain"
                      />
                    </td>
                    <td className="px-4 py-3">
                      <Link
                        href={`/qr-codes/${qr.id}`}
                        className="font-medium text-blue-600 hover:underline"
                      >
                        {qr.title || qr.slug}
                      </Link>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <a
                          href={qr.shortUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-mono text-xs text-zinc-700 hover:underline dark:text-zinc-300"
                        >
                          {qr.shortUrl.replace(/^https?:\/\//, "")}
                        </a>
                        <CopyButton text={qr.shortUrl} label="Copy" successMessage="Short URL copied" />
                      </div>
                    </td>
                    <td className="max-w-[16rem] truncate px-4 py-3 text-zinc-500" title={qr.destinationUrl}>
                      {qr.destinationUrl}
                    </td>
                    <td className="px-4 py-3 tabular-nums">{qr.clicks}</td>
                    <td className="px-4 py-3">
                      <Badge status={qr.status} />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex gap-2">
                        <Link href={`/qr-codes/${qr.id}`} className="text-xs text-zinc-600 hover:underline">
                          View
                        </Link>
                        <Link href={`/qr-codes/${qr.id}/edit`} className="text-xs text-zinc-600 hover:underline">
                          Edit
                        </Link>
                        <button
                          onClick={() => setToDelete(qr)}
                          className="text-xs text-red-600 hover:underline"
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>

          {meta && meta.totalPages > 1 && (
            <div className="flex items-center justify-between text-sm text-zinc-500">
              <span>
                Page {meta.page} of {meta.totalPages} · {meta.total} total
              </span>
              <div className="flex gap-2">
                <Button variant="secondary" disabled={page <= 1} onClick={() => goToPage(page - 1)}>
                  Previous
                </Button>
                <Button
                  variant="secondary"
                  disabled={page >= meta.totalPages}
                  onClick={() => goToPage(page + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </>
      )}

      <DeleteDialog
        open={!!toDelete}
        onClose={() => setToDelete(null)}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
