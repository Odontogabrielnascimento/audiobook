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
