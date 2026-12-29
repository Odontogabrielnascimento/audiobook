import Link from "next/link";
import { Cover } from "@/components/BookCard";
import { requireAdmin } from "@/lib/auth";
import { listenTotals, ranking } from "@/lib/stats";

export const metadata = { title: "Ranking" };

const n = (v: number) => v.toLocaleString("pt-BR");
const hm = (min: number) => (min >= 60 ? `${Math.floor(min / 60)}h${String(min % 60).padStart(2, "0")}` : `${min} min`);

export default async function Ranking({ searchParams }: { searchParams: Promise<{ p?: string; tipo?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const raw = sp.p;
  // Audiolivros e videos em rankings separados
  const kind = sp.tipo === "video" ? "video" : "audio";
  const isVideo = kind === "video";
  const q = (o: { p?: string; tipo?: string }) => `?p=${o.p ?? p}${(o.tipo ?? kind) === "video" ? "&tipo=video" : ""}`;
  const p = ["7", "30", "90", "tudo"].includes(raw ?? "") ? raw! : "30";
  const days = p === "tudo" ? null : Number(p);
  const [list, totals] = await Promise.all([ranking(days, { kind }), listenTotals(days, kind)]);
  const rows = list.map((r) => ({ book: r.book, min: Math.round(r.seconds / 60), plays: r.plays, people: r.listeners, done: r.done }));
  const total = { min: Math.round(totals.seconds / 60), plays: totals.plays, people: totals.listeners };
  const max = Math.max(rows[0]?.min ?? 1, 1);
  const periods: [string, string][] = [["7", "7 dias"], ["30", "30 dias"], ["90", "90 dias"], ["tudo", "Desde o início"]];

  return (
    <div className="container-page max-w-5xl py-8">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold">{isVideo ? "Ranking de vídeos" : "Ranking de audição"}</h1>
          <nav className="mt-3 flex gap-1 rounded-full border border-line bg-surface p-1 text-sm font-semibold">
            <Link href={q({ tipo: "audio" })} className={`rounded-full px-4 py-1.5 ${!isVideo ? "bg-accent text-accent-ink" : "text-muted hover:text-ink"}`}>Audiolivros</Link>
            <Link href={q({ tipo: "video" })} className={`rounded-full px-4 py-1.5 ${isVideo ? "bg-accent text-accent-ink" : "text-muted hover:text-ink"}`}>Vídeos</Link>
          </nav>
          <p className="mt-2 text-sm text-muted">Ordenado por minutos {isVideo ? "assistidos" : "ouvidos"}. Só você vê estes números; na página inicial aparece apenas a posição.</p>
        </div>
        <nav className="flex flex-wrap gap-1 rounded-full border border-line bg-surface p-1">
          {periods.map(([v, label]) => (
            <Link key={v} href={q({ p: v })} className={`rounded-full px-3 py-1.5 text-xs font-semibold ${p === v ? "bg-ink text-paper" : "text-muted hover:text-ink"}`}>{label}</Link>
          ))}
        </nav>
      </div>

      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          [isVideo ? "Tempo assistido" : "Tempo ouvido", hm(total.min)],
          ["Reproduções", n(total.plays)],
          [isVideo ? "Pessoas diferentes" : "Ouvintes diferentes", n(total.people)],
          [isVideo ? "Média por pessoa" : "Média por ouvinte", total.people ? hm(Math.round(total.min / total.people)) : "—"],
        ].map(([label, value]) => (
          <div key={label} className="card p-4">
            <p className="text-xs text-muted">{label}</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums">{value}</p>
          </div>
        ))}
      </div>

      {rows.length === 0 ? (
        <p className="card p-6 text-sm text-muted">{isVideo ? "Ainda não há vídeo assistido neste período." : "Ainda não há audição registrada neste período."} A contagem começou quando este ranking foi ao ar.</p>
      ) : (
      <div className="card overflow-hidden">
        <div className="hidden grid-cols-[2.5rem_1fr_7rem_6.5rem_6.5rem_6rem] gap-3 border-b border-line px-4 py-3 text-xs font-semibold uppercase tracking-wider text-muted md:grid">
          <span>#</span><span>{isVideo ? "Série" : "Livro"}</span><span className="text-right">Tempo</span><span className="text-right">Reproduções</span><span className="text-right">{isVideo ? "Pessoas" : "Ouvintes"}</span><span className="text-right">Concluíram</span>
        </div>
        <ol className="divide-y divide-line">
          {rows.map((r, i) => (
            <li key={r.book.id} className="grid grid-cols-[2rem_3rem_1fr] items-center gap-3 px-4 py-3 md:grid-cols-[2.5rem_1fr_7rem_6.5rem_6.5rem_6rem]">
              <span className={`text-lg font-bold tabular-nums ${i < 3 ? "text-accent" : "text-muted"}`}>{i + 1}</span>
              <div className="contents md:flex md:min-w-0 md:items-center md:gap-3">
                <Cover book={r.book} className={`${isVideo ? "!w-12 md:!w-20" : "!w-12"} !rounded`} />
                <div className="min-w-0">
                  <Link href={`/livro/${r.book.slug}`} className="line-clamp-1 font-semibold hover:underline">{r.book.title}</Link>
                  <p className="truncate text-xs text-muted">{r.book.author}</p>
                  <div className="mt-1.5 h-1 w-full max-w-56 overflow-hidden rounded-full bg-white/10">
                    <div className="h-full rounded-full" style={{ width: `${(r.min / max) * 100}%`, background: "linear-gradient(90deg, var(--accent), var(--flame))" }} />
                  </div>
                  {/* No celular, os numeros vao embaixo do titulo */}
                  <p className="mt-1.5 text-xs text-muted md:hidden">
                    <b className="text-ink">{hm(r.min)}</b> · {n(r.plays)} reproduções · {n(r.people)} ouvintes · {n(r.done)} concluíram
                  </p>
                </div>
              </div>
              <span className="hidden text-right font-semibold tabular-nums md:block">{hm(r.min)}</span>
              <span className="hidden text-right tabular-nums md:block">{n(r.plays)}</span>
              <span className="hidden text-right tabular-nums md:block">{n(r.people)}</span>
              <span className="hidden text-right tabular-nums md:block">{n(r.done)}</span>
            </li>
          ))}
        </ol>
      </div>
      )}
      <p className="mt-3 text-xs text-muted">
        Tempo: minutos efetivamente tocados. Reproduções: vezes em que alguém deu play e ouviu pelo menos 30 segundos.
        Ouvintes: pessoas diferentes. Concluíram: chegaram ao fim da última faixa no período. Sua conta de administrador entra na contagem desde 28/12/2026.
      </p>
    </div>
  );
}
