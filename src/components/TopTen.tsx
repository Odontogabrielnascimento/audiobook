import Link from "next/link";
import { Cover } from "@/components/BookCard";
import type { Book } from "@/lib/catalog";

// Vitrine "Top 10 mais ouvidos": numero grande ao lado da capa. So posicao, sem numeros de audiencia.
export function TopTen({ books, period = "nos últimos 30 dias" }: { books: Book[]; period?: string }) {
  if (books.length < 3) return null;
  return (
    <section className="mb-12">
      <div className="container-page mb-4">
        <p className="mb-1 text-xs font-semibold uppercase tracking-[0.18em] text-accent">Ranking</p>
        <h2 className="text-2xl font-semibold sm:text-3xl">Top 10 mais ouvidos</h2>
        <p className="mt-1 text-sm text-muted">Os audiobooks que mais tocaram no Sarça Play {period}.</p>
      </div>
      <div className="mx-auto max-w-6xl">
        <ol className="no-scrollbar flex snap-x gap-1 overflow-x-auto px-4 pb-2 sm:px-6">
          {books.slice(0, 10).map((b, i) => (
            <li key={b.id} className="shrink-0 snap-start">
              <Link href={`/livro/${b.slug}`} className="group flex items-end" aria-label={`${i + 1}º lugar: ${b.title}`}>
                <span
                  aria-hidden
                  className={`relative z-0 -mr-4 select-none font-serif font-black leading-[0.8] tracking-tighter text-transparent transition group-hover:[-webkit-text-stroke-color:var(--flame)] ${i === 9 ? "-mr-6 text-[92px] sm:text-[124px]" : "text-[108px] sm:text-[148px]"}`}
                  style={{ WebkitTextStroke: "2px var(--accent)", ...(i < 3 ? { backgroundImage: "linear-gradient(180deg, rgba(244,163,64,0.35), rgba(228,87,46,0.05))", WebkitBackgroundClip: "text", backgroundClip: "text" } : {}) }}
                >
                  {i + 1}
                </span>
                <div className="relative z-10 w-28 sm:w-36">
                  <Cover book={b} className="transition duration-300 group-hover:-translate-y-1 group-hover:shadow-2xl" />
                </div>
              </Link>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
