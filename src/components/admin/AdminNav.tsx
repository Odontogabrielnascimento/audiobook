"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

// Menu fixo de todas as paginas do Admin: sem precisar voltar ao Painel para trocar de area
const ITEMS: [string, string][] = [
  ["/admin", "Painel"],
  ["/admin/dashboard", "Dashboard"],
  ["/admin/usuarios", "Usuários"],
  ["/admin/planos", "Planos"],
  ["/admin/ranking", "Ranking"],
  ["/admin/categorias", "Categorias"],
  ["/admin/comentarios", "Comentários"],
  ["/admin/aparencia", "Aparência"],
];

export function AdminNav() {
  const path = usePathname();
  const active = (href: string) =>
    href === "/admin" ? path === "/admin" || path.startsWith("/admin/livros/") && path !== "/admin/livros/novo"
    : href === "/admin/planos" ? path.startsWith("/admin/planos") || path.startsWith("/admin/cupons") || path.startsWith("/admin/hotmart")
    : href === "/admin/aparencia" ? path.startsWith("/admin/aparencia") || path.startsWith("/admin/diagnostico") || path === "/admin/video" || path.startsWith("/admin/migracao")
    : path.startsWith(href);
  return (
    <div className="border-b border-line">
      <nav className="container-page no-scrollbar flex items-center gap-1 overflow-x-auto py-2 text-sm font-semibold" aria-label="Admin">
        {ITEMS.map(([href, label]) => (
          <Link key={href} href={href} aria-current={active(href) ? "page" : undefined}
            className={`shrink-0 rounded-full px-3.5 py-2 transition ${active(href) ? "bg-ink text-paper" : "text-muted hover:bg-surface hover:text-ink"}`}>
            {label}
          </Link>
        ))}
        <Link href="/admin/livros/novo"
          className={`btn-primary ml-auto shrink-0 !px-4 !py-2 ${path === "/admin/livros/novo" ? "ring-2 ring-accent ring-offset-2 ring-offset-paper" : ""}`}>
          Novo livro
        </Link>
        <Link href="/admin/videos/novo"
          className={`btn-primary shrink-0 !px-4 !py-2 ${path === "/admin/videos/novo" ? "ring-2 ring-accent ring-offset-2 ring-offset-paper" : ""}`}>
          Novo vídeo
        </Link>
      </nav>
    </div>
  );
}
