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
import { Testimonials } from "@/components/Testimonials";
import { featuredReviews } from "@/lib/reviews";
import { getAnnualOffer } from "@/lib/plans";
import { TopTen } from "@/components/TopTen";
import { topTenBooks } from "@/lib/stats";
import { KindTabs, type Kind } from "@/components/KindTabs";
import { newLook } from "@/lib/look";
import { seasonName, episodesLabel, isMovie, type Book } from "@/lib/catalog";

export const metadata = { title: "Início" };

function greeting() {
  const h = Number(new Intl.DateTimeFormat("pt-BR", { hour: "numeric", hour12: false, timeZone: "America/Sao_Paulo" }).format(new Date()));
  return h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite";
}

export default async function Biblioteca({ searchParams }: { searchParams: Promise<{ bemvindo?: string; tipo?: string }> }) {
  const sp = await searchParams;
  const welcome = sp.bemvindo === "1";
  const user = await getCurrentUser();
  // Estetica nova: separa audiolivros e videos (so admin ve, ate ser ligada para todos)
  const look = await newLook(user);
  const kind: Kind = !look ? "tudo" : sp.tipo === "audio" ? "audio" : sp.tipo === "video" ? "video" : "tudo";
  // Na estetica nova, as prateleiras de livro mostram so audiolivros; videos tem as proprias
  const audioOnly = <T extends Book>(list: T[], n = 12): T[] => (look ? list.filter((b) => b.kind !== "video") : list).slice(0, n);
  const videoOnly = <T extends Book>(list: T[], n = 12): T[] => list.filter((b) => b.kind === "video").slice(0, n);
  const byKind = <T extends Book>(list: T[], n = 12): T[] => (kind === "video" ? videoOnly(list, n) : kind === "audio" ? audioOnly(list, n) : list.slice(0, n));
  const [featuredAll, recentAll, popularAll, categories, access, resumeAll, wantAll, freeAll, top] = await Promise.all([
    featuredBooks(look ? 30 : 6),
    listBooks({ limit: look ? 80 : 12 }),
    popularBooks(look ? 40 : 12),
    listCategories({ onlyWithBooks: true, kind: look && sp.tipo === "video" ? "video" : "audio" }),
    user ? hasAccess(user) : Promise.resolve(false),
    user ? continueListening(user.id, 30) : Promise.resolve([]),
    user ? shelfBooks(user.id, "want") : Promise.resolve([]),
    freeBooks(look ? 40 : 12),
    topTenBooks().catch(() => []),
  ]);
  // Top 10 so aparece com pelo menos 3 livros no ranking; antes disso fica a prateleira antiga
  // Top 10 e ranking de audiolivros (videos ficam de fora)
  const topAudio = look ? top.filter((b) => b.kind !== "video") : top;
  const showTop = topAudio.length >= 3;
  // Administrador ve tambem os videos em destaque ainda em rascunho
  const draftFeatured = look && user?.role === "admin"
    ? (await listBooks({ includeUnpublished: true, limit: 300 })).filter((b) => !b.published && b.featured && b.kind === "video")
    : [];
  const featured = byKind([...draftFeatured, ...featuredAll], 6);
  const resume = byKind(resumeAll, 12);
  const wantList = byKind(wantAll, 30);
  const free = kind === "video" ? videoOnly(freeAll) : audioOnly(freeAll);
  const recent = audioOnly(recentAll);
  const popular = audioOnly(popularAll);
  // Uma serie com varias temporadas vira um cartao so (abre na temporada 1)
  const videoGroups = new Map<string, { first: Book; seasons: number; episodes: number }>();
  // Administrador ve tambem as series em rascunho, para conferir antes de publicar
  const videoPool = look && user?.role === "admin" ? await listBooks({ includeUnpublished: true, limit: 300 }) : recentAll;
  for (const b of videoOnly(videoPool, 300)) {
    const key = b.series_id ?? b.id;
    const g = videoGroups.get(key);
    if (!g) videoGroups.set(key, { first: b, seasons: 1, episodes: b.chapter_count });
    else {
      g.seasons++; g.episodes += b.chapter_count;
      if ((b.series_position ?? 999) < (g.first.series_position ?? 999)) g.first = b;
    }
  }
  const videos = [...videoGroups.values()].slice(0, 24).map((g) => g.first);
  // Nas prateleiras de categoria cada cartao e uma temporada: mostra qual e, com os episodios dela
  const seasonInfo = (b: Book) =>
    [seasonName(b), episodesLabel(b), b.total_seconds ? formatDuration(b.total_seconds) : null]
      .filter(Boolean).join(" · ");
  const videoInfo = (b: Book) => {
    const g = videoGroups.get(b.series_id ?? b.id);
    if (!g || g.seasons < 2) return `${episodesLabel(b)} · ${formatDuration(b.total_seconds)}`;
    return `${g.seasons} temporadas · ${g.episodes} episódios`;
  };
  const movies = videos.filter(isMovie), seriesV = videos.filter((b) => !isMovie(b));
  const showVideos = look && kind !== "audio";
  const showAudio = kind !== "video";
  const byCategory = (await Promise.all(categories.map(async (c) => {
    const list = await booksInCategory(c.id, look ? 40 : 12);
    return { c, books: kind === "video" ? videoOnly(list) : audioOnly(list) };
  }))).filter((x) => x.books.length > 0);

  return (
    <div>
      {welcome && user && !access && (
        <div className="container-page pt-4"><WelcomeNotice name={user.name} hasFreeBooks={free.length > 0} /></div>
      )}
      {look && <div className="container-page pb-6 pt-4"><KindTabs current={kind} /></div>}
      <HeroCarousel
        items={featured.map((b) => ({
          slug: b.slug,
          title: b.kind === "video" && b.series_name ? b.series_name : b.title,
          author: b.author,
          description: b.description,
          coverUrl: coverUrl(b),
          video: b.kind === "video",
          movie: isMovie(b),
          meta: (b.kind === "video"
            ? [seasonName(b), episodesLabel(b), formatDuration(b.total_seconds)]
            : [b.series_name && `${b.series_name}${b.series_position ? ` · Vol. ${b.series_position}` : ""}`, formatDuration(b.total_seconds)])
            .filter(Boolean)
            .join(" · "),
        }))}
      />

      <div className="container-page mb-10 mt-2 space-y-4">
        {user && <p className="text-sm text-muted">{greeting()}, {user.name.split(" ")[0]}.</p>}
        <SearchBox />
        <CategoryChips categories={categories} all={showAudio} />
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

      {kind !== "video" && recent.length === 0 && <p className="container-page text-muted">Nenhum título publicado ainda.</p>}
      {kind === "video" && videos.length === 0 && <p className="container-page text-muted">As séries em vídeo chegam em breve.</p>}

      {resume.length > 0 && (
        <Row title={kind === "video" ? "Continuar assistindo" : look && kind === "tudo" ? "Continuar" : "Continuar ouvindo"}>
          {resume.map((b) => <div key={b.id} className="shrink-0 snap-start"><ContinueCard book={b} /></div>)}
        </Row>
      )}
      <Shelf title={kind === "video" ? "Quero assistir" : look && kind === "tudo" ? "Minha lista" : "Quero ouvir"} eyebrow="Sua lista" href="/estante?aba=quero" books={wantList} />
      {showVideos && kind === "tudo" && seriesV.length > 0 && <Shelf title="Séries em vídeo" eyebrow="Para assistir" href="/biblioteca?tipo=video" hrefLabel="Ver todas" books={seriesV} subtitle={videoInfo} />}
      {showVideos && kind === "tudo" && movies.length > 0 && <Shelf title="Filmes" eyebrow="Para assistir" href="/biblioteca?tipo=video" hrefLabel="Ver todos" books={movies} subtitle={videoInfo} />}
      {!access && <div id="ouca-gratis" className="scroll-mt-20"><Shelf title={kind === "video" ? "Assista grátis" : "Ouça grátis"} eyebrow="Para conhecer" books={free} /></div>}
      {kind === "video" && seriesV.length > 0 && <Shelf title="Séries em vídeo" eyebrow="Para assistir" books={seriesV} subtitle={videoInfo} />}
      {kind === "video" && movies.length > 0 && <Shelf title="Filmes" eyebrow="Para assistir" books={movies} subtitle={videoInfo} />}
      {showAudio && showTop && <TopTen books={topAudio} />}
      {showAudio && <Shelf title={look ? "Novos audiolivros" : "Novidades"} eyebrow="Acabaram de chegar" books={recent} />}
      {kind === "tudo" && <Testimonials reviews={await featuredReviews(12)} />}
      {showAudio && <div className="container-page mb-12"><MissionCard /></div>}
      {showAudio && !showTop && <Shelf title="Mais ouvidos" eyebrow="Em alta" books={popular} />}
      {byCategory.map(({ c, books }) => (
        <Shelf key={c.id} title={c.name} href={`/categoria/${c.slug}`} books={books} subtitle={kind === "video" ? seasonInfo : undefined} />
      ))}
    </div>
  );
}
