import Link from "next/link";
import { Cover } from "@/components/BookCard";
import { requireAdmin } from "@/lib/auth";
import { getBookBySlug, type Book } from "@/lib/catalog";

export const metadata = { title: "Ranking" };

// SIMULACAO: numeros ficticios
const MOCK: [string, number, number, number, number][] = [
  // slug, minutos, reproducoes, ouvintes, concluiram
  ["campo-de-batalha-da-mente", 4870, 212, 61, 18],
  ["a-plenitude-da-tristeza", 3920, 188, 54, 22],
  ["a-raiz-de-rejeicao", 3105, 140, 47, 9],
  ["saqueando-o-inferno-volume-1", 2760, 121, 39, 11],
  ["como-ser-um-bom-lider", 2210, 97, 33, 14],
  ["aqueles-que-deixam-voce", 1980, 88, 30, 7],
  ["eu-meu-pavio-curto-e-deus", 1640, 75, 26, 5],
  ["lealdade-e-deslealdade", 1295, 61, 22, 6],
  ["quando-deus-diz-nao", 1010, 44, 18, 8],
  ["os-dez-principais-erros-que-os-pastores-cometem", 860, 39, 15, 3],
  ["celebracao-da-disciplina", 540, 23, 11, 2],
  ["alianca-de-sangue", 310, 14, 7, 1],
];

const n = (v: number) => v.toLocaleString("pt-BR");
const hm = (min: number) => (min >= 60 ? `${Math.floor(min / 60)}h${String(min % 60).padStart(2, "0")}` : `${min} min`);

export default async function Ranking({ searchParams }: { searchParams: Promise<{ p?: string }> }) {
  await requireAdmin();
  const p = (await searchParams).p ?? "30";
  const rows = (await Promise.all(MOCK.map(async ([slug, min, plays, people, done]) => ({ book: await getBookBySlug(slug), min, plays, people, done }))))
    .filter((r): r is { book: Book; min: number; plays: number; people: number; done: number } => !!r.book);
  const total = rows.reduce((a, r) => ({ min: a.min + r.min, plays: a.plays + r.plays }), { min: 0, plays: 0 });
  const max = rows[0]?.min ?? 1;
  const periods: [string, string][] = [["7", "7 dias"], ["30", "30 dias"], ["90", "90 dias"], ["tudo", "Desde o início"]];

  return (
    <div className="container-page max-w-5xl py-8">
      <Link href="/admin" className="text-sm text-accent underline">← Painel</Link>
      <div className="mb-6 mt-4 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold">Ranking de audição</h1>
          <p className="mt-1 text-sm text-muted">Ordenado por minutos ouvidos. Só você vê estes números; na página inicial aparece apenas a posição.</p>
        </div>
        <nav className="flex flex-wrap gap-1 rounded-full border border-line bg-surface p-1">
          {periods.map(([v, label]) => (
            <Link key={v} href={`?p=${v}`} className={`rounded-full px-3 py-1.5 text-xs font-semibold ${p === v ? "bg-ink text-paper" : "text-muted hover:text-ink"}`}>{label}</Link>
          ))}
        </nav>
      </div>

      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          ["Tempo ouvido", hm(total.min)],
          ["Reproduções", n(total.plays)],
          ["Ouvintes diferentes", n(148)],
          ["Média por ouvinte", hm(Math.round(total.min / 148))],
        ].map(([label, value]) => (
          <div key={label} className="card p-4">
            <p className="text-xs text-muted">{label}</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums">{value}</p>
          </div>
        ))}
      </div>

      <div className="card overflow-hidden">
        <div className="hidden grid-cols-[2.5rem_1fr_7rem_6.5rem_6.5rem_6rem] gap-3 border-b border-line px-4 py-3 text-xs font-semibold uppercase tracking-wider text-muted md:grid">
          <span>#</span><span>Livro</span><span className="text-right">Tempo</span><span className="text-right">Reproduções</span><span className="text-right">Ouvintes</span><span className="text-right">Concluíram</span>
        </div>
        <ol className="divide-y divide-line">
          {rows.map((r, i) => (
            <li key={r.book.id} className="grid grid-cols-[2rem_3rem_1fr] items-center gap-3 px-4 py-3 md:grid-cols-[2.5rem_1fr_7rem_6.5rem_6.5rem_6rem]">
              <span className={`text-lg font-bold tabular-nums ${i < 3 ? "text-accent" : "text-muted"}`}>{i + 1}</span>
              <div className="contents md:flex md:min-w-0 md:items-center md:gap-3">
                <Cover book={r.book} className="!w-12 !rounded" />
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
      <p className="mt-3 text-xs text-muted">
        Tempo: minutos efetivamente tocados. Reproduções: vezes em que alguém deu play e ouviu pelo menos 30 segundos.
        Ouvintes: pessoas diferentes. Concluíram: ouviram até a última faixa.
      </p>
    </div>
  );
}
