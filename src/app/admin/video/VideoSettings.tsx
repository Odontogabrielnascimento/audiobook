"use client";

import { startTransition, useActionState, useState, useTransition } from "react";
import { saveBunny, testBunnyVideo } from "../actions";

export function VideoSettings({ library, hasKey, hasApiKey, cdn }: { library: string; hasKey: boolean; hasApiKey: boolean; cdn: string }) {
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
      <div>
        <label htmlFor="apikey" className="mb-1 block text-sm font-semibold">API key da biblioteca (Stream › Sarça Play › API)</label>
        <input id="apikey" name="apikey" type="password" autoComplete="off" className="input"
          placeholder={hasApiKey ? "Já configurada. Cole outra só se quiser trocar." : "Cole aqui (serve para enviar vídeos pelo Sarça)"} />
        <p className="mt-1 text-xs text-muted">Com ela, você envia os vídeos pelo próprio Sarça, sem abrir a Bunny. Fica só no servidor.</p>
      </div>
      <div>
        <label htmlFor="cdn" className="mb-1 block text-sm font-semibold">CDN Hostname (Stream › Sarça Play › API)</label>
        <input id="cdn" name="cdn" defaultValue={cdn} className="input" placeholder="vz-xxxxxxxx-xxx.b-cdn.net" autoComplete="off" />
        <p className="mt-1 text-xs text-muted">Serve para mostrar a miniatura de cada episódio. Não é secreto.</p>
      </div>
      <div className="flex items-center gap-3">
        <button className="btn-primary" disabled={pending}>{pending ? "Salvando…" : "Salvar"}</button>
        {state?.ok && <p className="text-sm text-accent">{state.ok}</p>}
        {state?.error && <p className="text-sm text-danger">{state.error}</p>}
      </div>
    </form>
  );
}

export function VideoTest() {
  const [msg, setMsg] = useState<string | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <form
      className="card space-y-3 p-5"
      onSubmit={(e) => { e.preventDefault(); const v = String(new FormData(e.currentTarget).get("video") || ""); start(async () => { const r = await testBunnyVideo(v); setMsg(r.msg); setUrl(r.url ?? null); }); }}
    >
      <h2 className="text-lg font-semibold">Testar um vídeo</h2>
      <p className="text-sm text-muted">O Sarça pede o vídeo à Bunny com o token, como o navegador do assinante faria, e mostra a resposta.</p>
      <label htmlFor="test-video" className="sr-only">Video ID</label>
      <input id="test-video" name="video" className="input" placeholder="Video ID (ex.: a040b865-...)" required />
      <button className="btn-primary" disabled={pending}>{pending ? "Testando…" : "Testar"}</button>
      {msg && <p className="text-sm" role="status">{msg}</p>}
      {url && (
        <div>
          <p className="mb-2 text-sm text-muted">Prévia no seu navegador (mesmo link da página do episódio):</p>
          <div className="relative aspect-video w-full overflow-hidden rounded-xl bg-black">
            <iframe src={url} title="Prévia do vídeo" className="absolute inset-0 h-full w-full border-0"
              allow="accelerometer; gyroscope; encrypted-media; picture-in-picture; fullscreen" allowFullScreen />
          </div>
        </div>
      )}
    </form>
  );
}
