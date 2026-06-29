"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { ApiError, createQrCode, updateQrCode } from "../lib/api";
import type { QrCode } from "../lib/types";
import { Button, Field, Input, Spinner } from "./ui";
import { useToast } from "./Toast";

type Mode = "create" | "edit";

const isHttpUrl = (value: string) => /^https?:\/\/.+/i.test(value.trim());

/** Create or edit a QR. On edit the slug is fixed (changing it would invalidate the QR). */
export function QrForm({ mode, initial }: { mode: Mode; initial?: QrCode }) {
  const router = useRouter();
  const toast = useToast();

  const [destinationUrl, setDestinationUrl] = useState(initial?.destinationUrl ?? "");
  const [title, setTitle] = useState(initial?.title ?? "");
  const [slug, setSlug] = useState(initial?.slug ?? "");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const validate = () => {
    const next: Record<string, string> = {};
    if (!destinationUrl.trim()) next.destinationUrl = "Destination URL is required";
    else if (!isHttpUrl(destinationUrl)) next.destinationUrl = "Enter a valid http(s) URL";
    if (mode === "create" && slug && !/^[a-zA-Z0-9-_]+$/.test(slug))
      next.slug = "Only letters, numbers, dashes and underscores";
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    setSubmitting(true);
    try {
      if (mode === "create") {
        const qr = await createQrCode({
          destinationUrl: destinationUrl.trim(),
          title: title.trim() || undefined,
          slug: slug.trim() || undefined,
        });
        toast.success("QR code created successfully");
        router.push(`/qr-codes/${qr.id}`);
      } else if (initial) {
        await updateQrCode(initial.id, {
          destinationUrl: destinationUrl.trim(),
          title: title.trim(),
        });
        toast.success("QR code updated successfully");
        router.push(`/qr-codes/${initial.id}`);
      }
      router.refresh();
    } catch (err) {
      if (err instanceof ApiError) {
        // Surface field-level validation issues from the backend next to the inputs.
        if (err.details?.length) {
          const mapped: Record<string, string> = {};
          for (const d of err.details) if (d.path) mapped[d.path] = d.message;
          setErrors(mapped);
        }
        toast.error(err.message);
      } else {
        toast.error("Something went wrong");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <Field label="Destination URL" error={errors.destinationUrl}>
        <Input
          type="url"
          placeholder="https://example.com/landing-page"
          value={destinationUrl}
          onChange={(e) => setDestinationUrl(e.target.value)}
        />
      </Field>

      <Field label="Title" hint="Optional — a label to recognise this QR" error={errors.title}>
        <Input
          placeholder="Spring campaign"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
      </Field>

      <Field
        label="Custom slug"
        hint={
          mode === "create"
            ? "Optional — the path on your branded domain. Leave blank for a random one."
            : "Slug can't be changed after creation — it would invalidate the QR."
        }
        error={errors.slug}
      >
        <Input
          placeholder="spring-sale"
          value={slug}
          disabled={mode === "edit"}
          onChange={(e) => setSlug(e.target.value)}
        />
      </Field>

      <div className="flex gap-3 pt-2">
        <Button type="submit" disabled={submitting}>
          {submitting && <Spinner />}
          {mode === "create" ? "Create QR code" : "Save changes"}
        </Button>
        <Button type="button" variant="secondary" onClick={() => router.back()} disabled={submitting}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
