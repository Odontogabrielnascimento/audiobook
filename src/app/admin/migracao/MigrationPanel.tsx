"use client";

import { useCallback, useEffect, useState } from "react";

type Status = {
  configured: boolean;
  hasSource?: boolean;
  hasTarget?: boolean;
  error?: string;
  source?: { files: number; bytes: number };
  target?: { files: number; bytes: number };
  pending?: string[];
};

const mb = (b = 0) => `${(b / 1024 / 1024).toFixed(0)} MB`;

export function MigrationPanel() {
  const [st, setSt] = useState<Status | null>(null);
  const [running, setRunning] = useState(false);
  const [log, setLog] = useState<string[]>([]);
  const [done, setDone] = useState(0);

  const load = useCallback(async () => {
    const r = await fetch("/api/admin/migrate", { cache: "no-store" });
    setSt(await r.json());
  }, []);
  useEffect(() => { load(); }, [load]);

  async function run() {
    if (!st?.pending?.length) return;
    setRunning(true); setDone(0); setLog([]);
    for (const key of st.pending) {
      let ok = false;
      for (let attempt = 1; attempt <= 3 && !ok; attempt++) {
        const r = await fetch("/api/admin/migrate", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ key }) });
        const j = await r.json().catch(() => ({}));
        if (r.ok) { ok = true; setLog((l) => [`✓ ${key}${j.skipped ? " (já estava lá)" : ""}`, ...l].slice(0, 200)); }
        else if (attempt === 3) setLog((l) => [`✕ ${key}: ${j.error ?? r.status}`, ...l]);
      }
      setDone((d) => d + 1);
    }
    setRunning(false);
    await load();
  }

  if (!st) return <p className="text-muted">Verificando…</p>;
  if (!st.configured) {
    return (
      <div className="card p-5 text-sm">
        <p className="font-semibold">Ainda não configurado.</p>
        <p className="mt-1 text-muted">
          Armazenamento atual: {st.hasSource ? "ok" : "faltando"} · Novo armazenamento: {st.hasTarget ? "ok" : "faltando (cadastre NEW_S3_* na Vercel)"}
        </p>
      </div>
    );
  }
  if (st.error) return <p className="card p-5 text-sm text-danger">Erro: {st.error}</p>;

  const total = st.pending?.length ?? 0;
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <div className="card p-4"><p className="text-xs text-muted">Atual</p><p className="text-xl font-semibold">{st.source?.files} arquivos</p><p className="text-sm text-muted">{mb(st.source?.bytes)}</p></div>
        <div className="card p-4"><p className="text-xs text-muted">Novo</p><p className="text-xl font-semibold">{st.target?.files} arquivos</p><p className="text-sm text-muted">{mb(st.target?.bytes)}</p></div>
      </div>
      {total === 0 ? (
        <p className="card border-accent/40 p-4 font-semibold text-accent">Tudo copiado. Pode trocar as variáveis na Vercel.</p>
      ) : (
        <div className="card p-4">
          <p className="mb-3">{running ? `Copiando… ${done} de ${total}` : `${total} arquivos para copiar.`}</p>
          {running && <div className="mb-3 h-2 overflow-hidden rounded-full bg-white/10"><div className="h-full bg-accent" style={{ width: `${(done / total) * 100}%` }} /></div>}
          <button className="btn-primary" onClick={run} disabled={running}>{running ? "Copiando…" : "Copiar arquivos"}</button>
          <p className="mt-2 text-xs text-muted">Mantenha esta página aberta até terminar. Se fechar, é só voltar e clicar de novo: o que já foi copiado é pulado.</p>
        </div>
      )}
      {log.length > 0 && <pre className="card max-h-64 overflow-auto p-3 text-xs">{log.join("\n")}</pre>}
    </div>
  );
}
