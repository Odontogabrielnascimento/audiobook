import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { formatDate } from "@/lib/config";
import { query } from "@/lib/db";
import { DeleteUserButton } from "./DeleteUserButton";

export const metadata = { title: "Usuários" };

type Row = {
  id: string; name: string; email: string; role: string; created_at: Date;
  plan: string | null; status: string | null; access_until: Date | null;
};

export default async function Usuarios() {
  const me = await requireAdmin();
  const users = await query<Row>(
    `select u.id, u.name, u.email, u.role, u.created_at, s.plan, s.status, s.access_until
       from users u left join subscriptions s on s.user_id = u.id
      where u.deleted_at is null
      order by u.created_at desc`,
  );
  const situation = (u: Row) => {
    if (u.role === "admin") return "Administrador";
    if (u.access_until && u.access_until > new Date()) return `Assinante ${u.plan === "yearly" ? "anual" : "mensal"}${u.status === "canceled" ? " (cancelada)" : ""}`;
    return "Conta gratuita";
  };
  return (
    <div className="container-page max-w-4xl py-8">
      <Link href="/admin" className="text-sm text-accent underline">← Painel</Link>
      <h1 className="mb-2 mt-4 text-3xl font-semibold">Usuários</h1>
      <p className="mb-6 text-muted">{users.length} contas. Excluir cancela a assinatura e apaga os dados pessoais (LGPD); os pagamentos ficam guardados sem identificação.</p>
      <ul className="card divide-y divide-line">
        {users.map((u) => (
          <li key={u.id} className="flex flex-wrap items-center gap-3 p-3">
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold">{u.name}</p>
              <p className="truncate text-sm text-muted">{u.email}</p>
            </div>
            <div className="text-right text-xs text-muted">
              <p>{situation(u)}</p>
              <p>desde {formatDate(u.created_at)}</p>
            </div>
            {u.role !== "admin" && u.id !== me.id && <DeleteUserButton id={u.id} label={`${u.name} (${u.email})`} />}
          </li>
        ))}
      </ul>
    </div>
  );
}
