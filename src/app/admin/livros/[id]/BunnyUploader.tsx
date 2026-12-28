"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { refreshVideoDurations } from "../../actions";
import { JobList, sortFiles, uploadToBunny, type Job } from "./bunnyUpload";

// Envio direto para a Bunny (TUS), como no exemplo oficial BunnyWay/examples/stream/upload-tus-nextjs
export function BunnyUploader({ bookId, configured, waiting }: { bookId: string; configured: boolean; waiting: string[] }) {
  const router = useRouter();
  const [jobs, setJobs] = useState<Job[]>([]);
  const [busy, setBusy] = useState(false);
  const current = useRef<(() => void) | null>(null);

  useEffect(() => () => current.current?.(), []);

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
    const files = sortFiles([...list]);
    setBusy(true);
    setJobs(files.map((f) => ({ name: f.name, pct: 0 })));
    await uploadToBunny(bookId, files,
      (i, p) => { setJobs((js) => js.map((j, k) => (k === i ? { ...j, ...p } : j))); if (p.done) router.refresh(); },
      (abort) => { current.current = abort; });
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
      <JobList jobs={jobs} />
    </div>
  );
}
