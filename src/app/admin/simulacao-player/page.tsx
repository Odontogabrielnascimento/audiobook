// SIMULACAO: como o player avisa quando a internet cai e volta
import { requireAdmin } from "@/lib/auth";
import { getBookBySlug, coverUrl } from "@/lib/catalog";

function Mini({ cover, title, chapter, state }: { cover: string | null; title: string; chapter: string; state: "offline" | "back" | "saved" }) {
  const pct = 38;
  return (
    <div className="w-full max-w-[420px]">
      <div className="overflow-hidden rounded-2xl border border-white/10 bg-surface-2/90 shadow-2xl shadow-black/50">
        <div className="flex items-center gap-3 p-2 pr-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {cover ? <img src={cover} alt="" className="h-14 w-[38px] shrink-0 rounded-md object-cover" /> : <div className="glow h-14 w-[38px] rounded-md" />}
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">{chapter}</p>
            <p className="truncate text-xs text-muted">{title}</p>
          </div>
          <span className="min-w-11 px-2 py-1.5 text-xs font-bold text-muted">1×</span>
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-ink text-paper">
            {state === "offline" ? (
              <svg width="22" height="22" viewBox="0 0 24 24" className="animate-spin" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="M21 12a9 9 0 1 1-6.2-8.56" /></svg>
            ) : (
              <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="5" width="4" height="14" rx="1.2" /><rect x="14" y="5" width="4" height="14" rx="1.2" /></svg>
            )}
          </span>
        </div>
        <div className="h-0.5 w-full bg-white/10"><div className="h-full bg-accent" style={{ width: `${pct}%` }} /></div>
      </div>
      {state === "offline" && (
        <p className="mt-1 flex items-center gap-2 rounded-xl bg-surface px-3 py-2 text-xs text-muted">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="shrink-0 text-warn"><path d="M2 8.8a15 15 0 0 1 20 0M5 12.6a10 10 0 0 1 8.5-2.6M8.5 16.4a5 5 0 0 1 4.4-1.3M12 20h.01M3 3l18 18" /></svg>
          Sem internet. Guardamos onde você parou (12:34) e continuamos sozinhos quando a conexão voltar.
        </p>
      )}
      {state === "back" && (
        <p className="mt-1 flex items-center gap-2 rounded-xl bg-accent-soft px-3 py-2 text-xs font-semibold text-accent">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" className="shrink-0"><path d="m5 12 5 5 9-10" /></svg>
          Conexão de volta. Continuando de 12:34.
        </p>
      )}
      {state === "saved" && (
        <p className="mt-1 rounded-xl bg-surface px-3 py-2 text-xs text-muted">
          Ao abrir o app de novo: <b className="text-ink">“Continuar de onde parou · 12:34”</b>
        </p>
      )}
    </div>
  );
}

export default async function Sim() {
  await requireAdmin();
  const b = await getBookBySlug("a-plenitude-da-tristeza");
  const cover = b ? coverUrl(b) : null;
  const title = b?.title ?? "A plenitude da tristeza";
  const steps: [string, string, "offline" | "back" | "saved"][] = [
    ["1. A internet cai", "O áudio já carregado continua tocando. Quando ele acaba, o player mostra o aviso e espera, sem dar erro.", "offline"],
    ["2. A internet volta", "O player percebe sozinho, recarrega o áudio e continua do mesmo segundo. A pessoa não precisa tocar em nada.", "back"],
    ["3. Se o app foi fechado", "A posição é salva a cada poucos segundos no aparelho e no servidor. Ao abrir de novo, continua do ponto exato.", "saved"],
  ];
  return (
    <div className="container-page max-w-2xl space-y-8 py-8">
      <div>
        <p className="rounded-xl border border-warn/60 px-3 py-2 text-xs text-warn">Simulação do comportamento do player.</p>
        <h1 className="mt-4 text-3xl font-semibold">Quando a internet cai</h1>
      </div>
      {steps.map(([t, d, s]) => (
        <section key={t}>
          <h2 className="text-lg font-semibold">{t}</h2>
          <p className="mb-3 text-sm text-muted">{d}</p>
          <Mini cover={cover} title={title} chapter="Capítulo 3 · O vale" state={s} />
        </section>
      ))}
    </div>
  );
}
