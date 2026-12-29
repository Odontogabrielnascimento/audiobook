import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { query, queryOne } from "@/lib/db";

export const metadata = { title: "Histórico do usuário" };
export const dynamic = "force-dynamic";

function hours(s: number) {
  const h = Math.floor(s / 3600), m = Math.round((s % 3600) / 60);
  return h ? `${h}h${String(m).padStart(2, "0")}` : `${m} min`;
}
const day = (d: Date) => d.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", year: "numeric" });
const dayTime = (d: Date) => d.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" });

// Historico completo de uma pessoa (so administradores): tudo o que ouviu e assistiu, desde o inicio
export default async function UserHistory({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const user = await queryOne<{ name: string | null; email: string; created_at: Date }>(
    "select name, email, created_at from users where id = $1", [id]);
  if (!user) notFound();

  const [titles, sessions] = await Promise.all([
    query<{ book_id: string; title: string; slug: string; kind: string; seconds: number; plays: number; first: Date; last: Date; done: boolean; total: number; chapter: string | null; position: number | null }>(
      `select b.id as book_id, b.title, b.slug, b.kind, sum(ls.seconds)::int as seconds,
              count(*) filter (where ls.seconds >= 30)::int as plays,
              min(ls.started_at) as first, max(ls.updated_at) as last,
              exists (select 1 from book_completions bc where bc.book_id = b.id and bc.user_id = $1) as done,
              (select coalesce(sum(duration_seconds), 0)::int from chapters where book_id = b.id) as total,
              (select c.title from progress p join chapters c on c.id = p.chapter_id where p.user_id = $1 and p.book_id = b.id) as chapter,
              (select p.position_seconds from progress p where p.user_id = $1 and p.book_id = b.id) as position
         from listen_sessions ls join books b on b.id = ls.book_id
        where ls.user_id = $1
        group by b.id, b.title, b.slug, b.kind
       having sum(ls.seconds) > 0
        order by last desc`,
      [id],
    ),
    query<{ started_at: Date; seconds: number; title: string; kind: string }>(
      `select ls.started_at, ls.seconds, b.title, b.kind from listen_sessions ls join books b on b.id = ls.book_id
        where ls.user_id = $1 and ls.seconds > 0 order by ls.started_at desc limit 200`,
      [id],
    ),
  ]);
  const audio = titles.filter((t) => t.kind !== "video");
  const video = titles.filter((t) => t.kind === "video");
  const sum = (l: typeof titles) => l.reduce((a, t) => a + t.seconds, 0);

  const Table = ({ list, label }: { list: typeof titles; label: string }) => (
    <section className="card p-5">
      <h2 className="mb-1 text-lg font-semibold">{label} <span className="text-sm font-normal text-muted">· {list.length} · {hours(sum(list))}</span></h2>
      {list.length === 0 ? <p className="text-sm text-muted">Nada ainda.</p> : (
        <ol className="divide-y divide-line">
          {list.map((t) => (
            <li key={t.book_id} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-2.5">
              <div className="min-w-0">
                <Link href={`/livro/${t.slug}`} className="font-semibold hover:underline">{t.title}</Link>
                <p className="text-xs text-muted">
                  {t.done ? "Concluído" : t.chapter ? `Parou em: ${t.chapter}` : "Em andamento"}
                  {" · "}de {day(t.first)} a {day(t.last)} · {t.plays} {t.plays === 1 ? "sessão" : "sessões"}
                </p>
              </div>
              <p className="shrink-0 text-sm font-semibold tabular-nums">
                {hours(t.seconds)}{t.total ? <span className="font-normal text-muted"> de {hours(t.total)}</span> : null}
              </p>
            </li>
          ))}
        </ol>
      )}
    </section>
  );

  return (
    <div className="container-page max-w-4xl space-y-6 py-8">
      <Link href="/admin/dashboard" className="text-sm text-muted hover:text-ink">← Dashboard</Link>
      <div>
        <h1 className="text-3xl font-semibold">{user.name || user.email}</h1>
        <p className="text-sm text-muted">
          {user.email} · conta criada em {day(user.created_at)} ·{" "}
          <Link href={`/admin/usuarios?q=${encodeURIComponent(user.email)}`} className="underline hover:text-ink">ver em Usuários</Link>
        </p>
        <p className="mt-2 text-sm">Total: <b>{hours(sum(titles))}</b> · audiolivros {hours(sum(audio))} · vídeos {hours(sum(video))}</p>
      </div>
      <Table list={audio} label="Audiolivros" />
      <Table list={video} label="Vídeos" />
      <section className="card p-5">
        <h2 className="mb-2 text-lg font-semibold">Sessões recentes <span className="text-sm font-normal text-muted">· últimas {sessions.length}</span></h2>
        {sessions.length === 0 ? <p className="text-sm text-muted">Nada ainda.</p> : (
          <ul className="divide-y divide-line text-sm">
            {sessions.map((s, i) => (
              <li key={i} className="flex justify-between gap-3 py-1.5">
                <span className="truncate">{s.kind === "video" ? "▶ " : "🎧 "}{s.title}</span>
                <span className="shrink-0 text-xs text-muted tabular-nums">{dayTime(s.started_at)} · {hours(s.seconds)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
