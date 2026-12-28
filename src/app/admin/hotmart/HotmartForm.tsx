"use client";

import { startTransition, useActionState } from "react";
import { saveHotmart } from "../actions";

export function HotmartForm({ hasToken, products }: { hasToken: boolean; products: string }) {
  const [state, action, pending] = useActionState(saveHotmart, null);
  return (
    <form
      // onSubmit em vez de action: nao apaga o que foi digitado quando da erro
      onSubmit={(e) => { e.preventDefault(); const fd = new FormData(e.currentTarget); startTransition(() => action(fd)); }}
      className="card space-y-4 p-5">
      <div>
        <label htmlFor="hottok" className="mb-1 block text-sm font-semibold">Hottok da sua conta Hotmart</label>
        <input id="hottok" name="hottok" type="password" autoComplete="off" className="input"
          placeholder={hasToken ? "Já configurado. Cole outro só se quiser trocar." : "Cole aqui o Hottok"} />
        <p className="mt-1 text-xs text-muted">Fica guardado só no servidor e nunca aparece de novo nesta tela.</p>
      </div>
      <div>
        <label htmlFor="products" className="mb-1 block text-sm font-semibold">ID do produto Sarça Play na Hotmart</label>
        <input id="products" name="products" defaultValue={products} className="input" placeholder="Ex.: 4567890" inputMode="numeric" />
        <p className="mt-1 text-xs text-muted">
          Assim, só quem compra a assinatura do Sarça Play ganha acesso, e não quem compra outro produto seu. Mais de um: separe por vírgula.
          Enquanto estiver vazio, qualquer compra aprovada na sua conta libera o app.
        </p>
      </div>
      <div className="flex items-center gap-3">
        <button className="btn-primary" disabled={pending}>{pending ? "Salvando…" : "Salvar"}</button>
        {state?.ok && <p className="text-sm text-accent">{state.ok}</p>}
        {state?.error && <p className="text-sm text-danger">{state.error}</p>}
      </div>
    </form>
  );
}
