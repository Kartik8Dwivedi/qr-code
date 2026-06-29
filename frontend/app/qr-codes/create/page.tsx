import Link from "next/link";

import { QrForm } from "../../components/QrForm";
import { Card, PageHeader } from "../../components/ui";

export default function CreateQrPage() {
  return (
    <div className="mx-auto max-w-xl space-y-6">
      <PageHeader title="Create QR code" subtitle="Generate a branded, trackable dynamic QR." />
      <Card>
        <QrForm mode="create" />
      </Card>
      <Link href="/qr-codes" className="text-sm text-zinc-500 hover:underline">
        ← Back to dashboard
      </Link>
    </div>
  );
}
