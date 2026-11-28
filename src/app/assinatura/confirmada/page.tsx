import Link from "next/link";
import { getSubscription, hasAccess, requireUser } from "@/lib/auth";
import { syncSubscriptionFromAsaas } from "@/lib/billing";
import { formatDate } from "@/lib/config";
import { AutoRefresh } from "./AutoRefresh";

export const metadata = { title: "Pagamento confirmado" };
export const dynamic = "force-dynamic";

// Pagina de retorno apos o pagamento na fatura do Asaas
export default async function Confirmada() {
  const user = await requireUser("/assinatura/confirmada");
  await syncSubscriptionFromAsaas(user.id);
  const ok = await hasAccess(user);
  const sub = await getSubscription(user.id);

  return (
    <div className="container-page max-w-lg py-16 text-center">
      {ok ? (
        <>
          <div className="mx-auto mb-6 grid h-16 w-16 place-items-center rounded-full text-3xl text-accent-ink" style={{ background: "linear-gradient(135deg, var(--accent), var(--flame))" }}>✓</div>
          <h1 className="text-3xl font-semibold">Pagamento confirmado!</h1>
          <p className="mt-3 text-muted">
            Bem-vindo, {user.name.split(" ")[0]}. Sua assinatura {sub?.plan === "yearly" ? "anual" : "mensal"} está ativa
            {sub?.access_until ? ` até ${formatDate(sub.access_until)}` : ""}. Todo o catálogo está liberado.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link href="/biblioteca" className="btn-primary !px-7 !py-3.5">Começar a ouvir</Link>
            <Link href="/conta" className="btn-ghost !py-3.5">Minha conta</Link>
          </div>
        </>
      ) : (
        <>
          <div className="mx-auto mb-6 h-12 w-12 animate-spin rounded-full border-4 border-white/10 border-t-accent" aria-hidden />
          <h1 className="text-3xl font-semibold">Confirmando seu pagamento…</h1>
          <p className="mt-3 text-muted">
            No Pix e no cartão costuma levar poucos segundos. Esta página atualiza sozinha.
          </p>
          <p className="mt-6 text-sm text-muted">
            Se demorar, você pode <Link href="/biblioteca" className="text-accent underline">ir para o início</Link>: o acesso é
            liberado assim que o pagamento for confirmado.
          </p>
          <AutoRefresh />
        </>
      )}
    </div>
  );
}
