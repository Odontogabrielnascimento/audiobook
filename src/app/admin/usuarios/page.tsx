import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { formatDate } from "@/lib/config";
import { query } from "@/lib/db";
import { DeleteUserButton } from "./DeleteUserButton";
import { CourtesyControl } from "./CourtesyControl";

export const metadata = { title: "Usuários" };

type Row = {
  id: string; name: string; email: string; role: string; created_at: Date;
  plan: string | null; status: string | null; access_until: Date | null;
  courtesy_until: Date | null; courtesy_note: string | null; hotmart_until: Date | null;
};

// Filtros (os numeros batem com o Dashboard: assinante ativo = pagou e o acesso ainda vale)
const FILTERS = {
  todos: ["Todos", "true"],
  ativos: ["Assinantes ativos", "u.role = 'user' and s.access_until > now()"],
  mensal: ["Mensal", "u.role = 'user' and s.access_until > now() and s.plan = 'monthly'"],
  anual: ["Anual", "u.role = 'user' and s.access_until > now() and s.plan = 'yearly'"],
  cortesia: ["Cortesia", "u.courtesy_until > now()"],
  hotmart: ["Hotmart", "h.access_until > now()"],
  gratuitos: ["Gratuitos", "u.role = 'user' and (s.access_until is null or s.access_until <= now()) and (u.courtesy_until is null or u.courtesy_until <= now()) and (h.access_until is null or h.access_until <= now())"],
} as const;
type FilterKey = keyof typeof FILTERS;

export default async function Usuarios({ searchParams }: { searchParams: Promise<{ q?: string; f?: string }> }) {
  const me = await requireAdmin();
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().slice(0, 100);
  const f: FilterKey = sp.f && sp.f in FILTERS ? (sp.f as FilterKey) : "todos";
  const users = await query<Row>(
    `select u.id, u.name, u.email, u.role, u.created_at, u.courtesy_until, u.courtesy_note, s.plan, s.status, s.access_until, h.access_until as hotmart_until
       from users u left join subscriptions s on s.user_id = u.id
       left join hotmart_access h on h.email = lower(u.email)
      where u.deleted_at is null
        and ($1 = '' or u.name ilike '%' || $1 || '%' or u.email ilike '%' || $1 || '%')
        and ${FILTERS[f][1]}
      order by ${f === "todos" ? "u.created_at desc" : "s.access_until desc nulls last, u.created_at desc"}`,
    [q.replace(/[%_\\]/g, "")],
  );
  const now = new Date();
  const courtesy = (u: Row) => !!u.courtesy_until && u.courtesy_until > now;
  const situation = (u: Row) => {
    if (u.role === "admin") return "Administrador";
    if (u.hotmart_until && u.hotmart_until > now && !(u.access_until && u.access_until > now)) return `Assinante Hotmart · até ${formatDate(u.hotmart_until)}`;
    if (courtesy(u) && !(u.access_until && u.access_until > now)) return `Cortesia até ${formatDate(u.courtesy_until!)}`;
    if (u.access_until && u.access_until > new Date()) return `Assinante ${u.plan === "yearly" ? "anual" : "mensal"}${u.status === "canceled" ? " (cancelada)" : ""} · até ${formatDate(u.access_until)}`;
    return "Conta gratuita";
  };
  return (
    <div className="container-page max-w-4xl py-8">
      <h1 className="mb-2 text-3xl font-semibold">Usuários</h1>
      <p className="mb-6 text-muted">{users.length} {users.length === 1 ? "conta" : "contas"} · {users.filter(courtesy).length} com cortesia. A cortesia libera todo o catálogo de graça pelo prazo escolhido, sem cobrança e sem passar pelo Asaas. Excluir cancela a assinatura e apaga os dados pessoais (LGPD); os pagamentos ficam guardados sem identificação.</p>
      <nav className="mb-3 flex flex-wrap gap-1 text-xs font-semibold">
        {(Object.keys(FILTERS) as FilterKey[]).map((k) => (
          <Link key={k} href={`?f=${k}${q ? `&q=${encodeURIComponent(q)}` : ""}`}
            className={`rounded-full border px-3 py-1.5 ${k === f ? "border-ink bg-ink text-paper" : "border-line text-muted hover:text-ink"}`}>
            {FILTERS[k][0]}
          </Link>
        ))}
      </nav>
      {f !== "todos" && <p className="mb-3 text-sm"><b>{users.length}</b> {users.length === 1 ? "conta" : "contas"} em “{FILTERS[f][0]}”.</p>}
      <form className="mb-4 flex gap-2">
        {f !== "todos" && <input type="hidden" name="f" value={f} />}
        <input name="q" defaultValue={q} className="input" placeholder="Buscar por nome ou e-mail" />
        <button className="btn-ghost shrink-0">Buscar</button>
      </form>
      <ul className="card divide-y divide-line">
        {users.map((u) => (
          <li key={u.id} className="flex flex-wrap items-center gap-3 p-3">
            <div className="min-w-[60%] flex-1 sm:min-w-0">
              <p className="truncate font-semibold">{u.name}</p>
              <p className="truncate text-sm text-muted">{u.email}</p>
            </div>
            <div className="text-right text-xs text-muted">
              <p>{situation(u)}</p>
              {courtesy(u) && u.access_until && u.access_until > now && <p>Cortesia até {formatDate(u.courtesy_until!)}</p>}
              {courtesy(u) && u.courtesy_note && <p className="italic">{u.courtesy_note}</p>}
              <p>desde {formatDate(u.created_at)}</p>
            </div>
            {u.role !== "admin" && <CourtesyControl id={u.id} active={courtesy(u)} />}
            {u.role !== "admin" && u.id !== me.id && <DeleteUserButton id={u.id} label={`${u.name} (${u.email})`} />}
          </li>
        ))}
      </ul>
    </div>
  );
}
