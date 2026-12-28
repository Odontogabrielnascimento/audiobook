import Link from "next/link";

// Abas dentro de uma area do menu (ex.: Planos > Cupons, Aparencia > Diagnostico)
const GROUPS = {
  planos: [["/admin/planos", "Planos"], ["/admin/cupons", "Cupons"], ["/admin/hotmart", "Hotmart"]],
  aparencia: [["/admin/aparencia", "Aparência"], ["/admin/diagnostico", "Diagnóstico"], ["/admin/video", "Vídeo"]],
} as const;

export function SubTabs({ group, current }: { group: keyof typeof GROUPS; current: string }) {
  return (
    <nav className="mb-6 flex gap-1 border-b border-line text-sm font-semibold">
      {GROUPS[group].map(([href, label]) => (
        <Link key={href} href={href} aria-current={href === current ? "page" : undefined}
          className={`-mb-px border-b-2 px-3 py-2 ${href === current ? "border-accent text-ink" : "border-transparent text-muted hover:text-ink"}`}>
          {label}
        </Link>
      ))}
    </nav>
  );
}
