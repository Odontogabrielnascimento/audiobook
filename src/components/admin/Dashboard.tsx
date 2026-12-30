// Dashboard do Painel: dinheiro, assinantes, cadastros, audicao e cliques nos botoes de venda.
import { Cover } from "@/components/BookCard";
import Link from "next/link";
import { dashboard, PERIODS, type Period } from "@/lib/stats";

const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const n = (v: number) => v.toLocaleString("pt-BR");

function Tile({ label, value, sub, delta, href }: { label: string; value: string; sub?: string; delta?: string; href?: string }) {
  const inner = (
    <>
      <p className="text-xs text-muted">{label}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums">{value}</p>
      <p className="mt-0.5 text-xs text-muted">
        {delta && <span className="font-semibold text-ink">{delta}</span>}{delta && sub ? " · " : ""}{sub}
      </p>
      {href && <p className="mt-2 text-xs font-semibold text-accent opacity-70 transition group-hover:opacity-100">Ver lista →</p>}
    </>
  );
  return href ? (
    <Link href={href} className="card group block p-4 transition hover:-translate-y-0.5 hover:border-accent">{inner}</Link>
  ) : (
    <div className="card p-4">{inner}</div>
  );
}

function Panel({ title, sub, children, className = "" }: { title: string; sub?: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`card p-4 sm:p-5 ${className}`}>
      <h3 className="text-base font-semibold">{title}</h3>
      {sub && <p className="text-xs text-muted">{sub}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

const MONTHS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
function keyLabel(k: string, monthly: boolean) {
  const [y, m, d] = k.split("-");
  return monthly ? `${MONTHS[Number(m) - 1]}/${y.slice(2)}` : `${d}/${m}`;
}
function pct(now: number, before: number) {
  if (!before) return undefined;
  const v = Math.round(((now - before) / before) * 100);
  return `${v > 0 ? "+" : ""}${v}%`;
}
const pl = (v: number, one: string, many: string) => `${n(v)} ${v === 1 ? one : many}`;
const hours = (sec: number) => (sec >= 3600 ? `${(sec / 3600).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} h` : `${Math.round(sec / 60)} min`);

// Barras verticais: faturamento por mes
function Bars({ values, labels }: { values: number[]; labels: string[] }) {
  const W = 560, H = 180, pad = 26, bw = 44;
  const max = Math.max(...values, 1) * 1.15;
  const step = (W - pad * 2) / values.length;
  return (
    <svg viewBox={`0 0 ${W} ${H + 24}`} className="w-full" role="img" aria-label="Faturamento por mês">
      {[0, 0.5, 1].map((t) => (
        <line key={t} x1={pad} x2={W - pad} y1={H - t * (H - 20)} y2={H - t * (H - 20)} stroke="var(--line)" strokeWidth="1" />
      ))}
      {values.map((v, i) => {
        const h = (v / max) * (H - 20);
        const x = pad + i * step + (step - bw) / 2;
        return (
          <g key={i}>
            <title>{`${labels[i]}: ${brl(v)}`}</title>
            {v > 0 && <path d={`M${x},${H} v${-(h - 4)} q0,-4 4,-4 h${bw - 8} q4,0 4,4 v${h - 4} z`} fill="var(--accent)" />}
            {v > 0 && v === Math.max(...values) && (
              <text x={x + bw / 2} y={H - h - 8} textAnchor="middle" fontSize="13" fontWeight="600" fill="var(--ink)">{brl(v)}</text>
            )}
            <text x={x + bw / 2} y={H + 18} textAnchor="middle" fontSize="12" fill="var(--muted)">{labels[i]}</text>
          </g>
        );
      })}
    </svg>
  );
}

// Linha de 30 dias com area suave
function Line({ values, keys, monthly, label, unit }: { values: number[]; keys: string[]; monthly: boolean; label: string; unit: string }) {
  const W = 560, H = 150, pad = 8;
  const max = Math.max(...values, 1) * 1.15;
  const x = (i: number) => pad + (i / Math.max(values.length - 1, 1)) * (W - pad * 2);
  const y = (v: number) => H - (v / max) * (H - 10);
  const d = values.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  const last = values.length - 1;
  const gid = "g" + label.replace(/[^a-z]/gi, "");
  return (
    <svg viewBox={`0 0 ${W} ${H + 22}`} className="w-full" role="img" aria-label={label}>
      <defs>
        <linearGradient id={gid} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="var(--accent)" stopOpacity="0.28" />
          <stop offset="1" stopColor="var(--accent)" stopOpacity="0" />
        </linearGradient>
      </defs>
      <line x1={pad} x2={W - pad} y1={H} y2={H} stroke="var(--line)" />
      <path d={`${d} L${x(last)},${H} L${x(0)},${H} Z`} fill={`url(#${gid})`} />
      <path d={d} fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinejoin="round" />
      <circle cx={x(last)} cy={y(values[last])} r="4.5" fill="var(--accent)" stroke="var(--surface)" strokeWidth="2" />
      {values.map((v, i) => <rect key={i} x={x(i) - 9} y={0} width={18} height={H} fill="transparent"><title>{`${keyLabel(keys[i], monthly)}: ${n(v)} ${unit}`}</title></rect>)}
      <text x={pad} y={H + 17} fontSize="12" fill="var(--muted)">{keyLabel(keys[0], monthly)}</text>
      <text x={W - pad} y={H + 17} fontSize="12" fill="var(--muted)" textAnchor="end">{monthly ? "este mês" : "hoje"}</text>
    </svg>
  );
}

export async function Dashboard({ period }: { period: Period }) {
  const d = await dashboard(period);
  const periodLabel = PERIODS.find(([k]) => k === period)![1];
  const lastMonthName = new Date(new Date().setDate(0)).toLocaleDateString("pt-BR", { month: "long", timeZone: "America/Sao_Paulo" });
  const activeTotal = d.subs.monthly + d.subs.yearly;
  const convRate = d.signups.now ? Math.round((d.signups.converted / d.signups.now) * 100) : 0;
  const maxClicks = Math.max(...d.clicks.map((c) => c.total), 1);
  const totalClicks = d.clicks.reduce((a, c) => a + c.total, 0);
  const signupsTotal = d.series.signups.reduce((a, v) => a + v, 0);
  const minutesTotal = d.series.minutes.reduce((a, v) => a + v, 0);
  const videoMinutesTotal = d.series.videoMinutes.reduce((a, v) => a + v, 0);

  return (
    <div className="mb-8 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl font-semibold">Visão geral</h2>
        <nav className="flex gap-1 rounded-full border border-line bg-surface p-1 text-xs font-semibold">
          {PERIODS.map(([k, label]) => (
            <Link key={k} href={`?p=${k}`} scroll={false} className={`rounded-full px-3 py-1.5 ${k === period ? "bg-ink text-paper" : "text-muted hover:text-ink"}`}>{label}</Link>
          ))}
        </nav>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Tile label="Recebido no mês" value={brl(d.revenueThisMonth)} delta={pct(d.revenueThisMonth, d.revenueLastMonth)} sub={`${brl(d.revenueLastMonth)} em ${lastMonthName}`} />
        <Tile href="/admin/usuarios?f=ativos" label="Assinantes ativos" value={n(activeTotal)} delta={d.subs.new_in_period ? `+${d.subs.new_in_period}` : undefined} sub={`${n(d.subs.monthly)} mensal · ${n(d.subs.yearly)} anual`} />
        <Tile label="Novos cadastros" value={n(d.signups.now)} delta={pct(d.signups.now, d.signups.before)} sub={`${pl(d.signups.converted, "virou assinante", "viraram assinantes")} (${convRate}%)`} />
        <Tile label="Tempo ouvido" value={hours(d.listen.seconds)} sub={d.listen.listeners ? `${pl(d.listen.listeners, "ouvinte", "ouvintes")} · ${hours(Math.round(d.listen.seconds / d.listen.listeners))} por pessoa` : "Sem audição no período"} />
      </div>
      <p className="text-xs text-muted">Período: {periodLabel}. &quot;Recebido no mês&quot; é sempre o mês atual. O tempo dos administradores entra na audição (desde 28/12/2026); os cliques deles não entram.</p>

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Panel title="Faturamento por mês" sub="Pagamentos confirmados no Asaas">
          <Bars values={d.revenue.values} labels={d.revenue.labels} />
        </Panel>
        <Panel title={d.series.monthly ? "Novos cadastros por mês" : "Novos cadastros por dia"} sub={`${n(signupsTotal)} em ${periodLabel}`}>
          <Line values={d.series.signups} keys={d.series.labels} monthly={d.series.monthly} label="Novos cadastros" unit="cadastros" />
        </Panel>
        <Panel title={d.series.monthly ? "Minutos ouvidos por mês" : "Minutos ouvidos por dia"} sub={`${n(minutesTotal)} minutos de audiolivro`}>
          <Line values={d.series.minutes} keys={d.series.labels} monthly={d.series.monthly} label="Minutos ouvidos" unit="minutos" />
        </Panel>
        <Panel title={d.series.monthly ? "Minutos assistidos por mês" : "Minutos assistidos por dia"} sub={`${n(videoMinutesTotal)} minutos de vídeo`}>
          <Line values={d.series.videoMinutes} keys={d.series.labels} monthly={d.series.monthly} label="Minutos assistidos" unit="minutos" />
        </Panel>
        <Panel title="Cliques nos botões de venda" sub={totalClicks ? `${pl(totalClicks, "clique", "cliques")} · livros com mais interesse` : undefined}>
          {d.clicks.length === 0 ? (
            <p className="text-sm text-muted">Nenhum clique em {periodLabel}. Cada pessoa conta uma vez a cada 10 minutos por botão.</p>
          ) : (
          <ul className="space-y-3">
            {d.clicks.map((c) => (
              <li key={c.book.id} className="flex items-center gap-3">
                <div className="w-8 shrink-0"><Cover book={c.book} className="!rounded" /></div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="truncate text-sm font-semibold">{c.book.title}</p>
                    <p className="shrink-0 text-sm font-semibold tabular-nums">{c.total}</p>
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/10">
                    <div className="h-full rounded-full bg-accent" style={{ width: `${(c.total / maxClicks) * 100}%` }} />
                  </div>
                  <p className="mt-1 text-xs text-muted">
                    {[c.store && `${c.store} loja`, c.author && `${c.author} autor (livro)`, c.course && `${c.course} apostila`].filter(Boolean).join(" · ")}
                  </p>
                </div>
              </li>
            ))}
          </ul>
          )}
        </Panel>
        <Panel title="Últimos assinantes" sub="Os 10 mais recentes, com o tipo de assinatura">
          {d.lastSubs.length === 0 ? (
            <p className="text-sm text-muted">Nenhum assinante ainda.</p>
          ) : (
            <ol className="divide-y divide-line">
              {d.lastSubs.map((s, i) => (
                <li key={`${s.via}-${s.email}`} className="flex items-baseline justify-between gap-3 py-2 first:pt-0">
                  <div className="min-w-0">
                    {s.id ? (
                      <Link href={`/admin/usuarios/${s.id}`} className="truncate text-sm font-semibold hover:underline">{s.name || s.email}</Link>
                    ) : <p className="truncate text-sm font-semibold">{s.name || s.email}</p>}
                    <p className="truncate text-xs text-muted">
                      {s.email} · {s.via === "hotmart" ? "Hotmart" : s.billing === "PIX" ? "Pix" : "Cartão"}
                      {s.coupon ? ` · cupom ${s.coupon}` : ""}
                      {s.status === "overdue" ? " · em atraso" : s.status === "canceled" ? " · cancelada" : ""}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${s.plan === "yearly" ? "bg-accent text-accent-ink" : "bg-white/10"}`}>
                      {s.plan === "yearly" ? "Anual" : s.plan === "monthly" ? "Mensal" : "—"}
                    </span>
                    <p className="mt-1 text-xs text-muted tabular-nums">{s.at.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", year: "2-digit" })}</p>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </Panel>
        <RankPanel title="Livros mais ouvidos" sub={`Por minutos ouvidos em ${periodLabel}`} rows={d.topBooks} who="ouvinte" whoPl="ouvintes" empty="Ainda não há audição registrada neste período." />
        <PeoplePanel title="Quem mais ouve" sub={`Minutos de audiolivro por pessoa em ${periodLabel}`} people={d.listeners} unit="livro" unitPl="livros" empty="Ainda não há audição registrada neste período." />
        <RankPanel title="Vídeos mais assistidos" sub={`Por minutos assistidos em ${periodLabel}`} rows={d.topVideos} who="pessoa" whoPl="pessoas" empty="Ainda não há vídeo assistido neste período." />
        <PeoplePanel title="Quem mais assiste" sub={`Minutos de vídeo por pessoa em ${periodLabel}`} people={d.watchers} unit="série" unitPl="séries" empty="Ainda não há vídeo assistido neste período." />
      </div>
    </div>
  );
}

type DashData = Awaited<ReturnType<typeof dashboard>>;

function RankPanel({ title, sub, rows, who, whoPl, empty }: { title: string; sub: string; rows: DashData["topBooks"]; who: string; whoPl: string; empty: string }) {
  return (
    <Panel title={title} sub={sub}>
      {rows.length === 0 ? (
        <p className="text-sm text-muted">{empty}</p>
      ) : (
        <ol className="space-y-3">
          {rows.map((r, i) => (
            <li key={r.book.id} className="flex items-center gap-3">
              <span className={`w-5 shrink-0 text-right text-sm font-bold tabular-nums ${i < 3 ? "text-accent" : "text-muted"}`}>{i + 1}</span>
              <div className={`${r.book.kind === "video" ? "w-14" : "w-8"} shrink-0`}><Cover book={r.book} className="!rounded" /></div>
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2">
                  <Link href={`/livro/${r.book.slug}`} className="truncate text-sm font-semibold hover:underline">{r.book.title}</Link>
                  <p className="shrink-0 text-sm font-semibold tabular-nums">{hours(r.seconds)}</p>
                </div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/10">
                  <div className="h-full rounded-full bg-accent" style={{ width: `${(r.seconds / rows[0].seconds) * 100}%` }} />
                </div>
                <p className="mt-1 text-xs text-muted">{pl(r.listeners, who, whoPl)} · {pl(r.plays, "reprodução", "reproduções")}{r.done ? ` · ${pl(r.done, "concluiu", "concluíram")}` : ""}</p>
              </div>
            </li>
          ))}
        </ol>
      )}
      <Link href="/admin/ranking" className="mt-4 inline-block text-xs font-semibold text-accent underline">Ver ranking completo →</Link>
    </Panel>
  );
}

function PeoplePanel({ title, sub, people, unit, unitPl, empty }: { title: string; sub: string; people: DashData["listeners"]; unit: string; unitPl: string; empty: string }) {
  return (
    <Panel title={title} sub={sub}>
      {people.length === 0 ? (
        <p className="text-sm text-muted">{empty}</p>
      ) : (
        <ol className="divide-y divide-line">
          {people.map((u, i) => (
            <li key={u.id} className="flex gap-3 py-2.5 first:pt-0">
              <span className={`w-5 shrink-0 text-right text-sm font-bold tabular-nums ${i < 3 ? "text-accent" : "text-muted"}`}>{i + 1}</span>
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2">
                  <Link href={`/admin/usuarios/${u.id}`} className="truncate text-sm font-semibold hover:underline" title="Ver histórico completo">{u.name || u.email}</Link>
                  <p className="shrink-0 text-sm font-semibold tabular-nums">{hours(u.seconds)}</p>
                </div>
                <p className="truncate text-xs text-muted">{u.email} · {pl(u.books, unit, unitPl)} · última vez {u.last.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit" })}</p>
                <p className="mt-0.5 line-clamp-2 text-xs">
                  {u.top.map((b, j) => (
                    <span key={b.book_id}>{j ? " · " : ""}<Link href={`/livro/${b.slug}`} className="hover:underline">{b.title}</Link> <span className="text-muted">({hours(b.seconds)})</span></span>
                  ))}
                  {u.books > u.top.length && <span className="text-muted"> · +{u.books - u.top.length}</span>}
                </p>
                <Link href={`/admin/usuarios/${u.id}`} className="text-xs font-semibold text-accent underline">Histórico completo →</Link>
              </div>
            </li>
          ))}
        </ol>
      )}
    </Panel>
  );
}
