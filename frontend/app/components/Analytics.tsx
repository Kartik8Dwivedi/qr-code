import type { AnalyticsBreakdown, QrAnalytics } from "../lib/types";
import { Card } from "./ui";

function StatCard({ label, value }: { label: string; value: string | number }) {
  return (
    <Card className="p-4">
      <p className="text-xs uppercase tracking-wide text-zinc-500">{label}</p>
      <p className="mt-1 text-2xl font-semibold text-zinc-900 dark:text-zinc-50">{value}</p>
    </Card>
  );
}

/** Horizontal-bar breakdown table; renders an empty hint when there's no data. */
function Breakdown({ title, rows }: { title: string; rows: AnalyticsBreakdown[] }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <Card>
      <h3 className="mb-3 text-sm font-semibold text-zinc-700 dark:text-zinc-200">{title}</h3>
      {rows.length === 0 ? (
        <p className="text-sm text-zinc-400">No data yet</p>
      ) : (
        <ul className="space-y-2">
          {rows.slice(0, 8).map((r) => (
            <li key={r.label} className="text-sm">
              <div className="flex justify-between text-zinc-600 dark:text-zinc-300">
                <span className="truncate pr-2">{r.label}</span>
                <span className="tabular-nums">{r.value}</span>
              </div>
              <div className="mt-1 h-1.5 w-full rounded-full bg-zinc-100 dark:bg-zinc-800">
                <div
                  className="h-1.5 rounded-full bg-blue-500"
                  style={{ width: `${(r.value / max) * 100}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

const formatDate = (value: string | null) =>
  value ? new Date(value).toLocaleString() : "—";

export function Analytics({ data, createdAt }: { data: QrAnalytics; createdAt: string }) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <StatCard label="Total clicks" value={data.totalClicks} />
        <StatCard label="Human clicks" value={data.humanClicks ?? "—"} />
        <StatCard label="Bot clicks" value={data.botClicks ?? "—"} />
        <StatCard label="Last scan" value={formatDate(data.lastClick)} />
        <StatCard label="Created" value={new Date(createdAt).toLocaleDateString()} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Breakdown title="Top countries" rows={data.byCountry} />
        <Breakdown title="Cities" rows={data.byCity} />
        <Breakdown title="Browsers" rows={data.byBrowser} />
        <Breakdown title="Operating systems" rows={data.byOs} />
        <Breakdown title="Devices" rows={data.byDevice} />
        <Breakdown title="Referrers" rows={data.byReferrer} />
      </div>
    </div>
  );
}
