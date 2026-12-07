"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { deleteCoupon, toggleCoupon } from "../actions";

export function CouponActions({ id, code, active, link }: { id: string; code: string; active: boolean; link: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex flex-wrap gap-2">
      <button className="btn-ghost !px-3 !py-1.5 !text-xs" onClick={async () => {
        try { await navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { prompt("Copie o link:", link); }
      }}>
        {copied ? "Link copiado" : "Copiar link"}
      </button>
      <button className="btn-ghost !px-3 !py-1.5 !text-xs" disabled={pending}
        onClick={() => start(async () => { await toggleCoupon(id, !active); router.refresh(); })}>
        {active ? "Desativar" : "Ativar"}
      </button>
      <button className="btn-danger !px-3 !py-1.5 !text-xs" disabled={pending}
        onClick={() => {
          if (!confirm(`Excluir o cupom ${code}?`)) return;
          start(async () => { const r = await deleteCoupon(id); if (r?.error) alert(r.error); router.refresh(); });
        }}>
        Excluir
      </button>
    </div>
  );
}
