import "server-only";
import { pool, query, queryOne } from "./db";
import { getSetting } from "./settings";

// Hotmart (webhook versao 2.0): cada compra, renovacao, cancelamento ou estorno chega aqui
// e libera ou corta o acesso pelo e-mail do comprador.

export type HotmartPayload = {
  id?: string;
  event?: string;
  hottok?: string; // versao antiga mandava o token no corpo
  data?: {
    product?: { id?: number | string; name?: string };
    buyer?: { email?: string; name?: string };
    purchase?: {
      transaction?: string;
      status?: string;
      approved_date?: number | string;
      date_next_charge?: number | string;
      recurrence_number?: number;
      offer?: { code?: string };
    };
    subscription?: {
      status?: string;
      plan?: { id?: number | string; name?: string };
      subscriber?: { code?: string; email?: string };
    };
  };
};

const GRACE_DAYS = 3; // folga para a renovacao ser confirmada sem cortar quem pagou

export async function hottok() {
  return process.env.HOTMART_HOTTOK || (await getSetting("hotmart_hottok"));
}

export async function allowedProducts() {
  const raw = process.env.HOTMART_PRODUCT_IDS || (await getSetting("hotmart_product_ids")) || "";
  return raw.split(/[,\s]+/).map((s) => s.trim()).filter(Boolean);
}

function toDate(v: number | string | undefined) {
  if (v === undefined || v === null || v === "") return null;
  const d = typeof v === "number" || /^\d+$/.test(String(v)) ? new Date(Number(v)) : new Date(String(v));
  return Number.isNaN(d.getTime()) ? null : d;
}

function planOf(p: HotmartPayload): "monthly" | "yearly" {
  const name = `${p.data?.subscription?.plan?.name ?? ""} ${p.data?.purchase?.offer?.code ?? ""}`.toLowerCase();
  return /anual|annual|ano|year|12 ?mes/.test(name) ? "yearly" : "monthly";
}

const days = (n: number) => n * 86_400_000;

export async function processHotmartEvent(p: HotmartPayload): Promise<string> {
  const event = String(p.event || "").toUpperCase();
  const email = String(p.data?.buyer?.email || p.data?.subscription?.subscriber?.email || "").trim().toLowerCase();
  const name = p.data?.buyer?.name ?? null;
  const productId = p.data?.product?.id != null ? String(p.data.product.id) : null;
  const transaction = p.data?.purchase?.transaction ?? null;
  const id = String(p.id || `${transaction}:${event}:${p.data?.purchase?.recurrence_number ?? ""}`);

  const client = await pool.connect();
  try {
    await client.query("begin");
    const seen = await client.query("select 1 from hotmart_events where id = $1", [id]);
    if (seen.rowCount) { await client.query("rollback"); return "repetido (já processado)"; }

    let result: string;
    const products = await allowedProducts();
    if (!email) result = "ignorado: sem e-mail do comprador";
    else if (products.length && (!productId || !products.includes(productId))) result = `ignorado: produto ${productId ?? "?"} não é o do Sarça Play`;
    else {
      const cur = (await client.query<{ access_until: Date | null; transaction: string | null }>(
        "select access_until, transaction from hotmart_access where email = $1 for update", [email],
      )).rows[0];
      const now = Date.now();
      const plan = planOf(p);

      if (event === "PURCHASE_APPROVED" || event === "PURCHASE_COMPLETE") {
        // Ate a proxima cobranca (mais a folga); sem a data, pelo periodo do plano
        const next = toDate(p.data?.purchase?.date_next_charge);
        const base = next && next.getTime() > now ? next.getTime() : (toDate(p.data?.purchase?.approved_date)?.getTime() ?? now) + days(plan === "yearly" ? 365 : 31);
        const until = new Date(Math.max(base + days(GRACE_DAYS), cur?.access_until?.getTime() ?? 0));
        await client.query(
          `insert into hotmart_access (email, name, plan, status, access_until, transaction, subscriber_code, product_id)
           values ($1, $2, $3, 'active', $4, $5, $6, $7)
           on conflict (email) do update set name = coalesce(excluded.name, hotmart_access.name), plan = excluded.plan,
             status = 'active', access_until = excluded.access_until, transaction = excluded.transaction,
             subscriber_code = coalesce(excluded.subscriber_code, hotmart_access.subscriber_code),
             product_id = excluded.product_id, updated_at = now()`,
          [email, name, plan, until, transaction, p.data?.subscription?.subscriber?.code ?? null, productId],
        );
        result = `acesso liberado até ${until.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}`;
      } else if (event === "PURCHASE_REFUNDED" || event === "PURCHASE_CHARGEBACK") {
        await client.query("update hotmart_access set status = 'refunded', access_until = now(), updated_at = now() where email = $1", [email]);
        result = cur ? "acesso cortado (estorno)" : "sem acesso para cortar";
      } else if (event === "PURCHASE_CANCELED" || event === "PURCHASE_EXPIRED") {
        // So corta se foi justamente a compra que liberou o acesso; cobranca recusada de quem ja tinha acesso segue a folga
        if (cur && transaction && cur.transaction === transaction) {
          await client.query("update hotmart_access set status = 'canceled', access_until = now(), updated_at = now() where email = $1", [email]);
          result = "acesso cortado (compra cancelada)";
        } else result = "registrado, acesso não mudou";
      } else if (event === "SUBSCRIPTION_CANCELLATION") {
        // Cancelou a assinatura: continua ate o fim do periodo pago
        await client.query("update hotmart_access set status = 'canceled', updated_at = now() where email = $1", [email]);
        result = cur?.access_until ? `cancelada; acesso até ${cur.access_until.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}` : "cancelada";
      } else if (event === "PURCHASE_DELAYED") {
        await client.query("update hotmart_access set status = 'delayed', updated_at = now() where email = $1", [email]);
        result = "pagamento atrasado; acesso segue até o fim da folga";
      } else if (event === "SWITCH_PLAN") {
        await client.query("update hotmart_access set plan = $2, updated_at = now() where email = $1", [email, plan]);
        result = `plano trocado para ${plan === "yearly" ? "anual" : "mensal"}`;
      } else result = "registrado (evento sem efeito no acesso)";
    }

    await client.query(
      "insert into hotmart_events (id, event, email, product_id, transaction, result) values ($1, $2, $3, $4, $5, $6)",
      [id, event || "?", email || null, productId, transaction, result],
    );
    await client.query("commit");
    return result;
  } catch (e) {
    await client.query("rollback").catch(() => {});
    throw e;
  } finally {
    client.release();
  }
}

export type HotmartAccess = { email: string; name: string | null; plan: string | null; status: string; access_until: Date | null; updated_at: Date };

export function hotmartAccessFor(email: string) {
  return queryOne<HotmartAccess>(
    "select email, name, plan, status, access_until, updated_at from hotmart_access where email = $1",
    [email.toLowerCase()],
  );
}

export function listHotmartAccess() {
  return query<HotmartAccess & { has_account: boolean }>(
    `select h.email, h.name, h.plan, h.status, h.access_until, h.updated_at,
            exists (select 1 from users u where lower(u.email) = h.email and u.deleted_at is null) as has_account
       from hotmart_access h order by h.updated_at desc limit 200`,
  );
}

export function recentHotmartEvents() {
  return query<{ id: string; event: string; email: string | null; product_id: string | null; result: string; received_at: Date }>(
    "select id, event, email, product_id, result, received_at from hotmart_events order by received_at desc limit 30",
  );
}
