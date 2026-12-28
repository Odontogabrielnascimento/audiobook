import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { listCategories } from "@/lib/catalog";
import { createCategory } from "../actions";
import { CategoryRow } from "./CategoryRow";

export const metadata = { title: "Categorias" };

export default async function Categorias() {
  await requireAdmin();
  const categories = await listCategories();
  const groups = [
    { kind: "audio", title: "Audiolivros", ph: "Nova categoria (ex.: Vida cristã)", list: categories.filter((c) => c.kind !== "video") },
    { kind: "video", title: "Vídeos", ph: "Nova categoria (ex.: Kids)", list: categories.filter((c) => c.kind === "video") },
  ];
  return (
    <div className="container-page max-w-5xl py-8">
      <h1 className="mb-2 text-3xl font-semibold">Categorias</h1>
      <p className="mb-6 max-w-3xl text-muted">Audiolivros e vídeos têm categorias separadas. A ordem de cada lista é a ordem das prateleiras: as de audiolivros na página inicial, as de vídeos na aba Vídeos. Categorias sem títulos publicados não aparecem para o público. A categoria “Todos” é automática, só de audiolivros, e não precisa ser criada aqui.</p>
      <div className="grid gap-8 lg:grid-cols-2">
        {groups.map((g) => (
          <section key={g.kind}>
            <h2 className="mb-3 text-xl font-semibold">{g.title}</h2>
            <form action={createCategory} className="mb-4 flex gap-2">
              <input type="hidden" name="kind" value={g.kind} />
              <input name="name" className="input" placeholder={g.ph} required maxLength={60} />
              <button className="btn-primary shrink-0">Adicionar</button>
            </form>
            {g.list.length === 0 ? (
              <p className="text-muted">Nenhuma categoria ainda.</p>
            ) : (
              <ol className="card divide-y divide-line">
                {g.list.map((c, i) => (
                  <CategoryRow key={c.id} category={c} first={i === 0} last={i === g.list.length - 1} />
                ))}
              </ol>
            )}
          </section>
        ))}
      </div>
    </div>
  );
}
