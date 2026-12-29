import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser, hasAccess } from "@/lib/auth";
import { isChapterFree, type BookAccess } from "@/lib/catalog";
import { query, queryOne } from "@/lib/db";
import { bunnyCdnHost, embedUrl, getBunnyVideo, thumbUrl } from "@/lib/video";
import { VideoPlayer } from "./VideoPlayer";

export const metadata = { title: "Assistir" };
export const dynamic = "force-dynamic";

export default async function Assistir({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const ch = await queryOne<{ title: string; video_id: string | null; duration_seconds: number; book_id: string; slug: string; book_title: string; published: boolean; access: BookAccess; idx: number }>(
    `select c.title, c.video_id, c.duration_seconds, c.book_id, b.slug, b.title as book_title, b.published, b.access,
            (select count(*) from chapters c2 where c2.book_id = c.book_id
               and (c2.position, c2.created_at) < (c.position, c.created_at))::int as idx
       from chapters c join books b on b.id = c.book_id where c.id = $1`,
    [id],
  );
  const user = await getCurrentUser();
  if (!ch?.video_id || (!ch.published && user?.role !== "admin")) notFound();
  if (!user) redirect(`/cadastro?next=/livro/${ch.slug}`);
  if (!isChapterFree(ch.access, ch.idx) && !(await hasAccess(user))) redirect("/assinar");

  const [src, siblings, prog, meta, cdn] = await Promise.all([
    embedUrl(ch.video_id),
    query<{ id: string; title: string; video_id: string | null }>(
      "select id, title, video_id from chapters where book_id = $1 order by position, created_at", [ch.book_id],
    ),
    queryOne<{ chapter_id: string; position_seconds: number }>(
      "select chapter_id, position_seconds from progress where user_id = $1 and book_id = $2", [user.id, ch.book_id],
    ),
    // Formato do video (em pe ou deitado); se a Bunny nao responder, segue como deitado
    getBunnyVideo(ch.video_id).catch(() => null),
    bunnyCdnHost(),
  ]);
  const vertical = !!meta?.width && !!meta?.height && meta.height > meta.width;
  const backdrop = vertical && cdn ? thumbUrl(cdn, ch.video_id) : null;
  // Retoma de onde parou neste episodio (perto do fim, recomeca)
  const saved = prog?.chapter_id === id ? prog.position_seconds : 0;
  const startAt = ch.duration_seconds && saved > ch.duration_seconds - 15 ? 0 : saved;
  const i = siblings.findIndex((s) => s.id === id);
  const next = siblings.slice(i + 1).find((s) => s.video_id);

  return (
    <div className="container-page max-w-5xl py-6">
      <Link href={`/livro/${ch.slug}`} className="text-sm text-muted hover:text-ink">← {ch.book_title}</Link>
      <h1 className="mt-1 mb-4 text-2xl font-semibold">{ch.title}</h1>
      {src ? (
        <VideoPlayer src={src} title={ch.title} bookId={ch.book_id} chapterId={id} startAt={startAt} nextChapterId={next?.id ?? null} vertical={vertical} backdrop={backdrop} />
      ) : (
        <p className="card p-4 text-muted">O vídeo ainda não está disponível.</p>
      )}
      {next && (
        <Link href={`/assistir/${next.id}`} className="btn-ghost mt-4 inline-flex">Próximo: {next.title} →</Link>
      )}
    </div>
  );
}
