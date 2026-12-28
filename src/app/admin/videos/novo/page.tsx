import { requireAdmin } from "@/lib/auth";
import { listCategories, listSeries } from "@/lib/catalog";
import { bunnyApiKey, bunnyConfig } from "@/lib/video";
import { createBook } from "../../actions";
import { BookForm } from "../../BookForm";
import { QuickVideo } from "./QuickVideo";

export const metadata = { title: "Novo vídeo" };

export default async function NewVideo() {
  await requireAdmin();
  const [categories, series, apiKey, { libraryId }] = await Promise.all([listCategories({ kind: "video" }), listSeries(), bunnyApiKey(), bunnyConfig()]);
  const quick = !!apiKey && !!libraryId;
  return (
    <div className="container-page max-w-2xl py-8">
      <h1 className="mb-2 text-3xl font-semibold">Novo vídeo</h1>
      {quick ? (
        <>
          <p className="mb-6 text-muted">Escolha os vídeos de uma série ou temporada. Eles vão direto para a Bunny e viram episódios.</p>
          <div className="card p-6"><QuickVideo /></div>
        </>
      ) : (
        <>
          <p className="mb-6 text-muted">
            Uma série, temporada ou coleção de vídeos. Para escolher os arquivos já aqui, cole a API key da biblioteca em Admin › Aparência › Vídeo.
          </p>
          <div className="card p-6"><BookForm action={createBook} submitLabel="Salvar e continuar" categories={categories} series={series} kind="video" /></div>
        </>
      )}
    </div>
  );
}
