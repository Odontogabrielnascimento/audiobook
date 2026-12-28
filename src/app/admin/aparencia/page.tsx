import { SubTabs } from "@/components/admin/SubTabs";
import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { heroImageUrl } from "@/lib/settings";
import { HeroUploader } from "./HeroUploader";
import { newLookForAll } from "@/lib/look";
import { setNewLook } from "../actions";

export const metadata = { title: "Aparência" };

export default async function Aparencia() {
  await requireAdmin();
  const [hero, lookOn] = await Promise.all([heroImageUrl(), newLookForAll()]);
  return (
    <div className="container-page max-w-3xl py-8">
      <SubTabs group="aparencia" current="/admin/aparencia" />
      <h1 className="mb-2 text-3xl font-semibold">Aparência</h1>
      <section className={`card mb-8 p-5 ${lookOn ? "border-accent/50" : ""}`}>
        <h2 className="text-lg font-semibold">Estética nova (audiolivros e vídeos)</h2>
        <p className="mt-1 text-sm text-muted">
          {lookOn
            ? "Ligada: todos os assinantes veem a tela inicial com Tudo · Audiolivros · Vídeos e a página nova das séries."
            : "Desligada para o público: só administradores veem a estética nova, para você conferir antes. Os assinantes continuam com a atual."}
        </p>
        <form action={setNewLook.bind(null, !lookOn)} className="mt-4">
          <button className={lookOn ? "btn-ghost" : "btn-primary"}>{lookOn ? "Desligar para o público" : "Ligar para todos"}</button>
        </form>
      </section>
      <p className="mb-6 text-muted">
        Banner da página de apresentação (para quem ainda não assinou). Use uma arte horizontal (16:9, mínimo 1920×1080),
        sem texto: o título e o botão são escritos por cima pelo app.
      </p>
      <div className="card overflow-hidden">
        <div className="glow relative aspect-video w-full">
          {hero && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={hero} alt="Banner atual" className="absolute inset-0 h-full w-full object-cover" />
          )}
          {!hero && <p className="absolute inset-0 grid place-items-center text-sm text-muted">Sem banner: usando o fundo padrão</p>}
        </div>
        <div className="p-4"><HeroUploader hasHero={!!hero} /></div>
      </div>
    </div>
  );
}
