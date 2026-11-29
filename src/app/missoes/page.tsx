import { CopyButton } from "@/components/CopyButton";
import { missions } from "@/lib/missions";

export const metadata = { title: "Missões", description: `Doe pelo Pix para o projeto missionário da ${missions.org}.` };

export default function Missoes() {
  return (
    <div className="container-page max-w-3xl py-10">
      <a href={missions.instagram} target="_blank" rel="noopener noreferrer" aria-label={`Instagram da ${missions.org} (abre em nova aba)`}
        className="mb-5 inline-flex items-center gap-3 rounded-full pr-4 transition hover:text-accent">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={missions.logo} alt={`Logo da ${missions.org}`} width={96} height={96} className="h-20 w-20 rounded-full ring-1 ring-white/15 sm:h-24 sm:w-24" />
        <span className="text-sm text-muted">@ce.atos1 no Instagram</span>
      </a>
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">Missões · {missions.places}</p>
      <h1 className="mt-2 text-4xl font-semibold leading-tight sm:text-5xl">A cada R$ 5, uma refeição para uma criança</h1>
      <p className="mt-4 max-w-2xl text-lg text-ink/80">
        O Sarça Play apoia o projeto missionário da <strong className="font-semibold text-ink">{missions.org}</strong>, que cuida de crianças {missions.placesIn}. A cada
        R$ 5 em doações, você contribui com uma refeição por dia para uma criança.
      </p>

      <div className="mt-8 grid gap-6 md:grid-cols-[280px_1fr] md:items-start">
        <div className="mx-auto w-full max-w-[280px] rounded-3xl bg-white p-4 shadow-2xl shadow-black/40">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={missions.qrImage} alt={`QR Code Pix para doar à ${missions.org}`} className="aspect-square w-full" />
          <p className="mt-2 text-center text-xs font-medium text-[#1c1512]">Aponte a câmera do app do seu banco</p>
        </div>

        <div className="space-y-4">
          <div className="card p-5">
            <p className="font-semibold">Está no celular?</p>
            <p className="mt-1 text-sm text-muted">Copie o código e cole no aplicativo do seu banco, na opção “Pix copia e cola”.</p>
            <CopyButton text={missions.pixPayload} track="pix_code" label="Copiar código Pix" className="btn-primary mt-4 w-full !py-3" />
          </div>
          <div className="card p-5">
            <p className="text-sm text-muted">Ou use a chave Pix (e-mail):</p>
            <p className="mt-1 break-all font-semibold">{missions.pixKey}</p>
            <CopyButton text={missions.pixKey} track="pix_key" label="Copiar chave Pix" className="btn-ghost mt-3 w-full" />
          </div>
          <div className="space-y-1 text-sm text-muted">
            <p>Recebedor: <strong className="font-semibold text-ink">{missions.org}</strong></p>
            <p>O valor você escolhe no aplicativo do banco. A doação é avulsa: para ajudar todo mês, é só repetir.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
