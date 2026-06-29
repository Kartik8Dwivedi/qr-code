import { QrDetail } from "../../components/QrDetail";

export default async function QrDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <QrDetail id={id} />;
}
