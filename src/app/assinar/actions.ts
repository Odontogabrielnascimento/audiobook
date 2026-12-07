"use server";

import { redirect } from "next/navigation";
import { requireUser, getSubscription } from "@/lib/auth";
import * as asaas from "@/lib/asaas";
import { config } from "@/lib/config";
import { isValidCPF, onlyDigits } from "@/lib/cpf";
import { query } from "@/lib/db";
import { getPlan, type PlanId } from "@/lib/plans";
import { checkCoupon, type AppliedCoupon } from "@/lib/coupons";

export type CheckoutState = { error?: string } | undefined;

export async function startCheckout(_: CheckoutState, form: FormData): Promise<CheckoutState> {
  const user = await requireUser("/assinar");
  const cpf = onlyDigits(String(form.get("cpf") || ""));
  const method = form.get("method") === "CREDIT_CARD" ? "CREDIT_CARD" : "PIX";
  if (!isValidCPF(cpf)) return { error: "CPF inválido. Confira os números." };
  const plan = await getPlan(form.get("plan") === "yearly" ? "yearly" : "monthly");
  if (!plan) return { error: "A oferta do plano anual foi encerrada. Escolha o plano mensal." };
  // Cupom de desconto (opcional)
  let applied: AppliedCoupon | null = null;
  const code = String(form.get("coupon") || "").trim();
  if (code) {
    const r = await checkCoupon(code, plan, user.id);
    if (!r.ok) return { error: r.error };
    applied = r.applied;
  }
  const price = applied?.price ?? plan.price;
  if (asaas.isMock && !asaas.simulationAllowed) {
    return { error: "Os pagamentos ainda não estão disponíveis. Tente novamente em breve." };
  }

  let invoiceUrl: string | null = null;
  try {
    // 1. Cliente no Asaas
    let customerId = user.asaas_customer_id;
    if (!customerId) {
      customerId = (await asaas.createCustomer({ name: user.name, email: user.email, cpf, userId: user.id })).id;
    } else if (user.cpf !== cpf) {
      await asaas.updateCustomerCpf(customerId, cpf);
    }
    await query("update users set cpf = $1, asaas_customer_id = $2 where id = $3", [cpf, customerId, user.id]);

    // 2. Se ja existe assinatura em aberto, reaproveita
    const existing = await getSubscription(user.id);
    if (existing?.asaas_subscription_id && existing.status !== "canceled") {
      if (existing.status === "active" && existing.access_until && existing.access_until > new Date()) redirect("/conta");
      const pays = await asaas.listSubscriptionPayments(existing.asaas_subscription_id);
      const open = pays.find((p) => ["PENDING", "OVERDUE"].includes(p.status));
      const samePlan = existing.plan === plan.id && Number(open?.value) === price;
      if (open?.invoiceUrl && existing.billing_type === method && samePlan) {
        invoiceUrl = open.invoiceUrl;
      } else {
        // Mudou a forma de pagamento ou o plano: cancela a anterior e cria outra
        await asaas.cancelSubscription(existing.asaas_subscription_id);
      }
    }

    // 3. Nova assinatura (mensal ou anual) com primeira cobranca para hoje
    if (!invoiceUrl) {
      const sub = await asaas.createSubscription({
        customerId,
        billingType: method,
        value: price,
        nextDueDate: asaas.todayBR(),
        description: `${config.appName} - assinatura ${plan.label.toLowerCase()}`,
        userId: user.id,
        cycle: plan.cycle,
        successUrl: `${config.appUrl}/assinatura/confirmada`,
      });
      await query(
        `insert into subscriptions (user_id, asaas_subscription_id, billing_type, status, plan, coupon_code, full_price, restore_price_pending)
         values ($1, $2, $3, 'pending', $4, $5, $6, $7)
         on conflict (user_id) do update set asaas_subscription_id = excluded.asaas_subscription_id,
           billing_type = excluded.billing_type, plan = excluded.plan,
           coupon_code = excluded.coupon_code, full_price = excluded.full_price,
           restore_price_pending = excluded.restore_price_pending,
           status = case when subscriptions.access_until > now() then 'active' else 'pending' end,
           updated_at = now()`,
        [user.id, sub.id, method, plan.id, applied?.coupon.code ?? null, applied ? plan.price : null,
         applied?.coupon.duration === "first"],
      );
      if (applied) {
        await query(
          `insert into coupon_redemptions (coupon_id, user_id, asaas_subscription_id, plan, full_price, paid_price)
           values ($1, $2, $3, $4, $5, $6)`,
          [applied.coupon.id, user.id, sub.id, plan.id, plan.price, price],
        );
      }

      if (asaas.isMock) {
        const id = `mock_pay_${sub.id.slice(9)}`;
        await query(
          `insert into payments (asaas_payment_id, user_id, status, billing_type, value, due_date, invoice_url)
           values ($1, $2, 'PENDING', $3, $4, $5, $6)`,
          [id, user.id, method, price, asaas.todayBR(), `/dev/fatura/${id}`],
        );
      }

      // A primeira cobranca e gerada pelo Asaas junto com a assinatura
      for (let i = 0; i < 5 && !invoiceUrl; i++) {
        const pays = await asaas.listSubscriptionPayments(sub.id);
        invoiceUrl = pays[0]?.invoiceUrl ?? null;
        if (!invoiceUrl) await new Promise((r) => setTimeout(r, 800));
      }
    }
  } catch (err) {
    if (err && typeof err === "object" && "digest" in err) throw err; // redirect()
    console.error(err);
    return { error: "Não foi possível iniciar o pagamento agora. Tente de novo em instantes." };
  }

  if (!invoiceUrl) return { error: "A cobrança foi criada, mas o link ainda não está disponível. Veja em Minha conta." };
  redirect(invoiceUrl);
}

export type CouponPreview = { ok: true; summary: string; price: number } | { ok: false; error: string };

// Mostra o preco com o cupom antes de gerar a cobranca
export async function previewCoupon(code: string, planId: PlanId): Promise<CouponPreview> {
  const user = await requireUser("/assinar");
  const plan = await getPlan(planId === "yearly" ? "yearly" : "monthly");
  if (!plan) return { ok: false, error: "A oferta do plano anual foi encerrada." };
  const r = await checkCoupon(code, plan, user.id);
  return r.ok ? { ok: true, summary: r.applied.summary, price: r.applied.price } : r;
}
