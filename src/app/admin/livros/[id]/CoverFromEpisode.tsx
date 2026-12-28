"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { coverFromFirstEpisode } from "../../actions";

export function CoverFromEpisode({ bookId }: { bookId: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [err, setErr] = useState("");
  return (
    <div>
      <button type="button" className="btn-ghost w-full text-xs" disabled={pending}
        onClick={() => start(async () => { setErr(""); const r = await coverFromFirstEpisode(bookId); if (r.error) setErr(r.error); else router.refresh(); })}>
        {pending ? "Puxando…" : "Usar imagem do 1º episódio"}
      </button>
      {err && <p className="mt-1 text-xs text-danger">{err}</p>}
    </div>
  );
}
