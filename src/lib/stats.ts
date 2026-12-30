// Estatisticas do Admin e do ranking. Tempo de admin conta desde 28/12/2026; cliques de venda de admin nao contam.
// Tudo so existe a partir do dia em que a coleta foi ao ar.
import { query, queryOne } from "@/lib/db";
import { booksByIds, type Book } from "@/lib/catalog";

const TZ = "America/Sao_Paulo";
const PAID = ["RECEIVED", "CONFIRMED", "RECEIVED_IN_CASH"];

// ---------- Ranking ----------
export type RankRow = { book: Book; seconds: number; plays: number; listeners: number; done: number };

// days = null: desde o inicio
// kind: so audiolivros ("audio") ou so videos ("video"); sem kind, todos
export async function ranking(days: number | null, { onlyPublished = false, limit = 100, kind }: { onlyPublished?: boolean; limit?: number; kind?: "audio" | "video" } = {}): Promise<RankRow[]> {
  const [listen, done] = await Promise.all([
    query<{ book_id: string; seconds: number; plays: number; listeners: number }>(
      `select book_id, sum(seconds)::int as seconds,
              count(*) filter (where seconds >= 30)::int as plays,
              count(distinct user_id)::int as listeners
         from listen_sessions
        where ($1::int is null or started_at > now() - make_interval(days => $1::int))
          and ($3::text is null or book_id in (select id from books where kind = $3))
        group by book_id having sum(seconds) >= 30
        order by seconds desc limit $2`,
      [days, limit, kind ?? null],
    ),
    query<{ book_id: string; done: number }>(
      `select book_id, count(*)::int as done from book_completions
        where $1::int is null or completed_at > now() - make_interval(days => $1::int)
        group by book_id`,
      [days],
    ),
  ]);
  const doneBy = new Map(done.map((d) => [d.book_id, d.done]));
  const books = await booksByIds(listen.map((r) => r.book_id), onlyPublished);
  const byId = new Map(books.map((b) => [b.id, b]));
  return listen
    .filter((r) => byId.has(r.book_id))
    .map((r) => ({ book: byId.get(r.book_id)!, seconds: r.seconds, plays: r.plays, listeners: r.listeners, done: doneBy.get(r.book_id) ?? 0 }));
}

export async function listenTotals(days: number | null, kind?: "audio" | "video") {
  return (await queryOne<{ seconds: number; plays: number; listeners: number }>(
    `select coalesce(sum(seconds), 0)::int as seconds,
            count(*) filter (where seconds >= 30)::int as plays,
            count(distinct user_id)::int as listeners
       from listen_sessions
      where ($1::int is null or started_at > now() - make_interval(days => $1::int))
        and ($2::text is null or book_id in (select id from books where kind = $2))`,
    [days, kind ?? null],
  ))!;
}

// Vitrine da pagina inicial: so os livros, na ordem (sem numeros)
export async function topTenBooks() {
  return (await ranking(30, { onlyPublished: true, limit: 10 })).map((r) => r.book);
}

// ---------- Dashboard ----------
export type Period = "7" | "30" | "90" | "12m";
export const PERIODS: [Period, string][] = [["7", "7 dias"], ["30", "30 dias"], ["90", "90 dias"], ["12m", "12 meses"]];
export function parsePeriod(v?: string): Period {
  return (PERIODS.find(([k]) => k === v)?.[0]) ?? "30";
}

const dayKey = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: TZ }); // AAAA-MM-DD
const monthKey = (d: Date) => dayKey(d).slice(0, 7);
const MONTH_NAMES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const monthLabel = (k: string) => MONTH_NAMES[Number(k.slice(5, 7)) - 1];

// Lista de chaves (dias ou meses) do periodo, da mais antiga para hoje
function buckets(p: Period) {
  const now = new Date();
  if (p === "12m") {
    const out: string[] = [];
    const [y, m] = monthKey(now).split("-").map(Number);
    for (let i = 11; i >= 0; i--) {
      const d = new Date(Date.UTC(y, m - 1 - i, 15));
      out.push(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`);
    }
    return out;
  }
  const n = Number(p);
  return Array.from({ length: n }, (_, i) => dayKey(new Date(now.getTime() - (n - 1 - i) * 86_400_000)));
}

function fill(keys: string[], rows: { k: string; v: number }[]) {
  const m = new Map(rows.map((r) => [r.k, Number(r.v)]));
  return keys.map((k) => m.get(k) ?? 0);
}

export async function dashboard(p: Period) {
  const days = p === "12m" ? 365 : Number(p);
  const fmtKey = p === "12m" ? "YYYY-MM" : "YYYY-MM-DD";
  const keys = buckets(p);
  // Faturamento: ultimos 6 meses (12 no periodo de 12 meses)
  const revMonths = buckets("12m").slice(p === "12m" ? 0 : 6);

  const [money, subs, signups, signupsSeries, listen, listenSeries, revenue, clicks] = await Promise.all([
    queryOne<{ this_month: string; last_month: string }>(
      `select coalesce(sum(value) filter (where due_date >= date_trunc('month', now() at time zone '${TZ}')), 0) as this_month,
              coalesce(sum(value) filter (where due_date >= date_trunc('month', now() at time zone '${TZ}') - interval '1 month'
                                           and due_date < date_trunc('month', now() at time zone '${TZ}')), 0) as last_month
         from payments where status = any($1)`,
      [PAID],
    ),
    queryOne<{ monthly: number; yearly: number; new_in_period: number }>(
      `select count(*) filter (where s.plan = 'monthly')::int as monthly,
              count(*) filter (where s.plan = 'yearly')::int as yearly,
              count(*) filter (where s.created_at > now() - make_interval(days => $1))::int as new_in_period
         from subscriptions s join users u on u.id = s.user_id and u.role = 'user'
        where s.access_until > now()`,
      [days],
    ),
    queryOne<{ now: number; before: number; converted: number }>(
      `select count(*) filter (where created_at > now() - make_interval(days => $1))::int as now,
              count(*) filter (where created_at <= now() - make_interval(days => $1)
                                 and created_at > now() - make_interval(days => $1 * 2))::int as before,
              count(*) filter (where created_at > now() - make_interval(days => $1)
                                 and exists (select 1 from payments p where p.user_id = users.id and p.status = any($2)))::int as converted
         from users where role = 'user' and deleted_at is null`,
      [days, PAID],
    ),
    query<{ k: string; v: number }>(
      `select to_char(created_at at time zone '${TZ}', '${fmtKey}') as k, count(*)::int as v
         from users where role = 'user' and deleted_at is null and created_at > now() - make_interval(days => $1 + 31)
        group by 1`,
      [days],
    ),
    listenTotals(days),
    // Minutos por dia/mes, separados em audiolivro e video
    query<{ k: string; v: number; kind: string }>(
      `select to_char(ls.started_at at time zone '${TZ}', '${fmtKey}') as k, (sum(ls.seconds) / 60)::int as v,
              case when b.kind = 'video' then 'video' else 'audio' end as kind
         from listen_sessions ls join books b on b.id = ls.book_id
        where ls.started_at > now() - make_interval(days => $1 + 31)
        group by 1, 3`,
      [days],
    ),
    query<{ k: string; v: string }>(
      `select to_char(due_date, 'YYYY-MM') as k, sum(value) as v
         from payments where status = any($1) and due_date >= $2::date
        group by 1`,
      [PAID, `${revMonths[0]}-01`],
    ),
    query<{ book_id: string; store: number; author: number; course: number }>(
      `select book_id,
              count(*) filter (where kind = 'store')::int as store,
              count(*) filter (where kind = 'author')::int as author,
              count(*) filter (where kind = 'course')::int as course
         from sale_clicks where created_at > now() - make_interval(days => $1)
        group by book_id order by count(*) desc limit 8`,
      [days],
    ),
  ]);

  const [clickBooks, topBooks, listeners] = await Promise.all([
    booksByIds(clicks.map((c) => c.book_id)),
    ranking(days, { limit: 8, kind: "audio" }),
    topListeners(days, 10, "audio"),
  ]);
  // Videos a parte: mais assistidos e quem mais assiste
  const [topVideos, watchers, lastSubs] = await Promise.all([
    ranking(days, { limit: 8, kind: "video" }),
    topListeners(days, 10, "video"),
    recentSubscribers(10),
  ]);
  const cb = new Map(clickBooks.map((b) => [b.id, b]));

  return {
    revenueThisMonth: Number(money?.this_month ?? 0),
    revenueLastMonth: Number(money?.last_month ?? 0),
    subs: subs ?? { monthly: 0, yearly: 0, new_in_period: 0 },
    signups: signups ?? { now: 0, before: 0, converted: 0 },
    listen,
    revenue: { labels: revMonths.map(monthLabel), values: fill(revMonths, revenue.map((r) => ({ k: r.k, v: Number(r.v) }))) },
    series: {
      monthly: p === "12m",
      labels: keys,
      signups: fill(keys, signupsSeries),
      minutes: fill(keys, listenSeries.filter((r) => r.kind === "audio")),
      videoMinutes: fill(keys, listenSeries.filter((r) => r.kind === "video")),
    },
    topBooks,
    listeners,
    topVideos,
    watchers,
    lastSubs,
    clicks: clicks.filter((c) => cb.has(c.book_id)).map((c) => ({ book: cb.get(c.book_id)!, store: c.store, author: c.author, course: c.course, total: c.store + c.author + c.course })),
  };
}

// Quem mais ouve no periodo: minutos por pessoa e em quais livros
export async function topListeners(days: number, limit = 10, kind?: "audio" | "video") {
  const people = await query<{ id: string; name: string | null; email: string; seconds: number; books: number; last: Date }>(
    `select u.id, u.name, u.email, sum(ls.seconds)::int as seconds,
            count(distinct ls.book_id)::int as books, max(ls.updated_at) as last
       from listen_sessions ls join users u on u.id = ls.user_id and u.deleted_at is null
       join books bk on bk.id = ls.book_id
      where ls.started_at > now() - make_interval(days => $1)
        and ($3::text is null or bk.kind = $3)
      group by u.id having sum(ls.seconds) >= 60
      order by seconds desc limit $2`,
    [days, limit, kind ?? null],
  );
  if (!people.length) return [];
  const perBook = await query<{ user_id: string; book_id: string; title: string; slug: string; seconds: number }>(
    `select ls.user_id, ls.book_id, b.title, b.slug, sum(ls.seconds)::int as seconds
       from listen_sessions ls join books b on b.id = ls.book_id
      where ls.user_id = any($1::uuid[]) and ls.started_at > now() - make_interval(days => $2)
        and ($3::text is null or b.kind = $3)
      group by ls.user_id, ls.book_id, b.title, b.slug
      order by seconds desc`,
    [people.map((p) => p.id), days, kind ?? null],
  );
  return people.map((p) => ({ ...p, top: perBook.filter((r) => r.user_id === p.id).slice(0, 3) }));
}

// Ultimos assinantes: quem ja pagou ao menos uma vez (Asaas) ou recebeu acesso pela Hotmart, do mais recente
export type RecentSub = { id: string | null; name: string | null; email: string; plan: string | null; via: "asaas" | "hotmart"; billing: string | null; status: string; coupon: string | null; at: Date };
export async function recentSubscribers(limit = 10) {
  return query<RecentSub>(
    `select * from (
       select u.id, u.name, u.email, s.plan, 'asaas' as via, s.billing_type as billing, s.status, s.coupon_code as coupon, s.created_at as at
         from subscriptions s join users u on u.id = s.user_id and u.deleted_at is null and u.role = 'user'
        where s.access_until is not null
       union all
       select u.id, coalesce(u.name, h.name) as name, h.email, h.plan, 'hotmart', null, h.status, null, h.created_at
         from hotmart_access h left join users u on lower(u.email) = lower(h.email) and u.deleted_at is null
        where h.access_until is not null
     ) x order by at desc limit $1`,
    [limit],
  );
}
