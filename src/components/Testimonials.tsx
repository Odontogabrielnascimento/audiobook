import Link from "next/link";
import type { Review } from "@/lib/reviews";

// Vitrine de comentarios de assinantes (4 e 5 estrelas): na apresentacao e na pagina inicial
export function Testimonials({ reviews, title = "O que dizem os assinantes" }: { reviews: Review[]; title?: string }) {
  if (reviews.length === 0) return null;
  return (
    <section className="mb-12">
      <div className="container-page mb-4">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">Avaliações</p>
        <h2 className="text-2xl font-semibold sm:text-3xl">{title}</h2>
      </div>
      <div className="container-page no-scrollbar flex snap-x gap-4 overflow-x-auto pb-2">
        {reviews.map((r) => (
          <figure key={`${r.user_id}-${r.book_id}`} className="card flex w-72 shrink-0 snap-start flex-col p-5 sm:w-80">
            <span className="text-warn" aria-label={`${r.stars} de 5 estrelas`}>{"★".repeat(r.stars)}<span className="text-line">{"★".repeat(5 - r.stars)}</span></span>
            <blockquote className="mt-2 line-clamp-6 flex-1 text-sm leading-relaxed">“{r.comment}”</blockquote>
            <figcaption className="mt-3 text-xs text-muted">
              <b className="text-ink">{r.name}</b> sobre{" "}
              <Link href={`/livro/${r.slug}`} className="text-accent hover:underline">{r.title}</Link>
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}
