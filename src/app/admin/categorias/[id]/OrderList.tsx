"use client";

import { useTransition } from "react";
import { moveBookInCategory, resetCategoryOrder } from "../../actions";

export function OrderList({ categoryId, books, manual }: {
  categoryId: string;
  books: { id: string; title: string; author: string; published: boolean; kind: string }[];
  manual: boolean;
}) {
  const [pending, start] = useTransition();
  return (
    <div className="space-y-3">
      <ol className={`card divide-y divide-line ${pending ? "opacity-60" : ""}`}>
        {books.map((b, i) => (
          <li key={b.id} className="flex items-center gap-2 p-2">
            <span className="w-6 text-center text-sm text-muted tabular-nums">{i + 1}</span>
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold">{b.title}</p>
              <p className="truncate text-xs text-muted">
                {b.kind === "video" ? "Vídeo" : "Audiolivro"}{b.author ? ` · ${b.author}` : ""}{b.published ? "" : " · rascunho"}
              </p>
            </div>
            <button className="rounded p-1.5 hover:bg-paper disabled:opacity-30" disabled={i === 0 || pending}
              onClick={() => start(() => moveBookInCategory(categoryId, b.id, -1))} aria-label="Subir">↑</button>
            <button className="rounded p-1.5 hover:bg-paper disabled:opacity-30" disabled={i === books.length - 1 || pending}
              onClick={() => start(() => moveBookInCategory(categoryId, b.id, 1))} aria-label="Descer">↓</button>
          </li>
        ))}
      </ol>
      {manual && (
        <button className="btn-ghost text-sm" disabled={pending}
          onClick={() => confirm("Voltar para a ordem automática (mais recente primeiro)?") && start(() => resetCategoryOrder(categoryId))}>
          Voltar à ordem automática
        </button>
      )}
    </div>
  );
}
