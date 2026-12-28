"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type * as Tus from "tus-js-client";
import { finishBunnyUpload, refreshVideoDurations, startBunnyUpload } from "../../actions";

type Job = { name: string; pct: number; done?: boolean; error?: string };

const natural = new Intl.Collator("pt-BR", { numeric: true, sensitivity: "base" });
const titleFromFile = (n: string) => n.replace(/\.[^.]+$/, "").replace(/[_]+/g, " ").trim();
// Guarda em qual video da Bunny um arquivo estava entrando, para retomar se a pagina recarregar
const videoKey = (f: File) => `bunny-video:${f.name}:${f.size}:${f.lastModified}`;

// Envio direto para a Bunny (TUS), como no exemplo oficial BunnyWay/examples/stream/upload-tus-nextjs
export function BunnyUploader({ bookId, configured, waiting }: { bookId: string; configured: boolean; waiting: string[] }) {
  const router = useRouter();
  const [jobs, setJobs] = useState<Job[]>([]);
  const [busy, setBusy] = useState(false);
  const current = useRef<Tus.Upload | null>(null);

  useEffect(() => () => void current.current?.abort(), []);

  // Episodios ainda sem duracao: pergunta a Bunny a cada 20 s ate terminar de converter
  const waitingKey = waiting.join(",");
  useEffect(() => {
    if (!waitingKey || !configured) return;
    let stop = false;
    const tick = async () => {
      const r = await refreshVideoDurations(bookId).catch(() => null);
      if (stop) return;
      if (r?.changed) router.refresh();
    };
    tick();
    const id = setInterval(tick, 20_000);
    return () => { stop = true; clearInterval(id); };
  }, [waitingKey, configured, bookId, router]);

  // Avisa antes de fechar a aba no meio de um envio
  useEffect(() => {
    if (!busy) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [busy]);

  async function send(list: FileList | null) {
    if (!list?.length) return;
    const files = [...list].sort((a, b) => natural.compare(a.name, b.name));
    setBusy(true);
    setJobs(files.map((f) => ({ name: f.name, pct: 0 })));
    const tus = await import("tus-js-client");
    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      const update = (p: Partial<Job>) => setJobs((js) => js.map((j, k) => (k === i ? { ...j, ...p } : j)));
      const title = titleFromFile(f.name);
      const key = videoKey(f);
      const saved = localStorage.getItem(key);
      const cred = await startBunnyUpload(title, saved);
      if (!cred.ok) { update({ error: cred.error }); continue; }
      localStorage.setItem(key, cred.videoId);
      const ok = await new Promise<boolean>((resolve) => {
        const up = new tus.Upload(f, {
          endpoint: "https://video.bunnycdn.com/tusupload",
          retryDelays: [0, 3000, 5000, 10000, 20000, 60000],
          removeFingerprintOnSuccess: true,
          headers: {
            AuthorizationSignature: cred.signature,
            AuthorizationExpire: String(cred.expirationTime),
            VideoId: cred.videoId,
            LibraryId: cred.libraryId,
          },
          metadata: { filetype: f.type || "video/mp4", title },
          onProgress: (sent, total) => update({ pct: Math.floor((sent / total) * 100) }),
          onSuccess: () => { localStorage.removeItem(key); resolve(true); },
          onError: (e) => { update({ error: `Falha no envio: ${e.message}` }); resolve(false); },
        });
        current.current = up;
        up.findPreviousUploads().then(([prev]) => {
          if (prev && cred.videoId === saved) up.resumeFromPreviousUpload(prev);
          up.start();
        });
      });
      if (ok) {
        await finishBunnyUpload(bookId, title, cred.videoId);
        update({ pct: 100, done: true });
        router.refresh();
      }
    }
    current.current = null;
    setBusy(false);
  }

  if (!configured) {
    return (
      <p className="text-xs text-muted">
        Para enviar vídeos por aqui, sem abrir a Bunny, cole a API key da biblioteca em Admin › Aparência › Vídeo.
      </p>
    );
  }

  return (
    <div className="space-y-2">
      <label className={`btn-primary cursor-pointer ${busy ? "pointer-events-none opacity-50" : ""}`}>
        {busy ? "Enviando para a Bunny…" : "Enviar vídeos"}
        <input type="file" accept="video/*" multiple className="sr-only" disabled={busy}
          onChange={(e) => { send(e.target.files); e.target.value = ""; }} />
      </label>
      <p className="text-xs text-muted">
        Vão direto para a Bunny e viram episódios, em ordem pelo nome do arquivo. A duração aparece sozinha quando a Bunny
        terminar de converter (alguns minutos). Não feche esta aba durante o envio.
      </p>
      {jobs.length > 0 && (
        <ul className="space-y-1 text-sm">
          {jobs.map((j) => (
            <li key={j.name} className={j.error ? "text-danger" : j.done ? "text-accent" : "text-muted"}>
              {j.name}: {j.error ?? (j.done ? "enviado ✓" : `${j.pct}%`)}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
