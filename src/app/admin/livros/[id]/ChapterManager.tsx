"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { fmt } from "@/components/player/PlayerBar";
import { addChapter, addVideoChapter, deleteChapter, fixChapterDuration, moveChapter, moveChapterToBook, renameChapter } from "../../actions";
import { BunnyUploader } from "./BunnyUploader";
import { MAX_UPLOAD_MB, audioDuration, probeDuration, sizeMB, tooBigMessage, uploadFile } from "../../upload";

type Ch = { id: string; title: string; duration: number; video?: string | null };
type Job = { name: string; pct: number; error?: string };

// Ordena "Capitulo 2" antes de "Capitulo 10"
const natural = new Intl.Collator("pt-BR", { numeric: true, sensitivity: "base" });

function titleFromFile(name: string) {
  return name.replace(/\.[^.]+$/, "").replace(/[_]+/g, " ").trim();
}

export function ChapterManager({ bookId, chapters, bunnyUpload = false, kind = "audio", cdn = null, targets = [] }: { bookId: string; chapters: Ch[]; bunnyUpload?: boolean; kind?: "audio" | "video"; cdn?: string | null; targets?: { id: string; title: string }[] }) {
  const router = useRouter();
  const [jobs, setJobs] = useState<Job[]>([]);
  const [busy, setBusy] = useState(false);
  const [pending, startTransition] = useTransition();
  const [fixing, setFixing] = useState(false);
  const missing = chapters.filter((c) => !c.duration && !c.video).map((c) => c.id).join(",");

  // Faixas sem duracao (o navegador nao conseguiu ler no envio): mede agora pelo audio salvo
  useEffect(() => {
    if (!missing || busy) return;
    let cancel = false;
    (async () => {
      setFixing(true);
      let fixed = 0;
      for (const id of missing.split(",")) {
        if (cancel) return;
        const d = await probeDuration(`/api/audio/${id}`);
        if (d > 0) { await fixChapterDuration(id, d); fixed++; }
      }
      if (!cancel) { setFixing(false); if (fixed) router.refresh(); }
    })();
    return () => { cancel = true; };
  }, [missing, busy, router]);

  async function onFiles(list: FileList | null) {
    if (!list?.length) return;
    const all = [...list].sort((a, b) => natural.compare(a.name, b.name));
    // Arquivos acima do limite nem comecam a ser enviados
    const tooBig = all.filter((f) => sizeMB(f) > MAX_UPLOAD_MB);
    const files = all.filter((f) => sizeMB(f) <= MAX_UPLOAD_MB);
    if (files.length === 0) {
      setJobs(tooBig.map((f) => ({ name: f.name, pct: 0, error: tooBigMessage(f) })));
      return;
    }
    setBusy(true);
    setJobs([
      ...files.map((f) => ({ name: f.name, pct: 0 })),
      ...tooBig.map((f) => ({ name: f.name, pct: 0, error: tooBigMessage(f) })),
    ]);
    // Envia em sequencia para manter a ordem das faixas
    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      const update = (patch: Partial<Job>) => setJobs((js) => js.map((j, k) => (k === i ? { ...j, ...patch } : j)));
      try {
        const duration = await audioDuration(f);
        const key = await uploadFile("audio", f, (pct) => update({ pct }));
        await addChapter(bookId, { title: titleFromFile(f.name), key, duration });
        update({ pct: 100 });
      } catch (e) {
        update({ error: e instanceof Error ? e.message : "Erro" });
      }
    }
    setBusy(false);
    setJobs((js) => js.filter((j) => j.error));
    router.refresh();
  }

  const act = (fn: () => Promise<unknown>) => startTransition(async () => { await fn(); router.refresh(); });

  return (
    <div className="space-y-4">
      {chapters.length > 0 && (
        <ol className={`divide-y divide-line rounded-xl border border-line ${pending ? "opacity-60" : ""}`}>
          {chapters.map((c, i) => (
            <li key={c.id} className="flex items-center gap-2 p-2">
              <span className="w-6 text-right text-sm text-muted tabular-nums">{i + 1}</span>
              {c.video && cdn && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={`https://${cdn}/${c.video}/thumbnail.jpg`} alt="" loading="lazy"
                  className="aspect-video w-20 shrink-0 rounded-md bg-paper object-cover"
                  onError={(e) => { e.currentTarget.style.visibility = "hidden"; }} />
              )}
              {c.video && !cdn && <span className="rounded-full bg-accent/15 px-2 py-0.5 text-[11px] font-semibold text-accent" title={`Video ID na Bunny: ${c.video}`}>Vídeo · {c.video.slice(0, 8)}…</span>}
              <input
                className="min-w-0 flex-1 rounded-lg border border-transparent bg-transparent px-2 py-1 hover:border-line focus:border-accent focus:outline-none"
                defaultValue={c.title}
                aria-label={`Título da faixa ${i + 1}`}
                onBlur={(e) => e.target.value !== c.title && act(() => renameChapter(c.id, e.target.value))}
              />
              <span className={`hidden text-sm tabular-nums sm:inline ${c.duration ? "text-muted" : "text-warn"}`}>{c.duration ? fmt(c.duration) : c.video ? "convertendo…" : fixing ? "medindo…" : "sem duração"}</span>
              <button className="rounded p-1.5 hover:bg-paper disabled:opacity-30" disabled={i === 0} onClick={() => act(() => moveChapter(c.id, -1))} aria-label="Subir">↑</button>
              <button className="rounded p-1.5 hover:bg-paper disabled:opacity-30" disabled={i === chapters.length - 1} onClick={() => act(() => moveChapter(c.id, 1))} aria-label="Descer">↓</button>
              {c.video && targets.length > 0 && (
                <select aria-label="Mover para outra série" title="Mover para outra série ou temporada" value=""
                  className="w-8 cursor-pointer appearance-none rounded bg-transparent p-1.5 text-center hover:bg-paper"
                  onChange={(e) => {
                    const t = targets.find((x) => x.id === e.target.value);
                    if (t && confirm(`Mover "${c.title}" para "${t.title}"?`)) act(async () => {
                      const r = await moveChapterToBook(c.id, t.id);
                      if (r?.error) alert(r.error);
                    });
                  }}>
                  <option value="" disabled>⇄</option>
                  {targets.map((t) => <option key={t.id} value={t.id}>Mover para: {t.title}</option>)}
                </select>
              )}
              <button
                className="rounded p-1.5 text-danger hover:bg-paper"
                onClick={() => confirm(`Excluir "${c.title}"?`) && act(() => deleteChapter(c.id))}
                aria-label="Excluir"
              >✕</button>
            </li>
          ))}
        </ol>
      )}

      {jobs.length > 0 && (
        <ul className="space-y-1 text-sm">
          {jobs.map((j) => (
            <li key={j.name} className={j.error ? "text-danger" : "text-muted"}>
              {j.name}: {j.error ?? `${j.pct}%`}
            </li>
          ))}
        </ul>
      )}

      {kind === "audio" ? (
        <>
      <label className={`btn-ghost cursor-pointer ${busy ? "pointer-events-none opacity-50" : ""}`}>
        {busy ? "Enviando..." : "Adicionar arquivos de áudio"}
        <input type="file" accept="audio/*,.m4b" multiple className="sr-only" disabled={busy} onChange={(e) => { onFiles(e.target.files); e.target.value = ""; }} />
      </label>
      <p className="text-xs text-muted">
        MP3 ou M4A, até {MAX_UPLOAD_MB} MB por arquivo. Recomendado: MP3 mono de 64 kbps (cerca de 28 MB por hora).
        Selecione vários de uma vez: entram em ordem pelo nome do arquivo e o título vem do nome (dá para editar depois).
      </p>
        </>
      ) : (
      <div className="space-y-3">
        <BunnyUploader bookId={bookId} configured={bunnyUpload} waiting={chapters.filter((c) => c.video && !c.duration).map((c) => c.id)} />
        <VideoForm bookId={bookId} onDone={() => router.refresh()} />
      </div>
      )}
    </div>
  );
}

function VideoForm({ bookId, onDone }: { bookId: string; onDone: () => void }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  if (!open) return <button className="btn-ghost" onClick={() => setOpen(true)}>Adicionar vídeo que já está na Bunny</button>;
  return (
    <form
      className="space-y-3 rounded-xl border border-line p-4"
      onSubmit={(e) => {
        e.preventDefault(); // nao limpa os campos se der erro
        const fd = new FormData(e.currentTarget);
        start(async () => {
        const r = await addVideoChapter(bookId, { title: String(fd.get("title") || ""), video: String(fd.get("video") || ""), duration: String(fd.get("duration") || "") });
        if (r.error) setError(r.error); else { setError(null); setOpen(false); onDone(); }
        });
      }}
    >
      <p className="text-sm font-semibold">Novo vídeo (Bunny Stream)</p>
      <div>
        <label htmlFor="v-title" className="mb-1 block text-sm">Título</label>
        <input id="v-title" name="title" className="input" placeholder="Ex.: Episódio 1 · O Começo" required />
      </div>
      <div>
        <label htmlFor="v-id" className="mb-1 block text-sm">Link ou Video ID na Bunny</label>
        <input id="v-id" name="video" className="input" placeholder="Cole o link do vídeo ou o Video ID" required />
      </div>
      <div>
        <label htmlFor="v-dur" className="mb-1 block text-sm">Duração</label>
        <input id="v-dur" name="duration" className="input" placeholder="26:38" inputMode="numeric" required />
      </div>
      {error && <p className="text-sm text-danger">{error}</p>}
      <div className="flex gap-2">
        <button className="btn-primary" disabled={pending}>{pending ? "Salvando…" : "Adicionar vídeo"}</button>
        <button type="button" className="btn-ghost" onClick={() => setOpen(false)}>Cancelar</button>
      </div>
    </form>
  );
}
