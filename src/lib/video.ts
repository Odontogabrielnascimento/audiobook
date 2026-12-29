import "server-only";
import { createHash } from "node:crypto";
import { getSetting } from "./settings";

// Bunny Stream: o video fica na biblioteca da Bunny e toca pelo player embutido dela.
// Com "Embed view token authentication" ligado, cada link leva um token que expira
// (conforme github.com/BunnyWay/documentation, stream/token-authentication.mdx):
//   token = SHA256_HEX(chave_do_token + id_do_video + expira_em_segundos_unix)

export const VIDEO_ID_RE = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

export async function bunnyConfig() {
  const [lib, key] = await Promise.all([getSetting("bunny_library_id"), getSetting("bunny_token_key")]);
  return { libraryId: process.env.BUNNY_LIBRARY_ID || lib, tokenKey: process.env.BUNNY_TOKEN_KEY || key };
}

// 1 hora, como no exemplo oficial da Bunny (a pagina gera um link novo a cada visita)
export async function embedUrl(videoId: string, ttlSeconds = 3600) {
  const { libraryId, tokenKey } = await bunnyConfig();
  if (!libraryId) return null;
  const params = new URLSearchParams({ autoplay: "true", preload: "true", responsive: "true" });
  if (tokenKey) {
    const expires = Math.floor(Date.now() / 1000) + ttlSeconds;
    params.set("token", createHash("sha256").update(tokenKey + videoId + expires).digest("hex"));
    params.set("expires", String(expires));
  }
  return `https://player.mediadelivery.net/embed/${libraryId}/${videoId}?${params}`;
}

// ===== Envio direto para a Bunny (TUS), conforme o exemplo oficial BunnyWay/examples/stream/upload-tus-nextjs =====
// O navegador manda o arquivo direto para a Bunny; o servidor so cria o video e assina o envio.

export async function bunnyApiKey() {
  return process.env.BUNNY_API_KEY || (await getSetting("bunny_api_key"));
}

async function bunnyApi<T>(path: string, init?: RequestInit): Promise<T> {
  const { libraryId } = await bunnyConfig();
  const apiKey = await bunnyApiKey();
  if (!libraryId || !apiKey) throw new Error("Falta o Library ID ou a API key da biblioteca (Admin › Aparência › Vídeo).");
  const r = await fetch(`https://video.bunnycdn.com/library/${libraryId}/videos${path}`, {
    ...init,
    headers: { AccessKey: apiKey, Accept: "application/json", "Content-Type": "application/json" },
    cache: "no-store",
  });
  if (!r.ok) throw new Error(r.status === 401 ? "A Bunny recusou a API key (401). Confira em Stream › Sarça Play › API." : `A Bunny respondeu ${r.status}.`);
  return r.json() as Promise<T>;
}

// Status da Bunny: 0 criado (esperando arquivo), 4 pronto, 5 erro, 6 falha no envio
export type BunnyVideo = { guid: string; status: number; length: number; encodeProgress: number; width?: number; height?: number };

export function getBunnyVideo(videoId: string) {
  return bunnyApi<BunnyVideo>(`/${encodeURIComponent(videoId)}`, { signal: AbortSignal.timeout(4000) });
}

export async function createBunnyVideo(title: string) {
  return (await bunnyApi<{ guid: string }>("", { method: "POST", body: JSON.stringify({ title }) })).guid;
}

export async function signBunnyUpload(videoId: string) {
  const { libraryId } = await bunnyConfig();
  const apiKey = await bunnyApiKey();
  const expirationTime = Math.floor(Date.now() / 1000) + 24 * 3600; // envio lento tem ate 24h
  const signature = createHash("sha256").update(`${libraryId}${apiKey}${expirationTime}${videoId}`).digest("hex");
  return { videoId, libraryId: String(libraryId), expirationTime, signature };
}

// ===== Miniaturas (a Bunny gera uma imagem de cada video) =====
// Padrao oficial: https://{pull_zone}.b-cdn.net/{video_id}/thumbnail.jpg (docs Bunny: stream/storage-structure)
export const CDN_HOST_RE = /^vz-[a-z0-9-]+\.b-cdn\.net$/i;
export async function bunnyCdnHost() {
  const h = process.env.BUNNY_CDN_HOST || (await getSetting("bunny_cdn_host"));
  return h && CDN_HOST_RE.test(h) ? h.toLowerCase() : null;
}
export function thumbUrl(host: string, videoId: string) {
  return `https://${host}/${videoId}/thumbnail.jpg`;
}
