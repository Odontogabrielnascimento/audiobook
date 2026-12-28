import "server-only";
import { createReadStream, createWriteStream } from "node:fs";
import { pipeline } from "node:stream/promises";
import { mkdir, readdir, stat, unlink } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand, ListObjectsV2Command } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

// Armazenamento de arquivos com dois modos:
//  - local: pasta ./storage (para desenvolvimento)
//  - s3:    qualquer servico compativel com S3 (Cloudflare R2 recomendado: nao cobra trafego de saida)

export const driver = process.env.STORAGE_DRIVER === "s3" ? "s3" : "local";
const LOCAL_ROOT = path.resolve(process.cwd(), "storage");

let s3: S3Client | null = null;
function s3Client() {
  s3 ??= new S3Client({
    region: process.env.S3_REGION || "auto",
    endpoint: process.env.S3_ENDPOINT || undefined,
    // Supabase Storage e MinIO exigem path style; R2 e AWS funcionam com ou sem
    forcePathStyle: process.env.S3_FORCE_PATH_STYLE === "true",
    // O SDK incluiria por padrao um checksum do corpo vazio nos links de envio,
    // que Supabase, R2 e outros servicos compativeis rejeitam (403).
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
    credentials: {
      accessKeyId: process.env.S3_ACCESS_KEY_ID!,
      secretAccessKey: process.env.S3_SECRET_ACCESS_KEY!,
    },
  });
  return s3;
}
const bucket = () => process.env.S3_BUCKET!;

export function isSafeKey(key: string) {
  return /^(audio|covers)\/[a-zA-Z0-9._-]+$/.test(key);
}

function localPath(key: string) {
  if (!isSafeKey(key)) throw new Error("Chave de arquivo invalida");
  return path.join(LOCAL_ROOT, key);
}

// URL para o navegador enviar o arquivo diretamente (PUT)
export async function uploadUrl(key: string, contentType: string) {
  if (driver === "s3") {
    return getSignedUrl(
      s3Client(),
      new PutObjectCommand({ Bucket: bucket(), Key: key, ContentType: contentType }),
      { expiresIn: 60 * 30 },
    );
  }
  return `/api/admin/upload-local?key=${encodeURIComponent(key)}`;
}

export async function saveLocal(key: string, body: ReadableStream<Uint8Array>) {
  const file = localPath(key);
  await mkdir(path.dirname(file), { recursive: true });
  await pipeline(Readable.fromWeb(body as import("node:stream/web").ReadableStream), createWriteStream(file));
}

// Grava um arquivo pequeno vindo do proprio servidor (ex.: capa puxada da Bunny)
export async function putFile(key: string, bytes: Uint8Array, contentType: string) {
  if (!isSafeKey(key)) throw new Error("Chave de arquivo invalida");
  if (driver === "s3") {
    await s3Client().send(new PutObjectCommand({ Bucket: bucket(), Key: key, Body: bytes, ContentType: contentType }));
    return;
  }
  const file = localPath(key);
  await mkdir(path.dirname(file), { recursive: true });
  await import("node:fs/promises").then((fs) => fs.writeFile(file, bytes));
}

// URL temporaria de leitura (apenas no modo s3)
export async function signedReadUrl(key: string, seconds = 60 * 10) {
  return getSignedUrl(s3Client(), new GetObjectCommand({ Bucket: bucket(), Key: key }), {
    expiresIn: seconds,
  });
}

export async function deleteFile(key: string | null) {
  if (!key) return;
  try {
    if (driver === "s3") await s3Client().send(new DeleteObjectCommand({ Bucket: bucket(), Key: key }));
    else await unlink(localPath(key));
  } catch {
    // arquivo ja removido: ignorar
  }
}

const MIME: Record<string, string> = {
  ".mp3": "audio/mpeg",
  ".m4a": "audio/mp4",
  ".m4b": "audio/mp4",
  ".aac": "audio/aac",
  ".ogg": "audio/ogg",
  ".opus": "audio/ogg",
  ".wav": "audio/wav",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
};

// Entrega um arquivo local com suporte a Range (necessario para avancar/voltar no audio)
export async function serveLocal(key: string, rangeHeader: string | null, cacheControl: string) {
  const file = localPath(key);
  const info = await stat(file).catch(() => null);
  if (!info) return new Response("Arquivo nao encontrado", { status: 404 });
  const type = MIME[path.extname(file).toLowerCase()] || "application/octet-stream";
  const size = info.size;
  const headers: Record<string, string> = {
    "Content-Type": type,
    "Accept-Ranges": "bytes",
    "Cache-Control": cacheControl,
  };

  const m = rangeHeader?.match(/bytes=(\d*)-(\d*)/);
  if (m && (m[1] || m[2])) {
    let start = m[1] ? Number(m[1]) : size - Number(m[2]);
    let end = m[1] && m[2] ? Number(m[2]) : size - 1;
    start = Math.max(0, start);
    end = Math.min(end, size - 1);
    if (start > end) {
      return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${size}` } });
    }
    const stream = Readable.toWeb(createReadStream(file, { start, end })) as ReadableStream;
    return new Response(stream, {
      status: 206,
      headers: { ...headers, "Content-Range": `bytes ${start}-${end}/${size}`, "Content-Length": String(end - start + 1) },
    });
  }
  const stream = Readable.toWeb(createReadStream(file)) as ReadableStream;
  return new Response(stream, { status: 200, headers: { ...headers, "Content-Length": String(size) } });
}

// Testa as credenciais gravando, lendo e apagando um arquivo pequeno
export async function checkStorage() {
  const info = {
    driver,
    endpoint: process.env.S3_ENDPOINT || null,
    region: process.env.S3_REGION || null,
    bucket: process.env.S3_BUCKET || null,
    forcePathStyle: process.env.S3_FORCE_PATH_STYLE === "true",
    accessKeyIdLength: (process.env.S3_ACCESS_KEY_ID || "").length,
    secretLength: (process.env.S3_SECRET_ACCESS_KEY || "").length,
  };
  if (driver !== "s3") return { ok: true, ...info, note: "Armazenamento local" };
  const key = "covers/teste-diagnostico.txt";
  const steps: Record<string, string> = {};
  try {
    await s3Client().send(new PutObjectCommand({ Bucket: bucket(), Key: key, Body: "ok", ContentType: "text/plain" }));
    steps.envio_pelo_servidor = "ok";
  } catch (e) {
    steps.envio_pelo_servidor = errText(e);
    return { ok: false, ...info, steps };
  }
  try {
    const url = await uploadUrl(key, "text/plain");
    const res = await fetch(url, { method: "PUT", body: "ok", headers: { "Content-Type": "text/plain" } });
    steps.envio_por_link = res.ok ? "ok" : `${res.status} ${(await res.text()).slice(0, 300)}`;
  } catch (e) {
    steps.envio_por_link = errText(e);
  }
  await deleteFile(key);
  return { ok: Object.values(steps).every((v) => v === "ok"), ...info, steps };
}

function errText(e: unknown) {
  const err = e as { name?: string; message?: string; $metadata?: { httpStatusCode?: number } };
  return `${err.$metadata?.httpStatusCode ?? ""} ${err.name ?? ""}: ${err.message ?? String(e)}`.trim();
}

// Espaco ocupado no armazenamento (audios + capas + banner), em bytes
export async function storageUsage(): Promise<{ bytes: number; files: number; audioBytes: number } | null> {
  try {
    let bytes = 0, files = 0, audioBytes = 0;
    if (driver === "s3") {
      let token: string | undefined;
      do {
        const res = await s3Client().send(new ListObjectsV2Command({ Bucket: bucket(), ContinuationToken: token }));
        for (const o of res.Contents ?? []) {
          bytes += o.Size ?? 0;
          files++;
          if (o.Key?.startsWith("audio/")) audioBytes += o.Size ?? 0;
        }
        token = res.IsTruncated ? res.NextContinuationToken : undefined;
      } while (token);
    } else {
      for (const dir of ["audio", "covers"]) {
        const names = await readdir(path.join(LOCAL_ROOT, dir)).catch(() => [] as string[]);
        for (const n of names) {
          const st = await stat(path.join(LOCAL_ROOT, dir, n));
          bytes += st.size;
          files++;
          if (dir === "audio") audioBytes += st.size;
        }
      }
    }
    return { bytes, files, audioBytes };
  } catch (err) {
    console.error("Falha ao medir o armazenamento", err);
    return null;
  }
}
