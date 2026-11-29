import { getCurrentUser } from "@/lib/auth";
import { query } from "@/lib/db";
import { clientIp, recordAttempt, tooMany } from "@/lib/ratelimit";

// Registra que alguem copiou o codigo Pix ou a chave Pix (nao confirma doacao)
export async function POST(req: Request) {
  const { kind } = (await req.json().catch(() => ({}))) as { kind?: string };
  if (kind !== "pix_code" && kind !== "pix_key") return new Response(null, { status: 400 });
  // Evita inflar o numero: no maximo 1 registro por tipo, por rede, a cada 10 minutos
  const key = `${await clientIp()}:${kind}`;
  if (await tooMany("mission-copy", key, 1, 10)) return new Response(null, { status: 204 });
  await recordAttempt("mission-copy", key);
  const user = await getCurrentUser();
  await query("insert into mission_events (kind, user_id) values ($1, $2)", [kind, user?.id ?? null]);
  return new Response(null, { status: 204 });
}
