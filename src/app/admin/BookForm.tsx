"use client";

import Link from "next/link";
import { startTransition, useActionState, useState } from "react";
import type { BookFormState } from "./actions";
import { COUNTRIES, splitStored, type CountryId } from "@/lib/phone";

type Book = {
  kind?: "audio" | "video";
  title: string;
  author: string;
  narrator: string | null;
  description: string;
  series_id?: string | null;
  series_position?: number | null;
  season_label?: string | null;
  video_format?: string | null;
  featured?: boolean;
  access?: "subscribers" | "sample" | "free";
  author_sale?: boolean;
  course_sale?: boolean;
  author_whatsapp?: string | null;
  store_sale?: boolean;
  store_url?: string | null;
};

type Option = { id: string; name: string };

export function BookForm({ action, book, submitLabel, categories, series, selectedCategories = [], kind = book?.kind ?? "audio" }: {
  kind?: "audio" | "video";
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
  const [courseSale, setCourseSale] = useState(!!book?.course_sale);
  const [storeSale, setStoreSale] = useState(!!book?.store_sale);
  const stored = splitStored(book?.author_whatsapp);
  const [country, setCountry] = useState<CountryId>(stored.country);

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
      <input type="hidden" name="kind" value={kind} />
      <div>
        <label className="label" htmlFor="title">Título</label>
        <input className="input" id="title" name="title" defaultValue={book?.title} required />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="author">{kind === "video" ? "Autor ou produtora" : "Autor"}</label>
          <input className="input" id="author" name="author" defaultValue={book?.author} required={kind === "audio"}
            placeholder={kind === "video" ? "Pode preencher depois, antes de publicar" : undefined} />
        </div>
        {kind === "audio" && (
          <div>
            <label className="label" htmlFor="narrator">Narração</label>
            <input className="input" id="narrator" name="narrator" defaultValue={book?.narrator ?? ""} />
          </div>
        )}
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
            <label className="label" htmlFor="series_position">{kind === "video" ? "Temporada nº" : "Volume"}</label>
            <input className="input" id="series_position" name="series_position" type="number" min={1} defaultValue={book?.series_position ?? ""} />
          </div>
        )}
        {seriesChoice && kind === "video" && (
          <div className="sm:col-span-2">
            <label className="label" htmlFor="season_label">Nome da temporada (opcional)</label>
            <input className="input" id="season_label" name="season_label" maxLength={80} placeholder="Ex.: Pr. Márcio Vilas Boas" defaultValue={book?.season_label ?? ""} />
            <p className="mt-1 text-xs text-muted">Aparece no site no lugar de “Temporada nº”, e a busca encontra a série por ele. O número continua definindo a ordem.</p>
          </div>
        )}
      </div>

      {kind === "video" && (
        <div>
          <label className="label" htmlFor="video_format">É filme ou série?</label>
          <select id="video_format" name="video_format" className="input" defaultValue={book?.video_format ?? ""}>
            <option value="">Automático (1 episódio = filme)</option>
            <option value="movie">Filme</option>
            <option value="series">Série</option>
          </select>
          <p className="mt-1 text-xs text-muted">Define a prateleira (Filmes ou Séries em vídeo) e se o site mostra “Filme” ou o número de episódios.</p>
        </div>
      )}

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
        <legend className="label">Venda do livro físico, PDF ou apostila</legend>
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
          <p className="text-sm font-semibold">Venda com o autor, pelo WhatsApp</p>
          <p className="mb-2 text-xs text-muted">Cada opção vira um botão que abre o WhatsApp do autor com uma mensagem pronta. O número fica visível para quem clicar.</p>
          <label className="flex cursor-pointer items-center gap-3 py-1">
            <input type="checkbox" name="author_sale" checked={authorSale} onChange={(e) => setAuthorSale(e.target.checked)} className="h-4 w-4 accent-[var(--accent)]" />
            <span className="text-sm">“Adquira o livro físico ou o PDF”</span>
          </label>
          <label className="flex cursor-pointer items-center gap-3 py-1">
            <input type="checkbox" name="course_sale" checked={courseSale} onChange={(e) => setCourseSale(e.target.checked)} className="h-4 w-4 accent-[var(--accent)]" />
            <span className="text-sm">“Adquira a apostila do curso”</span>
          </label>
          <div className={authorSale || courseSale ? "mt-3" : "hidden"}>
            <label className="label" htmlFor="author_whatsapp">WhatsApp do autor</label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <select name="author_country" aria-label="País do número" className="input sm:!w-52" value={country} onChange={(e) => setCountry(e.target.value as CountryId)}>
                {COUNTRIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
              </select>
              <input className="input" id="author_whatsapp" name="author_whatsapp" inputMode="tel"
                placeholder={COUNTRIES.find((c) => c.id === country)?.placeholder} defaultValue={stored.national} />
            </div>
            <p className="mt-1 text-xs text-muted">
              {country === "other" ? "Digite com + e o código do país." : "Escolha o país e digite o número sem o código do país."}
            </p>
          </div>
        </div>
      </fieldset>

      {state?.error && <p className="text-sm text-danger">{state.error}</p>}
      {state?.ok && <p className="text-sm text-accent">Salvo.</p>}
      <button className="btn-primary" disabled={pending}>{pending ? "Salvando..." : submitLabel}</button>
    </form>
  );
}
