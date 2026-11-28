import { getCurrentUser } from "@/lib/auth";
import { copyOne, listAll, source, target } from "@/lib/migration";
import { isSafeKey } from "@/lib/storage";

export const maxDuration = 60;

async function admin() {
  const u = await getCurrentUser();
  return u?.role === "admin";
}

// GET: compara origem e destino
export async function GET() {
  if (!(await admin())) return new Response("Proibido", { status: 403 });
  const src = source(), dst = target();
  if (!src || !dst) return Response.json({ configured: false, hasSource: !!src, hasTarget: !!dst });
  try {
    const [a, b] = await Promise.all([listAll(src), listAll(dst)]);
    const inTarget = new Map(b.map((o) => [o.key, o.size]));
    const pending = a.filter((o) => inTarget.get(o.key) !== o.size);
    return Response.json({
      configured: true,
      source: { files: a.length, bytes: a.reduce((s, o) => s + o.size, 0) },
      target: { files: b.length, bytes: b.reduce((s, o) => s + o.size, 0) },
      pending: pending.map((o) => o.key),
    });
  } catch (e) {
    return Response.json({ configured: true, error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}

// POST { key }: copia um arquivo
export async function POST(req: Request) {
  if (!(await admin())) return new Response("Proibido", { status: 403 });
  const { key } = (await req.json().catch(() => ({}))) as { key?: string };
  if (!key || !isSafeKey(key)) return new Response("Chave inválida", { status: 400 });
  try {
    return Response.json(await copyOne(key));
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}
