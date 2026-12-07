import "server-only";
import { query, queryOne } from "./db";
import { formatBRL } from "./config";
import type { Plan, PlanId } from "./plans";

// Menor valor de cobranca aceito com cupom. Para liberar de graca, use a cortesia no Admin.
export const MIN_CHARGE = 5;

export type Coupon = {
  id: string;
  code: string;
  kind: "percent" | "fixed";
  amount: number;
  plans: "all" | PlanId;
  duration: "first" | "forever";
  valid_until: string | null; // AAAA-MM-DD, ultimo dia valido
  max_uses: number | null;
  active: boolean;
  created_at: Date;
};

export type AppliedCoupon = {
  coupon: Coupon;
  price: number; // valor com desconto
  fullPrice: number; // valor sem desconto
  summary: string; // texto para a tela de assinatura
};

export function normalizeCode(code: string) {
  return code.trim().toUpperCase().replace(/\s+/g, "");
}

function todayBR() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
}

const COUPON_SELECT = `select id, code, kind, amount::float as amount, plans, duration,
  to_char(valid_until, 'YYYY-MM-DD') as valid_until, max_uses, active, created_at from coupons`;

export function discountLabel(c: Pick<Coupon, "kind" | "amount">) {
  return c.kind === "percent" ? `${String(c.amount).replace(".", ",")}%` : formatBRL(c.amount);
}

export function applyDiscount(price: number, c: Pick<Coupon, "kind" | "amount">) {
  const off = c.kind === "percent" ? price * (c.amount / 100) : c.amount;
  return Math.round((price - off) * 100) / 100;
}

// Valida o cupom para o plano e a pessoa. Retorna o preco final ou o motivo da recusa.
export async function checkCoupon(
  rawCode: string,
  plan: Plan,
  userId: string,
): Promise<{ ok: true; applied: AppliedCoupon } | { ok: false; error: string }> {
  const code = normalizeCode(rawCode);
  if (!code) return { ok: false, error: "Digite o código do cupom." };
  const c = await queryOne<Coupon>(`${COUPON_SELECT} where code = $1`, [code]);
  if (!c || !c.active) return { ok: false, error: "Cupom não encontrado ou desativado." };
  if (c.valid_until && todayBR() > c.valid_until) return { ok: false, error: "Este cupom expirou." };
  if (c.plans !== "all" && c.plans !== plan.id) {
    return { ok: false, error: `Este cupom vale só para o plano ${c.plans === "yearly" ? "anual" : "mensal"}.` };
  }

  const usage = await queryOne<{ paid: number; mine: number }>(
    `select count(*) filter (where paid_at is not null)::int as paid,
            count(*) filter (where paid_at is not null and user_id = $2)::int as mine
       from coupon_redemptions where coupon_id = $1`,
    [c.id, userId],
  );
  if (usage && usage.mine > 0) return { ok: false, error: "Você já usou este cupom." };
  if (c.max_uses && usage && usage.paid >= c.max_uses) return { ok: false, error: "Este cupom esgotou." };

  const price = applyDiscount(plan.price, c);
  if (price < MIN_CHARGE) return { ok: false, error: "Este cupom não pode ser usado neste plano." };

  const per = plan.id === "yearly" ? "/ano" : "/mês";
  const summary =
    c.duration === "first"
      ? `${discountLabel(c)} de desconto na primeira cobrança: ${formatBRL(price)}. Depois, ${formatBRL(plan.price)}${per}.`
      : `${discountLabel(c)} de desconto em todas as cobranças: ${formatBRL(price)}${per}.`;
  return { ok: true, applied: { coupon: c, price, fullPrice: plan.price, summary } };
}

export function listCoupons() {
  return query<Coupon & { paid_uses: number; started_uses: number }>(
    `select c.*, (select count(*) from coupon_redemptions r where r.coupon_id = c.id and r.paid_at is not null)::int as paid_uses,
            (select count(*) from coupon_redemptions r where r.coupon_id = c.id)::int as started_uses
       from (${COUPON_SELECT}) c order by c.created_at desc`,
  );
}
