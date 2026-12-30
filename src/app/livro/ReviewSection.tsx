"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { saveReview } from "./actions";

type R = { user_id: string; stars: number; comment: string; name: string; updated_at: string };

function StarRow({ value, size = 16 }: { value: number; size?: number }) {
  return (
    <span className="inline-flex text-warn" aria-label={`${value} de 5 estrelas`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <svg key={n} width={size} height={size} viewBox="0 0 24 24" fill="currentColor" className={n <= value ? "" : "text-line"} aria-hidden>
          <path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6L2.5 9.4l6.6-.8z" />
        </svg>
      ))}
    </span>
  );
}

// Avaliacoes de um titulo: media, formulario (assinantes) e comentarios (visiveis para todos)
export function ReviewSection({ bookId, avg, count, reviews, canReview, loggedIn, mine, video, myId }: {
  bookId: string; avg: number | null; count: number; reviews: R[]; canReview: boolean; loggedIn: boolean;
  mine: { stars: number; comment: string | null } | null; video: boolean; myId: string | null;
}) {
  const [stars, setStars] = useState(mine?.stars ?? 0);
  const [hover, setHover] = useState(0);
  const [text, setText] = useState(mine?.comment ?? "");
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const [pending, start] = useTransition();
  const [editing, setEditing] = useState(!mine);
  const shown = hover || stars;

  const submit = () => start(async () => {
    const r = await saveReview(bookId, stars, text);
    if (r.error) setMsg({ ok: false, t: r.error });
    else { setMsg({ ok: true, t: "Obrigado! Sua avaliação foi publicada." }); setEditing(false); }
  });

  const others = reviews.filter((r) => r.user_id !== myId);

  return (
    <section id="avaliacoes" className="mt-14 scroll-mt-20">
      <div className="mb-5 flex flex-wrap items-end gap-x-4 gap-y-1">
        <h2 className="text-2xl font-semibold">Avaliações</h2>
        {avg && count > 0 ? (
          <p className="flex items-center gap-2 text-sm text-muted">
            <StarRow value={Math.round(avg)} /> <b className="text-ink">{avg.toFixed(1).replace(".", ",")}</b> · {count} {count === 1 ? "avaliação" : "avaliações"}
          </p>
        ) : <p className="text-sm text-muted">Ainda sem avaliações.</p>}
      </div>

      {canReview ? (
        editing ? (
          <div className="card mb-6 max-w-2xl space-y-3 p-5">
            <p className="font-semibold">{mine ? "Editar sua avaliação" : `O que você achou ${video ? "desta série" : "deste livro"}?`}</p>
            <div className="flex" onMouseLeave={() => setHover(0)} role="radiogroup" aria-label="Sua nota">
              {[1, 2, 3, 4, 5].map((n) => (
                <button key={n} type="button" role="radio" aria-checked={stars === n} aria-label={`${n} ${n === 1 ? "estrela" : "estrelas"}`}
                  onMouseEnter={() => setHover(n)} onClick={() => setStars(n)} className="p-0.5">
                  <svg width="30" height="30" viewBox="0 0 24 24" fill="currentColor" className={n <= shown ? "text-warn" : "text-line"} aria-hidden>
                    <path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6L2.5 9.4l6.6-.8z" />
                  </svg>
                </button>
              ))}
            </div>
            <textarea className="input min-h-24" maxLength={800} value={text} onChange={(e) => setText(e.target.value)}
              placeholder={video ? "Conte o que esta série trouxe para você e sua família (opcional)" : "Conte o que este livro trouxe para você (opcional)"} />
            <div className="flex flex-wrap items-center gap-3">
              <button onClick={submit} disabled={pending || !stars} className="btn-primary">{pending ? "Publicando…" : "Publicar avaliação"}</button>
              <span className="text-xs text-muted">Aparece com seu primeiro nome e a inicial do sobrenome. {800 - text.length} caracteres restantes.</span>
            </div>
            {msg && <p className={`text-sm ${msg.ok ? "text-accent" : "text-danger"}`}>{msg.t}</p>}
          </div>
        ) : (
          <div className="card mb-6 max-w-2xl p-5">
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-semibold">Sua avaliação <StarRow value={stars} size={14} /></p>
              <button onClick={() => { setEditing(true); setMsg(null); }} className="text-sm font-semibold text-accent underline">Editar</button>
            </div>
            {text && <p className="mt-2 whitespace-pre-line text-sm">{text}</p>}
            {msg && <p className="mt-2 text-sm text-accent">{msg.t}</p>}
          </div>
        )
      ) : (
        <p className="mb-6 text-sm text-muted">
          {loggedIn ? <>Assinantes podem avaliar e comentar. <Link href="/assinar" className="text-accent underline">Assinar</Link></>
            : <><Link href="/entrar" className="text-accent underline">Entre</Link> como assinante para avaliar e comentar.</>}
        </p>
      )}

      {others.length > 0 && (
        <ul className="grid gap-4 md:grid-cols-2">
          {others.map((r) => (
            <li key={r.user_id} className="card p-5">
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm font-semibold">{r.name}</p>
                <StarRow value={r.stars} size={14} />
              </div>
              <p className="mt-2 whitespace-pre-line text-sm leading-relaxed">{r.comment}</p>
              <p className="mt-2 text-xs text-muted">{new Date(r.updated_at).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
