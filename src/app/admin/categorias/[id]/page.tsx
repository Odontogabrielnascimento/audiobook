import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { queryOne } from "@/lib/db";
import { categoryBooksAdmin } from "../../actions";
import { OrderList } from "./OrderList";

export const metadata = { title: "Ordem da categoria" };
export const dynamic = "force-dynamic";

export default async function CategoryOrder({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const cat = await queryOne<{ name: string; manual: boolean }>(
    `select c.name, exists (select 1 from book_categories where category_id = c.id and position is not null) as manual
       from categories c where c.id = $1`, [id]);
  if (!cat) notFound();
  const books = await categoryBooksAdmin(id);
  return (
    <div className="container-page max-w-2xl py-8">
      <Link href="/admin/categorias" className="text-sm text-muted hover:text-ink">← Categorias</Link>
      <h1 className="mb-2 mt-2 text-3xl font-semibold">{cat.name}</h1>
      <p className="mb-6 text-muted">
        Use as setas para pôr os livros na ordem em que aparecem na página inicial e na página da categoria.
        {cat.manual
          ? " Livros que entrarem depois nesta categoria aparecem no topo, até você movê-los."
          : " Por enquanto a ordem é automática: o mais recente primeiro."}
      </p>
      {books.length === 0 ? <p className="text-muted">Nenhum livro nesta categoria.</p> : <OrderList categoryId={id} books={books} manual={cat.manual} />}
    </div>
  );
}
