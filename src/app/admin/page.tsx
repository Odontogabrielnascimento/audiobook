import Link from "next/link";
import { Cover } from "@/components/BookCard";
import { requireAdmin } from "@/lib/auth";
import { listBooks, type Book } from "@/lib/catalog";
import { formatDuration } from "@/lib/config";
import { storageUsage } from "@/lib/storage";
import { query } from "@/lib/db";

export const metadata = { title: "Admin" };
// Sempre calcula na hora (contagem e soma das horas nunca vem de copia guardada)
export const dynamic = "force-dynamic";

export default async function Admin() {
  await requireAdmin();
  const [books, usage, zero] = await Promise.all([
    listBooks({ includeUnpublished: true }),
    storageUsage(),
    query<{ book_id: string }>("select distinct book_id from chapters where duration_seconds = 0 and video_id is null"),
  ]);
  const zeroIds = new Set(zero.map((z) => z.book_id));
  const noDuration = books.filter((b) => zeroIds.has(b.id));
  // Audiolivros e videos contados separados (antes os videos entravam como "livros" e "audio")
  const audios = books.filter((b) => b.kind !== "video");
  const videos = books.filter((b) => b.kind === "video");
  const published = audios.filter((b) => b.published).length;
  const drafts = audios.length - published;
  const totalSeconds = audios.reduce((t, b) => t + b.total_seconds, 0);
  const publishedSeconds = audios.filter((b) => b.published).reduce((t, b) => t + b.total_seconds, 0);
  const videoPublished = videos.filter((b) => b.published).length;
  const videoSeconds = videos.reduce((t, b) => t + b.total_seconds, 0);
  const videoEpisodes = videos.reduce((t, b) => t + b.chapter_count, 0);

  return (
    <div className="container-page py-8">
      <h1 className="mb-1 text-3xl font-semibold">Painel</h1>
      <p className="mb-4 text-sm text-muted">
        {audios.length} {audios.length === 1 ? "audiolivro" : "audiolivros"} · {published} {published === 1 ? "publicado" : "publicados"} · {drafts} {drafts === 1 ? "rascunho" : "rascunhos"}
        {" · "}<b className="text-ink">{formatDuration(totalSeconds)}</b> de áudio no total
        {drafts > 0 && publishedSeconds !== totalSeconds && <> ({formatDuration(publishedSeconds)} publicadas)</>}
        <span className="text-xs"> · calculado às {new Date().toLocaleTimeString("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" })}</span>
        {videos.length > 0 && (
          <span className="block">
            {videos.length} {videos.length === 1 ? "série de vídeo" : "séries de vídeo"} · {videoEpisodes} {videoEpisodes === 1 ? "episódio" : "episódios"} · {videoPublished} {videoPublished === 1 ? "publicada" : "publicadas"}
            {" · "}<b className="text-ink">{formatDuration(videoSeconds)}</b> de vídeo
          </span>
        )}
        {videos.length > 0 && (
          <span className="block">Áudio + vídeo: <b className="text-ink">{formatDuration(totalSeconds + videoSeconds)}</b> no total</span>
        )}
      </p>
      {noDuration.length > 0 && (
        <p className="mb-4 rounded-xl border border-warn/60 px-3 py-2 text-sm text-warn">
          {noDuration.length === 1 ? "1 livro tem" : `${noDuration.length} livros têm`} faixas sem duração, que ficam fora da soma:{" "}
          {noDuration.map((b, i) => <span key={b.id}>{i ? ", " : ""}<Link href={`/admin/livros/${b.id}`} className="underline">{b.title}</Link></span>)}.
          Abra o livro e a duração é medida e corrigida sozinha.
        </p>
      )}
      {/* Audiolivros e videos lado a lado (no celular, um embaixo do outro) */}
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <BookList title="Audiolivros" books={books.filter((b) => b.kind !== "video")} unit={["faixa", "faixas"]}
          empty="Nenhum audiolivro. Comece por “Novo livro”." />
        <BookList title="Vídeos" books={books.filter((b) => b.kind === "video")} unit={["episódio", "episódios"]}
          empty="Nenhum vídeo. Comece por “Novo vídeo”." />
      </div>

      <div className="mt-8"><StorageCard usage={usage} /></div>
    </div>
  );
}

// Limite de armazenamento a comparar (Supabase Pro: 100 GB incluídos). Ajuste com STORAGE_LIMIT_GB.
const LIMIT_GB = Number(process.env.STORAGE_LIMIT_GB || "100");

function fmtSize(bytes: number) {
  const gb = bytes / 1024 ** 3;
  if (gb >= 1) return `${gb.toFixed(2).replace(".", ",")} GB`;
  return `${Math.round(bytes / 1024 ** 2)} MB`;
}

function StorageCard({ usage }: { usage: { bytes: number; files: number; audioBytes: number } | null }) {
  if (!usage) {
    return <p className="card mb-8 p-4 text-sm text-muted">Não foi possível medir o armazenamento agora.</p>;
  }
  const limit = LIMIT_GB * 1024 ** 3;
  const pct = Math.min(100, Math.round((usage.bytes / limit) * 100));
  const color = pct >= 90 ? "bg-danger" : pct >= 70 ? "bg-warn" : "bg-accent";
  return (
    <div className="card mb-8 p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-xs text-muted">Armazenamento usado</p>
        <p className="text-sm tabular-nums">
          <span className="text-lg font-semibold">{fmtSize(usage.bytes)}</span>
          <span className="text-muted"> de {LIMIT_GB.toString().replace(".", ",")} GB ({pct}%)</span>
        </p>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10">
        <div className={`h-full rounded-full ${color}`} style={{ width: `${pct}%` }} />
      </div>
      <p className="mt-2 text-xs text-muted">
        {usage.files} arquivos · áudios: {fmtSize(usage.audioBytes)}
        {pct >= 90 ? " · Perto do limite: novos envios podem falhar." : pct >= 70 ? " · Atenção: mais de 70% usado." : ""}
      </p>
    </div>
  );
}

function BookList({ title, books, unit, empty }: { title: string; books: Book[]; unit: [string, string]; empty: string }) {
  return (
    <section className="mt-2 min-w-0">
      <h2 className="mb-2 text-lg font-semibold">{title} <span className="text-sm font-normal text-muted">{books.length}</span></h2>
      {books.length === 0 ? <p className="card p-4 text-sm text-muted">{empty}</p> : (
      <ul className="card divide-y divide-line">
        {books.map((b) => (
          <li key={b.id}>
            <Link href={`/admin/livros/${b.id}`} className="flex items-center gap-4 p-3 hover:bg-paper">
              <div className="w-12 shrink-0"><Cover book={b} className="!rounded-lg !text-[8px] !p-1" /></div>
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{b.title}</p>
                <p className="truncate text-sm text-muted">{b.author} · {b.chapter_count} {b.chapter_count === 1 ? unit[0] : unit[1]} · {formatDuration(b.total_seconds)}</p>
              </div>
              <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${b.published ? "bg-accent-soft text-accent" : "border border-line text-muted"}`}>
                {b.published ? "Publicado" : "Rascunho"}
              </span>
            </Link>
          </li>
        ))}
      </ul>
      )}
    </section>
  );
}
