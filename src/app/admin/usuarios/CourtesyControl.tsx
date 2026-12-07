"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { adminSetCourtesy } from "../actions";

// Libera (ou remove) acesso gratis por um prazo, sem cobranca
export function CourtesyControl({ id, active }: { id: string; active: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [period, setPeriod] = useState("30d");
  const [note, setNote] = useState("");
  const [pending, start] = useTransition();

  const run = (p: string) =>
    start(async () => {
      const r = await adminSetCourtesy(id, p, note);
      if (r?.error) alert(r.error);
      setOpen(false);
      router.refresh();
    });

  if (!open) {
    return (
      <button className="btn-ghost !px-3 !py-1.5 !text-xs" onClick={() => setOpen(true)}>
        {active ? "Cortesia" : "Dar cortesia"}
      </button>
    );
  }
  return (
    <div className="flex w-full flex-wrap items-center gap-2 rounded-2xl border border-line bg-surface-2 p-2 sm:w-auto">
      <select className="input !w-auto !py-1.5 !text-sm" value={period} onChange={(e) => setPeriod(e.target.value)} aria-label="Prazo">
        <option value="7d">7 dias</option>
        <option value="30d">30 dias</option>
        <option value="3m">3 meses</option>
        <option value="6m">6 meses</option>
        <option value="1y">1 ano</option>
      </select>
      <input className="input !w-40 !py-1.5 !text-sm" placeholder="Motivo (opcional)" value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} />
      <button className="btn-primary !px-3 !py-1.5 !text-xs" disabled={pending} onClick={() => run(period)}>
        {pending ? "..." : active ? "Somar ao prazo" : "Liberar"}
      </button>
      {active && (
        <button className="btn-danger !px-3 !py-1.5 !text-xs" disabled={pending}
          onClick={() => confirm("Remover a cortesia? O acesso grátis termina agora.") && run("remove")}>
          Remover
        </button>
      )}
      <button className="px-2 text-xs text-muted underline" onClick={() => setOpen(false)}>Fechar</button>
    </div>
  );
}
