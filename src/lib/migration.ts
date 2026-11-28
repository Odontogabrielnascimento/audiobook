import "server-only";
import { S3Client, ListObjectsV2Command, GetObjectCommand, PutObjectCommand, HeadObjectCommand } from "@aws-sdk/client-s3";

// Migracao do armazenamento atual (S3_*) para um novo armazenamento (NEW_S3_*), ex.: Supabase -> Cloudflare R2.
// So funciona enquanto as variaveis NEW_S3_* estiverem definidas na Vercel.

type Conn = { client: S3Client; bucket: string; label: string };

function conn(prefix: "S3_" | "NEW_S3_", label: string): Conn | null {
  const e = (k: string) => process.env[prefix + k];
  if (!e("BUCKET") || !e("ACCESS_KEY_ID") || !e("SECRET_ACCESS_KEY")) return null;
  return {
    label,
    bucket: e("BUCKET")!,
    client: new S3Client({
      region: e("REGION") || "auto",
      endpoint: e("ENDPOINT") || undefined,
      forcePathStyle: e("FORCE_PATH_STYLE") === "true",
      credentials: { accessKeyId: e("ACCESS_KEY_ID")!, secretAccessKey: e("SECRET_ACCESS_KEY")! },
      requestChecksumCalculation: "WHEN_REQUIRED",
      responseChecksumValidation: "WHEN_REQUIRED",
    }),
  };
}

export const source = () => conn("S3_", "atual");
export const target = () => conn("NEW_S3_", "novo");

export async function listAll(c: Conn) {
  const out: { key: string; size: number }[] = [];
  let token: string | undefined;
  do {
    const res = await c.client.send(new ListObjectsV2Command({ Bucket: c.bucket, ContinuationToken: token }));
    for (const o of res.Contents ?? []) if (o.Key) out.push({ key: o.Key, size: o.Size ?? 0 });
    token = res.IsTruncated ? res.NextContinuationToken : undefined;
  } while (token);
  return out;
}

// Copia um arquivo (ate ~50 MB) da origem para o destino; pula se ja existir com o mesmo tamanho
export async function copyOne(key: string) {
  const src = source(), dst = target();
  if (!src || !dst) throw new Error("Armazenamentos não configurados");
  const head = await dst.client.send(new HeadObjectCommand({ Bucket: dst.bucket, Key: key })).catch(() => null);
  const obj = await src.client.send(new GetObjectCommand({ Bucket: src.bucket, Key: key }));
  if (head && head.ContentLength === obj.ContentLength) return { key, skipped: true };
  const body = Buffer.from(await obj.Body!.transformToByteArray());
  await dst.client.send(new PutObjectCommand({
    Bucket: dst.bucket,
    Key: key,
    Body: body,
    ContentType: obj.ContentType || "application/octet-stream",
    ContentLength: body.length,
  }));
  return { key, skipped: false, bytes: body.length };
}
