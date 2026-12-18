// SIMULACAO do dashboard do Painel: todos os numeros sao ficticios.
import { Cover } from "@/components/BookCard";
import type { Book } from "@/lib/catalog";

const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const n = (v: number) => v.toLocaleString("pt-BR");

// ---- dados ficticios ----
const MONTHS = ["jul", "ago", "set", "out", "nov", "dez"];
const REVENUE = [0, 0, 0, 0, 1190, 2874.5];
const SIGNUPS_30D = [3, 5, 2, 8, 6, 4, 9, 12, 7, 5, 6, 11, 14, 9, 8, 10, 7, 13, 16, 12, 9, 11, 15, 18, 14, 10, 12, 17, 21, 19];
const LISTEN_30D = [210, 260, 190, 340, 310, 280, 420, 510, 380, 360, 400, 520, 610, 480, 450, 530, 470, 640, 720, 600, 560, 590, 700, 810, 760, 640, 690, 820, 910, 870];

function Tile({ label, value, sub, delta }: { label: string; value: string; sub?: string; delta?: string }) {
  return (
    <div className="card p-4">
      <p className="text-xs text-muted">{label}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums">{value}</p>
      <p className="mt-0.5 text-xs text-muted">
        {delta && <span className="font-semibold text-ink">{delta}</span>}{delta && sub ? " · " : ""}{sub}
      </p>
    </div>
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

// Barras verticais: faturamento por mes
function Bars({ values, labels }: { values: number[]; labels: string[] }) {
  const W = 560, H = 180, pad = 26, bw = 44;
  const max = Math.max(...values) * 1.15;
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
            {v > 0 && i === values.length - 1 && (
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
function Line({ values, label, unit }: { values: number[]; label: string; unit: string }) {
  const W = 560, H = 150, pad = 8;
  const max = Math.max(...values) * 1.15;
  const x = (i: number) => pad + (i / (values.length - 1)) * (W - pad * 2);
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
      {values.map((v, i) => <rect key={i} x={x(i) - 9} y={0} width={18} height={H} fill="transparent"><title>{`Dia ${i + 1}: ${n(v)} ${unit}`}</title></rect>)}
      <text x={pad} y={H + 17} fontSize="12" fill="var(--muted)">há 30 dias</text>
      <text x={W - pad} y={H + 17} fontSize="12" fill="var(--muted)" textAnchor="end">hoje</text>
    </svg>
  );
}

export function DashboardMock({ books }: { books: Book[] }) {
  const clicks = [
    { book: books[1], store: 31, author: 18, course: 9 },
    { book: books[0], store: 24, author: 0, course: 0 },
    { book: books[4], store: 12, author: 14, course: 6 },
    { book: books[2], store: 17, author: 0, course: 0 },
    { book: books[8], store: 0, author: 11, course: 4 },
  ].filter((c) => c.book).map((c) => ({ ...c, total: c.store + c.author + c.course })).sort((a, b) => b.total - a.total);
  const maxClicks = Math.max(...clicks.map((c) => c.total));
  const totalClicks = clicks.reduce((a, c) => a + c.total, 0);

  return (
    <div className="mb-8 space-y-4">
      <p className="rounded-xl border border-warn/60 px-3 py-2 text-xs text-warn">Simulação: todos os números desta área são fictícios.</p>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl font-semibold">Visão geral</h2>
        <nav className="flex gap-1 rounded-full border border-line bg-surface p-1 text-xs font-semibold">
          {["7 dias", "30 dias", "90 dias", "12 meses"].map((p) => (
            <span key={p} className={`rounded-full px-3 py-1.5 ${p === "30 dias" ? "bg-ink text-paper" : "text-muted"}`}>{p}</span>
          ))}
        </nav>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Tile label="Recebido no mês" value={brl(2874.5)} delta="+142%" sub="vs. novembro" />
        <Tile label="Assinantes ativos" value="118" delta="+37" sub="102 mensal · 16 anual" />
        <Tile label="Novos cadastros" value="312" delta="+64%" sub="41 viraram assinantes (13%)" />
        <Tile label="Tempo ouvido" value="276 h" sub="148 ouvintes · 1,9 h por pessoa" />
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Panel title="Faturamento por mês" sub="Pagamentos confirmados no Asaas">
          <Bars values={REVENUE} labels={MONTHS} />
        </Panel>
        <Panel title="Novos cadastros por dia" sub="312 nos últimos 30 dias">
          <Line values={SIGNUPS_30D} label="Novos cadastros por dia" unit="cadastros" />
        </Panel>
        <Panel title="Minutos ouvidos por dia" sub="Soma de todos os livros">
          <Line values={LISTEN_30D} label="Minutos ouvidos por dia" unit="minutos" />
        </Panel>
        <Panel title="Cliques nos botões de venda" sub={`${totalClicks} cliques · livros com mais interesse`}>
          <ul className="space-y-3">
            {clicks.map((c) => (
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
        </Panel>
      </div>
    </div>
  );
}
