import { QrEdit } from "../../../components/QrEdit";

export default async function EditQrPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <QrEdit id={id} />;
}
