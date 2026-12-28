import { SubTabs } from "@/components/admin/SubTabs";
import { requireAdmin } from "@/lib/auth";
import { bunnyApiKey, bunnyCdnHost, bunnyConfig } from "@/lib/video";
import { VideoSettings, VideoTest } from "./VideoSettings";

export const metadata = { title: "Vídeo" };
export const dynamic = "force-dynamic";

export default async function Video() {
  await requireAdmin();
  const [{ libraryId, tokenKey }, apiKey, cdn] = await Promise.all([bunnyConfig(), bunnyApiKey(), bunnyCdnHost()]);
  return (
    <div className="container-page max-w-3xl space-y-6 py-8">
      <SubTabs group="aparencia" current="/admin/video" />
      <div>
        <h1 className="mb-2 text-3xl font-semibold">Vídeo (Bunny Stream)</h1>
        <p className="text-muted">
          Os vídeos ficam na sua biblioteca da Bunny. No Sarça, você adiciona cada vídeo como uma faixa do livro
          (Painel › livro › “Adicionar vídeo da Bunny”), e ele toca só para quem tem acesso, como o áudio.
        </p>
      </div>
      <p className={`text-sm font-semibold ${libraryId && tokenKey ? "text-accent" : "text-warn"}`}>
        {!libraryId ? "Falta o Library ID." : !tokenKey ? "Falta a chave do token: sem ela, os vídeos não tocam (a biblioteca exige token)." : "Configurado."}
      </p>
      <VideoSettings library={libraryId ?? ""} hasKey={!!tokenKey} hasApiKey={!!apiKey} cdn={cdn ?? ""} />
      <VideoTest />
      <section className="card space-y-2 p-5 text-sm">
        <h2 className="text-lg font-semibold">Na Bunny, deixe assim</h2>
        <ul className="list-disc space-y-1 pl-5">
          <li><b>Embed view token authentication</b>: ligado.</li>
          <li><b>Enable direct play</b>: desligado.</li>
          <li><b>Allowed domains</b>: sarcaplay.com.br e www.sarcaplay.com.br.</li>
        </ul>
      </section>
    </div>
  );
}
