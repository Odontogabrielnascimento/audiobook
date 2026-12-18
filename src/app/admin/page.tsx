import Link from "next/link";
import { Cover } from "@/components/BookCard";
import { requireAdmin } from "@/lib/auth";
import { listBooks } from "@/lib/catalog";
import { formatBRL, formatDuration } from "@/lib/config";
import { query, queryOne } from "@/lib/db";
import { storageUsage } from "@/lib/storage";

export const metadata = { title: "Admin" };

export default async function Admin() {
  await requireAdmin();
  const [books, stats, usage, mission, missionRecent] = await Promise.all([
    listBooks({ includeUnpublished: true }),
    queryOne<{ users: number; active: number; revenue: string }>(
      `select (select count(*) from users where role = 'user' and deleted_at is null)::int as users,
              (select count(*) from subscriptions where access_until > now())::int as active,
              (select coalesce(sum(value), 0) from payments
                where status in ('RECEIVED', 'CONFIRMED') and due_date >= date_trunc('month', now())) as revenue`,
    ),
    storageUsage(),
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
  const published = books.filter((b) => b.published).length;

  return (
    <div className="container-page py-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-semibold">Painel</h1>
        <div className="flex flex-wrap gap-2">
          <Link href="/admin/usuarios" className="btn-ghost">Usuários</Link>
          <Link href="/admin/planos" className="btn-ghost">Planos</Link>
          <Link href="/admin/cupons" className="btn-ghost">Cupons</Link>
          <Link href="/admin/ranking" className="btn-ghost">Ranking</Link>
          <Link href="/admin/categorias" className="btn-ghost">Categorias</Link>
          <Link href="/admin/aparencia" className="btn-ghost">Aparência</Link>
          <Link href="/admin/diagnostico" className="btn-ghost">Diagnóstico</Link>
          <Link href="/admin/livros/novo" className="btn-primary">Novo livro</Link>
        </div>
      </div>

      <div className="mb-8 grid grid-cols-2 gap-3 md:grid-cols-4">
        {[
          ["Livros", `${books.length}`, `${published} publicados · ${books.length - published} rascunhos`],
          ["Cadastros", String(stats?.users ?? 0)],
          ["Assinantes ativos", String(stats?.active ?? 0)],
          ["Recebido no mês", formatBRL(Number(stats?.revenue ?? 0))],
        ].map(([label, value, sub]) => (
          <div key={label} className="card p-4">
            <p className="text-xs text-muted">{label}</p>
            <p className="mt-1 text-xl font-semibold tabular-nums sm:text-2xl">{value}</p>
            {sub && <p className="mt-0.5 text-xs text-muted">{sub}</p>}
          </div>
        ))}
      </div>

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

      <StorageCard usage={usage} />

      {books.length === 0 ? (
        <p className="text-muted">Nenhum livro cadastrado. Comece por “Novo livro”.</p>
      ) : (
        <ul className="card divide-y divide-line">
          {books.map((b) => (
            <li key={b.id}>
              <Link href={`/admin/livros/${b.id}`} className="flex items-center gap-4 p-3 hover:bg-paper">
                <div className="w-12 shrink-0"><Cover book={b} className="!rounded-lg !text-[8px] !p-1" /></div>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{b.title}</p>
                  <p className="truncate text-sm text-muted">{b.author} · {b.chapter_count} faixas · {formatDuration(b.total_seconds)}</p>
                </div>
                <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${b.published ? "bg-accent-soft text-accent" : "border border-line text-muted"}`}>
                  {b.published ? "Publicado" : "Rascunho"}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// Limite de armazenamento a comparar (Supabase Pro: 100 GB incluídos). Ajuste com STORAGE_LIMIT_GB.
const LIMIT_GB = Number(process.env.STORAGE_LIMIT_GB || "100");

function fmtSize(bytes: number) {
  const gb = bytes / 1024 ** 3;
  if (gb >= 1) return `${gb.toFixed(2).replace(".", ",")} GB`;
  return `${Math.round(bytes / 1024 ** 2)} MB`;
}

function StorageCard({ usage }: { usage: { bytes: number; files: number; audioBytes: number } | null }) {
  if (!usage) {
    return <p className="card mb-8 p-4 text-sm text-muted">Não foi possível medir o armazenamento agora.</p>;
  }
  const limit = LIMIT_GB * 1024 ** 3;
  const pct = Math.min(100, Math.round((usage.bytes / limit) * 100));
  const color = pct >= 90 ? "bg-danger" : pct >= 70 ? "bg-warn" : "bg-accent";
  return (
    <div className="card mb-8 p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-xs text-muted">Armazenamento usado</p>
        <p className="text-sm tabular-nums">
          <span className="text-lg font-semibold">{fmtSize(usage.bytes)}</span>
          <span className="text-muted"> de {LIMIT_GB.toString().replace(".", ",")} GB ({pct}%)</span>
        </p>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10">
        <div className={`h-full rounded-full ${color}`} style={{ width: `${pct}%` }} />
      </div>
      <p className="mt-2 text-xs text-muted">
        {usage.files} arquivos · áudios: {fmtSize(usage.audioBytes)}
        {pct >= 90 ? " · Perto do limite: novos envios podem falhar." : pct >= 70 ? " · Atenção: mais de 70% usado." : ""}
      </p>
    </div>
  );
}
