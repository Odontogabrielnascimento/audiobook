"use client";

import { useState } from "react";
import { finishBunnyUpload, startBunnyUpload } from "../../actions";

export type Job = { name: string; pct: number; done?: boolean; error?: string };

const natural = new Intl.Collator("pt-BR", { numeric: true, sensitivity: "base" });
export const sortFiles = (files: File[]) => [...files].sort((a, b) => natural.compare(a.name, b.name));
export const titleFromFile = (n: string) => n.replace(/\.[^.]+$/, "").replace(/[_]+/g, " ").trim();
// Guarda em qual video da Bunny um arquivo estava entrando, para retomar se a pagina recarregar
const videoKey = (f: File) => `bunny-video:${f.name}:${f.size}:${f.lastModified}`;

// Sugere o nome da serie pelo comeco comum dos arquivos: "Superbook T1E1", "Superbook T1E2" -> "Superbook"
export function seriesTitle(files: File[]) {
  const names = files.map((f) => titleFromFile(f.name));
  if (!names.length) return "";
  let p = names[0];
  for (const n of names.slice(1)) { let i = 0; while (i < p.length && i < n.length && p[i].toLowerCase() === n[i].toLowerCase()) i++; p = p.slice(0, i); }
  if (names.length === 1) p = names[0];
  // nao corta palavra no meio: "Superbook T1E" -> "Superbook"
  else if (p.length < names[0].length && /\w/.test(names[0][p.length] ?? "")) p = p.replace(/\S*$/, "");
  for (let k = 0; k < 3; k++) p = p
    .replace(/\b(t|s|temp(orada)?|season|ep(is[oó]dio)?|e|cap(í|i)tulo|parte|vol(ume)?)\s*\.?\s*\d*\s*$/i, "")
    .replace(/(\s*[-–—_.:·|#(]\s*|\s+\d+)+$/, "")
    .trim();
  return p.length >= 2 ? p : names[0];
}

// Envio direto para a Bunny (TUS), como no exemplo oficial BunnyWay/examples/stream/upload-tus-nextjs
export async function uploadToBunny(
  bookId: string, files: File[], update: (i: number, p: Partial<Job>) => void,
  register?: (abort: () => void) => void,
) {
  const tus = await import("tus-js-client");
  let ok = 0;
  for (let i = 0; i < files.length; i++) {
    const f = files[i];
    const title = titleFromFile(f.name);
    const key = videoKey(f);
    const saved = localStorage.getItem(key);
    const cred = await startBunnyUpload(title, saved);
    if (!cred.ok) { update(i, { error: cred.error }); continue; }
    localStorage.setItem(key, cred.videoId);
    const sent = await new Promise<boolean>((resolve) => {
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
        onProgress: (s, t) => update(i, { pct: Math.floor((s / t) * 100) }),
        onSuccess: () => { localStorage.removeItem(key); resolve(true); },
        onError: (e) => { update(i, { error: `Falha no envio: ${e.message}` }); resolve(false); },
      });
      register?.(() => up.abort());
      up.findPreviousUploads().then(([prev]) => {
        if (prev && cred.videoId === saved) up.resumeFromPreviousUpload(prev);
        up.start();
      });
    });
    if (sent) {
      await finishBunnyUpload(bookId, title, cred.videoId);
      update(i, { pct: 100, done: true });
      ok++;
    }
  }
  return ok;
}

export function JobList({ jobs }: { jobs: Job[] }) {
  if (!jobs.length) return null;
  return (
    <ul className="space-y-1 text-sm">
      {jobs.map((j) => (
        <li key={j.name} className={j.error ? "text-danger" : j.done ? "text-accent" : "text-muted"}>
          {j.name}: {j.error ?? (j.done ? "enviado ✓" : `${j.pct}%`)}
        </li>
      ))}
    </ul>
  );
}

// Area que aceita clicar (abre a janela) ou arrastar os arquivos de video para dentro
export function VideoDrop({ onFiles, disabled, label }: { onFiles: (f: File[]) => void; disabled?: boolean; label: string }) {
  const [over, setOver] = useState(false);
  const take = (list: FileList | null | undefined) => {
    const f = [...(list ?? [])].filter((x) => x.type.startsWith("video/") || /\.(mp4|mov|m4v|mkv|webm|avi)$/i.test(x.name));
    if (f.length) onFiles(f);
  };
  return (
    <label
      onDragOver={(e) => { e.preventDefault(); if (!disabled) setOver(true); }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); if (!disabled) take(e.dataTransfer.files); }}
      className={`flex cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed px-4 py-8 text-center transition
        ${over ? "border-accent bg-accent-soft" : "border-line hover:border-accent"} ${disabled ? "pointer-events-none opacity-50" : ""}`}>
      <span className="font-semibold">{label}</span>
      <span className="text-xs text-muted">Arraste os vídeos para cá ou clique para escolher</span>
      <input type="file" accept="video/*" multiple className="sr-only" disabled={disabled}
        onChange={(e) => { take(e.target.files); e.target.value = ""; }} />
    </label>
  );
}
