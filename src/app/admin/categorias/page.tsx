import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { listCategories } from "@/lib/catalog";
import { createCategory } from "../actions";
import { CategoryRow } from "./CategoryRow";

export const metadata = { title: "Categorias" };

export default async function Categorias() {
  await requireAdmin();
  const categories = await listCategories();
  return (
    <div className="container-page max-w-2xl py-8">
      <h1 className="mb-2 text-3xl font-semibold">Categorias</h1>
      <p className="mb-6 text-muted">A ordem aqui é a ordem das prateleiras na página inicial. Categorias sem livros publicados não aparecem para o público. A categoria “Todos” é automática: aparece sempre em primeiro, com todos os audiolivros publicados em ordem alfabética (vídeos ficam de fora), e não precisa ser criada aqui.</p>

      <form action={createCategory} className="mb-6 flex gap-2">
        <input name="name" className="input" placeholder="Nova categoria (ex.: Vida cristã)" required maxLength={60} />
        <button className="btn-primary shrink-0">Adicionar</button>
      </form>

      {categories.length === 0 ? (
        <p className="text-muted">Nenhuma categoria ainda.</p>
      ) : (
        <ol className="card divide-y divide-line">
          {categories.map((c, i) => (
            <CategoryRow key={c.id} category={c} first={i === 0} last={i === categories.length - 1} />
          ))}
        </ol>
      )}
    </div>
  );
}
