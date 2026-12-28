import Link from "next/link";
import { ALL_SLUG, type Category } from "@/lib/catalog";

export function CategoryChips({ categories, active, all = true }: { categories: Category[]; active?: string; all?: boolean }) {
  if (categories.length === 0) return null;
  // "Todos" sempre em primeiro; uma categoria comum com o mesmo endereco fica de fora para nao repetir
  const list = [...(all ? [{ id: ALL_SLUG, slug: ALL_SLUG, name: "Todos" }] : []), ...categories.filter((c) => c.slug !== ALL_SLUG)];
  return (
    <nav aria-label="Categorias" className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
      {list.map((c) => (
        <Link
          key={c.id}
          href={`/categoria/${c.slug}`}
          className={`shrink-0 rounded-full border px-4 py-1.5 text-sm ${
            active === c.slug ? "border-accent bg-accent text-accent-ink" : "border-line bg-surface hover:border-accent"
          }`}
        >
          {c.name}
        </Link>
      ))}
    </nav>
  );
}
