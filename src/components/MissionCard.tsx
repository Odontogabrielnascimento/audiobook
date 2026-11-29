import Link from "next/link";
import { missions } from "@/lib/missions";

// Chamada para as missoes (inicio e apresentacao)
export function MissionCard() {
  return (
    <section className="flex flex-col gap-4 rounded-3xl border border-accent/30 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6"
      style={{ background: "linear-gradient(120deg, rgba(244,163,64,0.12), rgba(28,21,18,0.6))" }} aria-label="Missões">
      <div className="flex max-w-2xl items-start gap-4">
        <a href={missions.instagram} target="_blank" rel="noopener noreferrer" aria-label={`Instagram da ${missions.org} (abre em nova aba)`}
          className="shrink-0 rounded-full transition hover:scale-105 hover:ring-2 hover:ring-accent">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={missions.logo} alt={`Logo da ${missions.org}`} width={64} height={64} className="h-14 w-14 rounded-full ring-1 ring-white/15 sm:h-16 sm:w-16" />
        </a>
        <div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">Missões · {missions.places}</p>
        <h2 className="mt-2 text-2xl font-semibold leading-tight sm:text-3xl">A cada R$ 5, uma refeição para uma criança</h2>
        <p className="mt-2 text-sm text-ink/80">
          O Sarça Play apoia o projeto missionário da <strong className="font-semibold text-ink">{missions.org}</strong> {missions.placesIn}. A cada R$ 5 em doações, você
          contribui com uma refeição por dia para uma criança.
        </p>
        </div>
      </div>
      <Link href="/missoes" className="btn-primary shrink-0 !px-6 !py-3">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z" /></svg>
        Contribuir pelo Pix
      </Link>
    </section>
  );
}
