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
  courtesy_until: Date | null; courtesy_note: string | null;
};

export default async function Usuarios({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const me = await requireAdmin();
  const q = ((await searchParams).q ?? "").trim().slice(0, 100);
  const users = await query<Row>(
    `select u.id, u.name, u.email, u.role, u.created_at, u.courtesy_until, u.courtesy_note, s.plan, s.status, s.access_until
       from users u left join subscriptions s on s.user_id = u.id
      where u.deleted_at is null
        and ($1 = '' or u.name ilike '%' || $1 || '%' or u.email ilike '%' || $1 || '%')
      order by u.created_at desc`,
    [q.replace(/[%_\\]/g, "")],
  );
  const now = new Date();
  const courtesy = (u: Row) => !!u.courtesy_until && u.courtesy_until > now;
  const situation = (u: Row) => {
    if (u.role === "admin") return "Administrador";
    if (courtesy(u) && !(u.access_until && u.access_until > now)) return `Cortesia até ${formatDate(u.courtesy_until!)}`;
    if (u.access_until && u.access_until > new Date()) return `Assinante ${u.plan === "yearly" ? "anual" : "mensal"}${u.status === "canceled" ? " (cancelada)" : ""}`;
    return "Conta gratuita";
  };
  return (
    <div className="container-page max-w-4xl py-8">
      <Link href="/admin" className="text-sm text-accent underline">← Painel</Link>
      <h1 className="mb-2 mt-4 text-3xl font-semibold">Usuários</h1>
      <p className="mb-6 text-muted">{users.length} contas · {users.filter(courtesy).length} com cortesia. A cortesia libera todo o catálogo de graça pelo prazo escolhido, sem cobrança e sem passar pelo Asaas. Excluir cancela a assinatura e apaga os dados pessoais (LGPD); os pagamentos ficam guardados sem identificação.</p>
      <form className="mb-4 flex gap-2">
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
