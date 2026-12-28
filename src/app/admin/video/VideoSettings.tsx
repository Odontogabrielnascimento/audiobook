"use client";

import { startTransition, useActionState } from "react";
import { saveBunny } from "../actions";

export function VideoSettings({ library, hasKey }: { library: string; hasKey: boolean }) {
  const [state, action, pending] = useActionState(saveBunny, null);
  return (
    <form
      // onSubmit em vez de action: nao apaga o que foi digitado quando da erro
      onSubmit={(e) => { e.preventDefault(); const fd = new FormData(e.currentTarget); startTransition(() => action(fd)); }}
      className="card space-y-4 p-5">
      <div>
        <label htmlFor="library" className="mb-1 block text-sm font-semibold">Video Library ID</label>
        <input id="library" name="library" defaultValue={library} className="input" inputMode="numeric" placeholder="Ex.: 855492" />
      </div>
      <div>
        <label htmlFor="token" className="mb-1 block text-sm font-semibold">Chave do token (cartão "Token authentication key" em Security; lá o campo se chama "API key", mas não é a API key da tela API)</label>
        <input id="token" name="token" type="password" autoComplete="off" className="input"
          placeholder={hasKey ? "Já configurada. Cole outra só se quiser trocar." : "Cole aqui a chave"} />
        <p className="mt-1 text-xs text-muted">Fica guardada só no servidor e nunca aparece de novo nesta tela.</p>
      </div>
      <div className="flex items-center gap-3">
        <button className="btn-primary" disabled={pending}>{pending ? "Salvando…" : "Salvar"}</button>
        {state?.ok && <p className="text-sm text-accent">{state.ok}</p>}
        {state?.error && <p className="text-sm text-danger">{state.error}</p>}
      </div>
    </form>
  );
}
