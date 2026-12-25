import { timingSafeEqual } from "node:crypto";
import { hottok, processHotmartEvent, type HotmartPayload } from "@/lib/hotmart";

// Configure na Hotmart: Ferramentas > Webhook (API e notificacoes) > Cadastrar webhook
//   URL: https://www.sarcaplay.com.br/api/webhooks/hotmart   Versao: 2.0.0
// O Hottok da conta (mostrado nessa mesma tela) vai em Admin > Planos > Hotmart.

function same(a: string, b: string) {
  const ba = Buffer.from(a), bb = Buffer.from(b);
  return ba.length === bb.length && timingSafeEqual(ba, bb);
}

export async function POST(req: Request) {
  const expected = await hottok();
  if (!expected) return new Response("Hotmart ainda não configurada", { status: 503 });
  const body = (await req.json().catch(() => null)) as HotmartPayload | null;
  const got = req.headers.get("x-hotmart-hottok") ?? body?.hottok ?? "";
  if (!same(got, expected)) return new Response("Não autorizado", { status: 401 });
  if (!body?.event) return new Response("Payload inválido", { status: 400 });
  try {
    const result = await processHotmartEvent(body);
    return Response.json({ received: true, result });
  } catch (err) {
    console.error("Erro ao processar webhook da Hotmart", err);
    return new Response("Erro", { status: 500 }); // a Hotmart tenta de novo
  }
}
