import { SubTabs } from "@/components/admin/SubTabs";
import { requireAdmin } from "@/lib/auth";
import { formatDate } from "@/lib/config";
import { allowedProducts, hottok, listHotmartAccess, recentHotmartEvents } from "@/lib/hotmart";
import { HotmartForm } from "./HotmartForm";

export const metadata = { title: "Hotmart" };
export const dynamic = "force-dynamic";

const STATUS: Record<string, string> = { active: "Ativa", canceled: "Cancelada", delayed: "Pagamento atrasado", refunded: "Estornada" };
const fmtTime = (d: Date) => d.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" });

export default async function Hotmart() {
  await requireAdmin();
  const [token, products, access, events] = await Promise.all([hottok(), allowedProducts(), listHotmartAccess(), recentHotmartEvents()]);
  const now = new Date();
  const active = access.filter((a) => a.access_until && a.access_until > now);
  const url = "https://www.sarcaplay.com.br/api/webhooks/hotmart";

  return (
    <div className="container-page max-w-3xl space-y-6 py-8">
      <SubTabs group="planos" current="/admin/hotmart" />
      <div>
        <h1 className="mb-2 text-3xl font-semibold">Hotmart</h1>
        <p className="text-muted">
          Quem assina pela Hotmart recebe o acesso sozinho: a Hotmart avisa o Sarça Play a cada compra, renovação, cancelamento ou estorno,
          e o acesso é liberado ou cortado pelo e-mail do comprador. A pessoa só precisa entrar no app com o mesmo e-mail da compra
          (se ainda não tiver conta, é só criar com ele).
        </p>
      </div>

      <section className="card space-y-3 p-5">
        <h2 className="text-lg font-semibold">Configuração na Hotmart (uma vez só)</h2>
        <ol className="list-decimal space-y-2 pl-5 text-sm">
          <li>Na Hotmart, abra <b>Ferramentas › Webhook (API e notificações)</b> e cadastre um webhook.</li>
          <li>Em URL, cole: <code className="break-all rounded bg-paper px-1.5 py-0.5">{url}</code></li>
          <li>Versão <b>2.0.0</b>. Escolha o produto do Sarça Play e marque os eventos: compra aprovada, compra completa, cancelada, reembolsada, chargeback, atrasada, expirada, cancelamento de assinatura e troca de plano.</li>
          <li>Copie o <b>Hottok</b> que aparece nessa tela e cole abaixo. Ele prova que o aviso veio mesmo da Hotmart.</li>
          <li>Use o botão de teste da Hotmart: o aviso deve aparecer em “Últimos avisos”, mais abaixo.</li>
        </ol>
        <p className={`text-sm font-semibold ${token ? "text-accent" : "text-warn"}`}>
          {token ? "Hottok configurado." : "Falta o Hottok: enquanto isso, os avisos da Hotmart são recusados."}
          {" "}{products.length ? `Produto(s) aceito(s): ${products.join(", ")}.` : "Nenhum produto definido."}
        </p>
      </section>

      <HotmartForm hasToken={!!token} products={products.join(", ")} />

      <section>
        <h2 className="mb-2 text-lg font-semibold">Assinantes pela Hotmart <span className="text-sm font-normal text-muted">{active.length} com acesso agora</span></h2>
        {access.length === 0 ? <p className="card p-4 text-sm text-muted">Nenhuma compra recebida ainda.</p> : (
          <ul className="card divide-y divide-line text-sm">
            {access.map((a) => (
              <li key={a.email} className="flex flex-wrap items-center justify-between gap-2 p-3">
                <div className="min-w-0">
                  <p className="truncate font-semibold">{a.name || a.email}</p>
                  <p className="truncate text-muted">{a.email}{a.has_account ? "" : " · ainda não criou conta no app"}</p>
                </div>
                <p className="text-right text-xs text-muted">
                  {STATUS[a.status] ?? a.status} · {a.plan === "yearly" ? "anual" : "mensal"}<br />
                  {a.access_until && a.access_until > now ? `acesso até ${formatDate(a.access_until)}` : "sem acesso"}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h2 className="mb-2 text-lg font-semibold">Últimos avisos da Hotmart</h2>
        {events.length === 0 ? <p className="card p-4 text-sm text-muted">Nenhum aviso recebido ainda.</p> : (
          <ul className="card divide-y divide-line text-sm">
            {events.map((e) => (
              <li key={e.id} className="flex flex-wrap justify-between gap-2 p-3">
                <span><b>{e.event}</b> <span className="text-muted">{e.email ?? ""}{e.product_id ? ` · produto ${e.product_id}` : ""}</span><br />{e.result}</span>
                <span className="text-xs text-muted tabular-nums">{fmtTime(e.received_at)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
