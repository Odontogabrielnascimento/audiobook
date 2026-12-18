import { SubTabs } from "@/components/admin/SubTabs";
import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { config, formatBRL, formatDay } from "@/lib/config";
import { discountLabel, listCoupons, MIN_CHARGE } from "@/lib/coupons";
import { CouponForm } from "./CouponForm";
import { CouponActions } from "./CouponActions";

export const metadata = { title: "Cupons" };

export default async function Cupons() {
  await requireAdmin();
  const coupons = await listCoupons();
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());

  return (
    <div className="container-page max-w-3xl py-8">
      <SubTabs group="planos" current="/admin/cupons" />
      <h1 className="mb-2 text-3xl font-semibold">Cupons de desconto</h1>
      <p className="mb-6 text-muted">
        A pessoa digita o código na tela de assinatura ou abre o link do cupom. Cada pessoa usa um cupom uma vez, e o uso só conta
        depois que o pagamento é confirmado. O valor final não pode ficar abaixo de {formatBRL(MIN_CHARGE)}. Para liberar de graça,
        use a <Link href="/admin/usuarios" className="text-accent underline">cortesia em Usuários</Link>.
      </p>

      <div className="card mb-8 p-6">
        <h2 className="mb-4 text-xl font-semibold">Novo cupom</h2>
        <CouponForm />
      </div>

      <h2 className="mb-3 text-xl font-semibold">Cupons criados</h2>
      {coupons.length === 0 ? (
        <p className="text-muted">Nenhum cupom ainda.</p>
      ) : (
        <ul className="card divide-y divide-line">
          {coupons.map((c) => {
            const expired = !!c.valid_until && today > c.valid_until;
            const soldOut = !!c.max_uses && c.paid_uses >= c.max_uses;
            const state = !c.active ? "Desativado" : expired ? "Expirado" : soldOut ? "Esgotado" : "Ativo";
            return (
              <li key={c.id} className="space-y-2 p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-lg font-bold">{c.code}</span>
                  <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${state === "Ativo" ? "bg-accent/15 text-accent" : "bg-white/10 text-muted"}`}>{state}</span>
                </div>
                <p className="text-sm">
                  {discountLabel(c)} de desconto · {c.duration === "first" ? "só na 1ª cobrança" : "em todas as cobranças"} ·{" "}
                  {c.plans === "all" ? "mensal e anual" : c.plans === "monthly" ? "só mensal" : "só anual"}
                </p>
                <p className="text-xs text-muted">
                  {c.paid_uses} {c.paid_uses === 1 ? "uso pago" : "usos pagos"}
                  {c.max_uses ? ` de ${c.max_uses}` : ""}
                  {c.started_uses > c.paid_uses ? ` · ${c.started_uses - c.paid_uses} aguardando pagamento` : ""}
                  {c.valid_until ? ` · válido até ${formatDay(c.valid_until + "T00:00:00Z")}` : " · sem data de validade"}
                </p>
                <CouponActions id={c.id} code={c.code} active={c.active} link={`${config.appUrl}/assinar?cupom=${c.code}`} />
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
