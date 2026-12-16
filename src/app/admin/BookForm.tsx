"use client";

import Link from "next/link";
import { startTransition, useActionState, useState } from "react";
import type { BookFormState } from "./actions";

type Book = {
  title: string;
  author: string;
  narrator: string | null;
  description: string;
  series_id?: string | null;
  series_position?: number | null;
  featured?: boolean;
  access?: "subscribers" | "sample" | "free";
  author_sale?: boolean;
  author_whatsapp?: string | null;
  store_sale?: boolean;
  store_url?: string | null;
};

// Mostra o numero salvo: brasileiro como (35) 99999-0000; de outro pais como +1 5551234567
function showPhone(p?: string | null) {
  if (!p) return "";
  if (/^55\d{10,11}$/.test(p)) {
    const d = p.slice(2);
    return `(${d.slice(0, 2)}) ${d.slice(2, -4)}-${d.slice(-4)}`;
  }
  return `+${p}`;
}
type Option = { id: string; name: string };

export function BookForm({ action, book, submitLabel, categories, series, selectedCategories = [] }: {
  action: (s: BookFormState, f: FormData) => Promise<BookFormState>;
  book?: Book;
  submitLabel: string;
  categories: Option[];
  series: Option[];
  selectedCategories?: string[];
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const [seriesChoice, setSeriesChoice] = useState(book?.series_id ?? "");
  const [authorSale, setAuthorSale] = useState(!!book?.author_sale);
  const [storeSale, setStoreSale] = useState(!!book?.store_sale);

  return (
    <form
      className="space-y-4"
      // Envia sem o reset automatico do React, para nao perder o que foi digitado quando houver erro
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => formAction(data));
      }}
    >
      <div>
        <label className="label" htmlFor="title">Título</label>
        <input className="input" id="title" name="title" defaultValue={book?.title} required />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="author">Autor</label>
          <input className="input" id="author" name="author" defaultValue={book?.author} required />
        </div>
        <div>
          <label className="label" htmlFor="narrator">Narração</label>
          <input className="input" id="narrator" name="narrator" defaultValue={book?.narrator ?? ""} />
        </div>
      </div>
      <div>
        <label className="label" htmlFor="description">Sinopse</label>
        <textarea className="input min-h-32" id="description" name="description" defaultValue={book?.description} />
      </div>

      <fieldset>
        <legend className="label">Categorias</legend>
        {categories.length === 0 ? (
          <p className="text-sm text-muted">
            Nenhuma categoria criada. <Link href="/admin/categorias" className="text-accent underline">Criar categorias</Link>
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {categories.map((c) => (
              <label key={c.id} className="flex cursor-pointer items-center gap-2 rounded-full border border-line px-3 py-1.5 text-sm has-[:checked]:border-accent has-[:checked]:bg-accent-soft">
                <input type="checkbox" name="categories" value={c.id} defaultChecked={selectedCategories.includes(c.id)} className="accent-[var(--accent)]" />
                {c.name}
              </label>
            ))}
          </div>
        )}
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-[1fr_120px]">
        <div>
          <label className="label" htmlFor="series_id">Série</label>
          <select id="series_id" name="series_id" className="input" value={seriesChoice} onChange={(e) => setSeriesChoice(e.target.value)}>
            <option value="">Não faz parte de série</option>
            {series.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            <option value="new">+ Nova série…</option>
          </select>
          {seriesChoice === "new" && (
            <input className="input mt-2" name="series_new" placeholder="Nome da nova série" required />
          )}
        </div>
        {seriesChoice && (
          <div>
            <label className="label" htmlFor="series_position">Volume</label>
            <input className="input" id="series_position" name="series_position" type="number" min={1} defaultValue={book?.series_position ?? ""} />
          </div>
        )}
      </div>

      <fieldset>
        <legend className="label">Quem pode ouvir</legend>
        <div className="grid gap-2 sm:grid-cols-3">
          {([
            ["subscribers", "Só assinantes", "Padrão: exige assinatura."],
            ["sample", "Amostra grátis", "A 1ª faixa é liberada para quem tem conta gratuita."],
            ["free", "Grátis", "O livro inteiro é liberado para quem tem conta gratuita."],
          ] as const).map(([value, title, text]) => (
            <label key={value} className="flex cursor-pointer gap-2 rounded-2xl border border-line p-3 has-[:checked]:border-accent has-[:checked]:bg-accent-soft">
              <input type="radio" name="access" value={value} defaultChecked={(book?.access ?? "subscribers") === value} className="mt-1 accent-[var(--accent)]" />
              <span>
                <span className="block text-sm font-semibold">{title}</span>
                <span className="block text-xs text-muted">{text}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <label className="flex cursor-pointer items-center gap-3 rounded-2xl border border-line p-3 has-[:checked]:border-accent">
        <input type="checkbox" name="featured" defaultChecked={book?.featured} className="h-4 w-4 accent-[var(--accent)]" />
        <span>
          <span className="block text-sm font-semibold">Destaque na página inicial</span>
          <span className="block text-xs text-muted">Aparece no carrossel do topo. Sem nenhum marcado, entram os mais recentes com capa.</span>
        </span>
      </label>

      <fieldset className="space-y-2">
        <legend className="label">Venda do livro físico ou PDF</legend>
        <p className="-mt-1 text-xs text-muted">Botões na página do livro. Abrem em outra aba, sem parar o áudio. Desligado, o botão não aparece.</p>

        <div className="rounded-2xl border border-line p-3 has-[:checked]:border-accent">
          <label className="flex cursor-pointer items-center gap-3">
            <input type="checkbox" name="store_sale" checked={storeSale} onChange={(e) => setStoreSale(e.target.checked)} className="h-4 w-4 accent-[var(--accent)]" />
            <span>
              <span className="block text-sm font-semibold">Vender pela minha loja</span>
              <span className="block text-xs text-muted">Botão “Adquira o livro físico ou o PDF · Clique aqui”, com o link da sua loja.</span>
            </span>
          </label>
          <div className={storeSale ? "mt-3" : "hidden"}>
            <label className="label" htmlFor="store_url">Link da página do livro na loja</label>
            <input className="input" id="store_url" name="store_url" inputMode="url" placeholder="https://sualoja.com.br/livro" defaultValue={book?.store_url ?? ""} />
          </div>
        </div>

        <div className="rounded-2xl border border-line p-3 has-[:checked]:border-accent">
          <label className="flex cursor-pointer items-center gap-3">
            <input type="checkbox" name="author_sale" checked={authorSale} onChange={(e) => setAuthorSale(e.target.checked)} className="h-4 w-4 accent-[var(--accent)]" />
            <span>
              <span className="block text-sm font-semibold">Venda direta com o autor</span>
              <span className="block text-xs text-muted">Botão que abre o WhatsApp do autor com uma mensagem pronta. O número fica visível para quem clicar.</span>
            </span>
          </label>
          <div className={authorSale ? "mt-3" : "hidden"}>
            <label className="label" htmlFor="author_whatsapp">WhatsApp do autor (com DDD)</label>
            <input className="input" id="author_whatsapp" name="author_whatsapp" inputMode="tel" placeholder="(35) 99999-0000" defaultValue={showPhone(book?.author_whatsapp)} />
            <p className="mt-1 text-xs text-muted">Fora do Brasil, comece com + e o código do país. Ex.: +1 555 123 4567 (EUA), +351 912 345 678 (Portugal).</p>
          </div>
        </div>
      </fieldset>

      {state?.error && <p className="text-sm text-danger">{state.error}</p>}
      {state?.ok && <p className="text-sm text-accent">Salvo.</p>}
      <button className="btn-primary" disabled={pending}>{pending ? "Salvando..." : submitLabel}</button>
    </form>
  );
}
