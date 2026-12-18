import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { query, queryOne } from "@/lib/db";
import { Dashboard } from "@/components/admin/Dashboard";
import { parsePeriod } from "@/lib/stats";

export const metadata = { title: "Dashboard" };

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ p?: string }> }) {
  await requireAdmin();
  const period = parsePeriod((await searchParams).p);
  const [mission, missionRecent] = await Promise.all([
    queryOne<{ d7: number; d30: number; total: number }>(
      `select count(*) filter (where created_at > now() - interval '7 days')::int as d7,
              count(*) filter (where created_at > now() - interval '30 days')::int as d30,
              count(*)::int as total
         from mission_events`,
    ),
    query<{ kind: string; created_at: Date; name: string | null }>(
      `select e.kind, e.created_at, u.name from mission_events e
         left join users u on u.id = e.user_id and u.deleted_at is null
        order by e.created_at desc limit 8`,
    ),
  ]);

  return (
    <div className="container-page py-8">
      <Link href="/admin" className="text-sm text-accent underline">← Painel</Link>
      <h1 className="mb-6 mt-4 text-3xl font-semibold">Dashboard</h1>
      <Dashboard period={period} />
      <div className="card mb-8 p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className="text-xs text-muted">Missões: códigos Pix copiados</p>
          <p className="text-sm tabular-nums">
            <span className="text-lg font-semibold">{mission?.d7 ?? 0}</span> <span className="text-muted">em 7 dias</span>
            {" · "}<span className="font-semibold">{mission?.d30 ?? 0}</span> <span className="text-muted">em 30 dias</span>
            {" · "}<span className="font-semibold">{mission?.total ?? 0}</span> <span className="text-muted">no total</span>
          </p>
        </div>
        {missionRecent.length > 0 ? (
          <ul className="mt-3 divide-y divide-line text-sm">
            {missionRecent.map((e, i) => (
              <li key={i} className="flex justify-between gap-3 py-1.5">
                <span>{e.name ?? "Visitante sem login"} <span className="text-muted">copiou {e.kind === "pix_code" ? "o código Pix" : "a chave Pix"}</span></span>
                <span className="shrink-0 text-xs text-muted tabular-nums">{e.created_at.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" })}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-muted">Ninguém copiou ainda.</p>
        )}
        <p className="mt-2 text-xs text-muted">Mostra intenção de doar, não doações confirmadas: o Pix vai direto para a conta da instituição. Quem escaneia o QR Code pelo app do banco não aparece aqui.</p>
      </div>

    </div>
  );
}
