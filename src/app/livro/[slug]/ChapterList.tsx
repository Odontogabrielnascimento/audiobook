"use client";

import Link from "next/link";
import { usePlayer, type PlayerBook, type PlayerChapter } from "@/components/player/PlayerProvider";
import { fmt } from "@/components/player/PlayerBar";

type Access = "subscribers" | "sample" | "free";

type Props = {
  book: PlayerBook;
  chapters: (PlayerChapter & { video?: boolean; videoId?: string | null })[];
  // Estetica nova: episodios em grade, com miniatura da Bunny (host da CDN)
  grid?: boolean;
  thumbHost?: string | null;
  seasons?: { slug: string; label: string; current: boolean }[];
  access: Access;
  loggedIn: boolean;
  subscribed: boolean;
  progress: { chapterId: string; position: number } | null;
};

const Lock = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-label="Exclusivo para assinantes">
    <rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" />
  </svg>
);

export function ChapterList({ book, chapters, access, loggedIn, subscribed, progress, video = false, grid = false, thumbHost = null, seasons }: Props & { video?: boolean }) {
  // Serie de video: fala em "assistir" e "episodios"; audiolivro continua com "ouvir" e "faixas"
  const verb = video ? "assistir" : "ouvir";
  const p = usePlayer();
  const isFree = (i: number) => access === "free" || (access === "sample" && i === 0);
  const unlocked = (i: number) => subscribed || (loggedIn && isFree(i));
  // Faixas liberadas formam sempre um bloco inicial (amostra: so a primeira)
  const unlockedAll = chapters.filter((_, i) => unlocked(i));
  // Videos abrem na pagina de assistir; o player de audio recebe so as faixas de audio
  const playable = unlockedAll.filter((c) => !c.video).map(({ id, title, duration }) => ({ id, title, duration }));
  const firstVideo = unlockedAll.find((c) => c.video);
  const partial = unlockedAll.length < chapters.length;
  const playerBook = { ...book, partial };

  const resumeIndex = progress ? playable.findIndex((c) => c.id === progress.chapterId) : -1;
  const activeIndex = p.queue?.book.id === book.id ? p.queue.index : -1;
  const signupHref = `/cadastro?next=/livro/${book.slug}`;
  const play = (i: number, at = 0) => p.play(playerBook, playable, i, at);
  const audioIndex = (id: string) => playable.findIndex((c) => c.id === id);

  let cta: React.ReactNode = null;
  if (chapters.length === 0) cta = null;
  else if (!loggedIn) {
    cta = (
      <Link href={signupHref} className="btn-primary">
        {access === "free" ? `Criar conta grátis e ${verb}` : access === "sample" ? `Criar conta grátis e ${verb} a amostra` : `Criar conta para ${verb}`}
      </Link>
    );
  } else if (unlockedAll.length === 0) {
    cta = <Link href="/assinar" className="btn-primary">Assinar para {verb}</Link>;
  } else if (progress && unlockedAll.find((c) => c.id === progress.chapterId)?.video) {
    const v = unlockedAll.find((c) => c.id === progress.chapterId)!;
    cta = (
      <Link href={`/assistir/${v.id}`} className="btn-primary">
        {/* Numero do episodio em vez do titulo inteiro, que deixava o botao comprido */}
        {progress.position > 5
          ? `Continuar · Episódio ${chapters.findIndex((c) => c.id === v.id) + 1} (${fmt(progress.position)})`
          : `Assistir · Episódio ${chapters.findIndex((c) => c.id === v.id) + 1}`}
      </Link>
    );
  } else if (playable.length === 0 && firstVideo) {
    cta = <Link href={`/assistir/${firstVideo.id}`} className="btn-primary">{partial ? "Assistir amostra grátis" : "Começar a assistir"}</Link>;
  } else if (resumeIndex >= 0) {
    cta = (
      <button className="btn-primary" onClick={() => play(resumeIndex, progress!.position)}>
        Continuar · {playable[resumeIndex].title} ({fmt(progress!.position)})
      </button>
    );
  } else {
    cta = (
      <button className="btn-primary" onClick={() => play(0)}>
        {partial ? "Ouvir amostra grátis" : access === "free" && !subscribed ? "Ouvir grátis" : "Começar a ouvir"}
      </button>
    );
  }

  return (
    <section className="mt-8">
      <div className="mb-8 flex flex-wrap items-center gap-3">
        <div className="[&>*]:!px-7 [&>*]:!py-3.5 [&>*]:!text-base">{cta}</div>
        {loggedIn && partial && unlockedAll.length > 0 && (
          <Link href="/assinar" className="btn-ghost !px-6 !py-3.5">Assinar para {verb} completo</Link>
        )}
      </div>
      {!subscribed && access !== "subscribers" && (
        <p className="-mt-4 mb-8 text-sm text-muted">
          {access === "free"
            ? video ? "Esta série é gratuita: basta ter uma conta." : "Este livro é gratuito: basta ter uma conta."
            : video ? "O primeiro episódio é gratuito. Os demais são exclusivos para assinantes." : "A primeira faixa é gratuita. As demais são exclusivas para assinantes."}
        </p>
      )}

      {seasons && (
        <nav aria-label="Temporadas" className="no-scrollbar mb-5 flex gap-2 overflow-x-auto">
          {seasons.map((s) => (
            <Link key={s.slug} href={`/livro/${s.slug}`} aria-current={s.current ? "page" : undefined}
              className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold ${s.current ? "bg-ink text-paper" : "bg-surface text-muted hover:text-ink"}`}>
              {s.label}
            </Link>
          ))}
        </nav>
      )}
      <h2 className="mb-4 text-2xl font-semibold">{video ? "Episódios" : "Faixas"}</h2>
      {chapters.length > 0 && video && grid ? (
        <EpisodeGrid chapters={chapters} unlocked={unlocked} isFree={isFree} showFree={!subscribed && access === "sample"}
          href={(c, i) => (unlocked(i) ? `/assistir/${c.id}` : loggedIn ? "/assinar" : signupHref)}
          thumbHost={thumbHost} progress={progress} />
      ) : chapters.length === 0 ? (
        <p className="text-muted">{video ? "Nenhum episódio enviado ainda." : "Nenhuma faixa enviada ainda."}</p>
      ) : (
        <ol className="card divide-y divide-line overflow-hidden">
          {chapters.map((c, i) => {
            const open = unlocked(i);
            const ai = audioIndex(c.id);
            const active = open && !c.video && ai >= 0 && ai === activeIndex;
            const content = (
              <>
                <span className={`w-6 text-right text-sm tabular-nums ${active ? "text-accent" : "text-muted"}`}>
                  {active && p.playing ? "▶" : i + 1}
                </span>
                <span className={`flex-1 ${active ? "font-semibold text-accent" : open ? "" : "text-ink/60"}`}>
                  {c.title}
                  {!subscribed && isFree(i) && access === "sample" && (
                    <span className="ml-2 rounded-full bg-accent/15 px-2 py-0.5 align-middle text-[11px] font-semibold text-accent">Grátis</span>
                  )}
                </span>
                <span className="flex items-center gap-2 text-sm tabular-nums text-muted">
                  {!open && <Lock />}
                  {c.video && <span className="rounded-full bg-accent/15 px-2 py-0.5 text-[11px] font-semibold text-accent">Vídeo</span>}
                  {fmt(c.duration)}
                </span>
              </>
            );
            const cls = "flex w-full items-center gap-4 px-4 py-3 text-left hover:bg-surface-2";
            return (
              <li key={c.id}>
                {open && c.video ? (
                  <Link href={`/assistir/${c.id}`} className={cls}>{content}</Link>
                ) : open ? (
                  <button className={cls} onClick={() => (active ? p.toggle() : play(ai, ai === resumeIndex ? progress!.position : 0))}>
                    {content}
                  </button>
                ) : (
                  <Link href={loggedIn ? "/assinar" : signupHref} className={cls}>{content}</Link>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

// Episodios em grade: miniatura, duracao, progresso e cadeado
function EpisodeGrid({ chapters, unlocked, isFree, showFree, href, thumbHost, progress }: {
  chapters: (PlayerChapter & { video?: boolean; videoId?: string | null })[];
  unlocked: (i: number) => boolean;
  isFree: (i: number) => boolean;
  showFree: boolean;
  href: (c: PlayerChapter, i: number) => string;
  thumbHost: string | null;
  progress: { chapterId: string; position: number } | null;
}) {
  const current = progress ? chapters.findIndex((c) => c.id === progress.chapterId) : -1;
  return (
    <ol className="grid grid-cols-1 gap-x-5 gap-y-4 sm:grid-cols-2 sm:gap-y-7 lg:grid-cols-4">
      {chapters.map((c, i) => {
        const open = unlocked(i);
        const watched = current > i;
        const here = current === i && progress!.position > 5;
        const pct = here && c.duration ? Math.min(100, Math.round((progress!.position / c.duration) * 100)) : watched ? 100 : 0;
        return (
          <li key={c.id}>
            {/* Celular: miniatura a esquerda e texto ao lado; computador: grade */}
            <Link href={href(c, i)} className="group flex items-center gap-3 sm:block">
              <div className="glow relative aspect-video w-40 shrink-0 overflow-hidden rounded-xl ring-1 ring-white/5 sm:w-auto">
                {thumbHost && c.videoId && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={`https://${thumbHost}/${c.videoId}/thumbnail.jpg`} alt="" loading="lazy"
                    className={`absolute inset-0 h-full w-full object-cover transition duration-300 group-hover:scale-[1.03] ${open ? "" : "opacity-50"}`} />
                )}
                <span className="absolute inset-0 grid place-items-center opacity-0 transition group-hover:opacity-100" aria-hidden>
                  <span className="grid h-11 w-11 place-items-center rounded-full text-accent-ink shadow-lg" style={{ background: "linear-gradient(135deg, var(--accent), var(--flame))" }}>
                    {open ? <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z" /></svg> : <Lock />}
                  </span>
                </span>
                {!open && <span className="absolute left-2 top-2 rounded-full bg-black/60 p-1.5 text-ink"><Lock /></span>}
                {showFree && isFree(i) && <span className="absolute left-2 top-2 rounded-full bg-accent px-2 py-0.5 text-[10px] font-bold uppercase text-accent-ink">Grátis</span>}
                {c.duration > 0 && <span className="absolute bottom-2 right-2 rounded-md bg-black/70 px-1.5 py-0.5 text-[11px] font-semibold tabular-nums">{fmt(c.duration)}</span>}
                {pct > 0 && <span className="absolute inset-x-0 bottom-0 h-1 bg-white/15"><span className="block h-full bg-accent" style={{ width: `${pct}%` }} /></span>}
              </div>
              <div className="min-w-0">
              <p className="line-clamp-2 text-sm font-semibold leading-snug sm:mt-2">{i + 1}. {c.title}</p>
              <p className="text-xs text-muted">{watched ? "Assistido" : here ? `Parou em ${fmt(progress!.position)}` : open ? "" : "Para assinantes"}</p>
              </div>
            </Link>
          </li>
        );
      })}
    </ol>
  );
}
