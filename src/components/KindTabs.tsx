import Link from "next/link";

export type Kind = "tudo" | "audio" | "video";

// Seletor do Inicio: Tudo · Audiolivros · Videos
export function KindTabs({ current }: { current: Kind }) {
  const tabs: [Kind, string, React.ReactNode][] = [
    ["tudo", "Tudo", null],
    ["audio", "Audiolivros", <svg key="a" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden><path d="M3 14v-2a9 9 0 0 1 18 0v2" /><rect x="3" y="14" width="4" height="6" rx="1.5" /><rect x="17" y="14" width="4" height="6" rx="1.5" /></svg>],
    ["video", "Vídeos", <svg key="v" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" aria-hidden><rect x="2" y="5" width="15" height="14" rx="2.5" /><path d="m17 10 5-3v10l-5-3z" /></svg>],
  ];
  return (
    <nav aria-label="Tipo de conteúdo" className="no-scrollbar flex gap-2 overflow-x-auto">
      {tabs.map(([k, label, icon]) => (
        <Link key={k} href={k === "tudo" ? "/biblioteca" : `/biblioteca?tipo=${k}`} aria-current={current === k ? "page" : undefined}
          className={`flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition ${
            current === k ? "bg-accent text-accent-ink" : "bg-surface text-muted hover:text-ink"}`}>
          {icon}{label}
        </Link>
      ))}
    </nav>
  );
}
