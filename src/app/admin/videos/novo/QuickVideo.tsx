"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createVideoQuick } from "../../actions";
import { JobList, seriesTitle, sortFiles, uploadToBunny, type Job } from "../../livros/[id]/bunnyUpload";

// Novo video em uma tela: escolhe os arquivos, confere o titulo sugerido e envia
export function QuickVideo() {
  const router = useRouter();
  const [files, setFiles] = useState<File[]>([]);
  const [title, setTitle] = useState("");
  const [jobs, setJobs] = useState<Job[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const abort = useRef<(() => void) | null>(null);

  useEffect(() => () => abort.current?.(), []);
  useEffect(() => {
    if (!busy) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [busy]);

  function pick(list: FileList | null) {
    const f = sortFiles([...(list ?? [])]);
    setFiles(f);
    setTitle(seriesTitle(f));
    setError("");
  }

  async function go(e: React.FormEvent) {
    e.preventDefault();
    if (!files.length) return setError("Escolha ao menos um vídeo.");
    setBusy(true); setError("");
    const r = await createVideoQuick(title);
    if ("error" in r) { setError(r.error ?? "Erro"); setBusy(false); return; }
    setJobs(files.map((f) => ({ name: f.name, pct: 0 })));
    const ok = await uploadToBunny(r.id, files,
      (i, p) => setJobs((js) => js.map((j, k) => (k === i ? { ...j, ...p } : j))),
      (a) => { abort.current = a; });
    abort.current = null;
    setBusy(false);
    if (ok === files.length) router.push(`/admin/livros/${r.id}`);
    else setError(`Foram enviados ${ok} de ${files.length}. Abra a série no Painel para tentar os que faltaram.`);
  }

  return (
    <form onSubmit={go} className="space-y-4">
      <label className={`btn-ghost cursor-pointer ${busy ? "pointer-events-none opacity-50" : ""}`}>
        {files.length ? `${files.length} ${files.length === 1 ? "vídeo escolhido" : "vídeos escolhidos"} · trocar` : "Escolher vídeos"}
        <input type="file" accept="video/*" multiple className="sr-only" disabled={busy}
          onChange={(e) => { pick(e.target.files); e.target.value = ""; }} />
      </label>
      {files.length > 0 && (
        <>
          <div>
            <label className="label" htmlFor="qtitle">Título da série</label>
            <input id="qtitle" className="input" value={title} onChange={(e) => setTitle(e.target.value)} required disabled={busy} />
            <p className="mt-1 text-xs text-muted">Sugerido pelo nome dos arquivos. Cada arquivo vira um episódio, nessa ordem.</p>
          </div>
          {!jobs.length && <ol className="list-decimal pl-5 text-sm text-muted">{files.map((f) => <li key={f.name}>{f.name}</li>)}</ol>}
          <button className="btn-primary" disabled={busy}>{busy ? "Enviando para a Bunny…" : "Criar e enviar"}</button>
        </>
      )}
      <JobList jobs={jobs} />
      {busy && <p className="text-xs text-muted">Não feche esta aba até terminar.</p>}
      {error && <p className="text-sm text-danger">{error}</p>}
      <p className="text-xs text-muted">Autor ou produtora, sinopse, capa e categorias você completa depois, antes de publicar. A série fica como rascunho.</p>
    </form>
  );
}
