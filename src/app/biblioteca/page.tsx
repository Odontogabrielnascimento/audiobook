import Link from "next/link";
import { ContinueCard } from "@/components/BookCard";
import { CategoryChips } from "@/components/CategoryChips";
import { HeroCarousel } from "@/components/HeroCarousel";
import { SearchBox } from "@/components/SearchBox";
import { Row, Shelf } from "@/components/Shelf";
import { getCurrentUser, hasAccess } from "@/lib/auth";
import {
  booksInCategory, continueListening, coverUrl, featuredBooks, freeBooks, listBooks, listCategories, popularBooks, shelfBooks,
} from "@/lib/catalog";
import { config, formatBRL, formatDuration } from "@/lib/config";
import { OfferBanner } from "@/components/OfferBanner";
import { WelcomeNotice } from "@/components/WelcomeNotice";
import { MissionCard } from "@/components/MissionCard";
import { TopTen } from "@/components/TopTen";
import { getBookBySlug } from "@/lib/catalog";
import { getAnnualOffer } from "@/lib/plans";

export const metadata = { title: "Início" };

function greeting() {
  const h = Number(new Intl.DateTimeFormat("pt-BR", { hour: "numeric", hour12: false, timeZone: "America/Sao_Paulo" }).format(new Date()));
  return h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite";
}

export default async function Biblioteca({ searchParams }: { searchParams: Promise<{ bemvindo?: string }> }) {
  const welcome = (await searchParams).bemvindo === "1";
  const user = await getCurrentUser();
  const [featured, recent, popular, categories, access, resume, wantList, free] = await Promise.all([
    featuredBooks(6),
    listBooks({ limit: 12 }),
    Promise.resolve([]),
    listCategories({ onlyWithBooks: true }),
    user ? hasAccess(user) : Promise.resolve(false),
    user ? continueListening(user.id) : Promise.resolve([]),
    user ? shelfBooks(user.id, "want") : Promise.resolve([]),
    freeBooks(12),
  ]);
  // SIMULACAO: ordem ficticia do ranking
  const MOCK = ["campo-de-batalha-da-mente","a-plenitude-da-tristeza","a-raiz-de-rejeicao","saqueando-o-inferno-volume-1","como-ser-um-bom-lider","aqueles-que-deixam-voce","eu-meu-pavio-curto-e-deus","lealdade-e-deslealdade","quando-deus-diz-nao","os-dez-principais-erros-que-os-pastores-cometem"];
  const top = (await Promise.all(MOCK.map((s) => getBookBySlug(s)))).filter((b) => !!b);
  const byCategory = await Promise.all(categories.map(async (c) => ({ c, books: await booksInCategory(c.id, 12) })));

  return (
    <div>
      {welcome && user && !access && (
        <div className="container-page pt-4"><WelcomeNotice name={user.name} hasFreeBooks={free.length > 0} /></div>
      )}
      <HeroCarousel
        items={featured.map((b) => ({
          slug: b.slug,
          title: b.title,
          author: b.author,
          description: b.description,
          coverUrl: coverUrl(b),
          meta: [b.series_name && `${b.series_name}${b.series_position ? ` · Vol. ${b.series_position}` : ""}`, formatDuration(b.total_seconds)]
            .filter(Boolean)
            .join(" · "),
        }))}
      />

      <div className="container-page mb-10 mt-2 space-y-4">
        {user && <p className="text-sm text-muted">{greeting()}, {user.name.split(" ")[0]}.</p>}
        <SearchBox />
        <CategoryChips categories={categories} />
      </div>

      {!access && (await getAnnualOffer()).active && (
        <div className="container-page mb-12"><OfferBanner href={user ? "/assinar" : "/cadastro?next=/assinar"} /></div>
      )}
      {!access && !(await getAnnualOffer()).active && (
        <div className="container-page mb-12">
          <div className="glow relative overflow-hidden rounded-3xl border border-accent/20 p-6 sm:p-8">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">Assinatura</p>
            <p className="mt-2 max-w-lg font-serif text-2xl font-semibold sm:text-3xl">Todo o catálogo por {formatBRL(config.planPrice)} ao mês.</p>
            <p className="mt-2 text-sm text-muted">Pix ou cartão. Cancele quando quiser.</p>
            <Link href={user ? "/assinar" : "/cadastro?next=/assinar"} className="btn-primary mt-5 !px-6 !py-3">Assinar agora</Link>
          </div>
        </div>
      )}

      {recent.length === 0 && <p className="container-page text-muted">Nenhum título publicado ainda.</p>}

      {resume.length > 0 && (
        <Row title="Continuar ouvindo">
          {resume.map((b) => <div key={b.id} className="shrink-0 snap-start"><ContinueCard book={b} /></div>)}
        </Row>
      )}
      <Shelf title="Quero ouvir" eyebrow="Sua lista" href="/estante?aba=quero" books={wantList} />
      {!access && <div id="ouca-gratis" className="scroll-mt-20"><Shelf title="Ouça grátis" eyebrow="Para conhecer" books={free} /></div>}
      <TopTen books={top} />
      <Shelf title="Novidades" eyebrow="Acabaram de chegar" books={recent} />
      <div className="container-page mb-12"><MissionCard /></div>
      {/* Mais ouvidos substituido pelo Top 10 */}
      {byCategory.map(({ c, books }) => (
        <Shelf key={c.id} title={c.name} href={`/categoria/${c.slug}`} books={books} />
      ))}
    </div>
  );
}
