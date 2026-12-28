import { requireAdmin } from "@/lib/auth";
import { listCategories, listSeries } from "@/lib/catalog";
import { createBook } from "../../actions";
import { BookForm } from "../../BookForm";

export const metadata = { title: "Novo vídeo" };

export default async function NewVideo() {
  await requireAdmin();
  const [categories, series] = await Promise.all([listCategories(), listSeries()]);
  return (
    <div className="container-page max-w-2xl py-8">
      <h1 className="mb-2 text-3xl font-semibold">Novo vídeo</h1>
      <p className="mb-6 text-muted">Uma série, temporada ou coleção de vídeos. Depois de salvar você envia a capa e os episódios.</p>
      <div className="card p-6"><BookForm action={createBook} submitLabel="Salvar e continuar" categories={categories} series={series} kind="video" /></div>
    </div>
  );
}
