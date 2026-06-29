"use client";

import { Button } from "./ui";
import { useToast } from "./Toast";

/** Copies text to the clipboard and confirms with a toast. */
export function CopyButton({
  text,
  label = "Copy",
  successMessage = "Link copied",
}: {
  text: string;
  label?: string;
  successMessage?: string;
}) {
  const toast = useToast();

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(successMessage);
    } catch {
      toast.error("Couldn't copy to clipboard");
    }
  };

  return (
    <Button variant="secondary" onClick={copy} className="px-3 py-1.5 text-xs">
      {label}
    </Button>
  );
}
