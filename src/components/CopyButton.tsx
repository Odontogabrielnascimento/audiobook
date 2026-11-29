"use client";

import { useState } from "react";

export function CopyButton({ text, label, className = "", track }: { text: string; label: string; className?: string; track?: "pix_code" | "pix_key" }) {
  const [done, setDone] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // navegadores antigos: seleciona por um campo temporario
      const t = document.createElement("textarea");
      t.value = text; document.body.appendChild(t); t.select(); document.execCommand("copy"); t.remove();
    }
    if (track) {
      fetch("/api/missoes", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind: track }), keepalive: true }).catch(() => {});
    }
    setDone(true);
    setTimeout(() => setDone(false), 2500);
  }
  return (
    <button type="button" onClick={copy} className={className} aria-live="polite">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        {done ? <path d="M20 6 9 17l-5-5" /> : <><rect x="9" y="9" width="12" height="12" rx="2" /><path d="M5 15V5a2 2 0 0 1 2-2h10" /></>}
      </svg>
      {done ? "Copiado!" : label}
    </button>
  );
}
