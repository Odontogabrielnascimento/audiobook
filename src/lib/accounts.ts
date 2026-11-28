import "server-only";
import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { cancelSubscription } from "./asaas";
import { query, queryOne } from "./db";

// Exclusao de conta (LGPD): cancela a cobranca, apaga dados de uso e anonimiza o cadastro.
// O historico de pagamentos e mantido sem identificacao pessoal, por obrigacao fiscal.
export async function deleteAccount(userId: string) {
  const sub = await queryOne<{ asaas_subscription_id: string | null; status: string }>(
    "select asaas_subscription_id, status from subscriptions where user_id = $1",
    [userId],
  );
  if (sub?.asaas_subscription_id && sub.status !== "canceled") {
    await cancelSubscription(sub.asaas_subscription_id);
  }
  await query("delete from progress where user_id = $1", [userId]);
  await query("delete from shelf where user_id = $1", [userId]);
  await query("delete from ratings where user_id = $1", [userId]);
  await query("delete from password_resets where user_id = $1", [userId]);
  await query("update subscriptions set status = 'canceled', access_until = now(), updated_at = now() where user_id = $1", [userId]);
  await query(
    `update users set name = 'Conta excluída', email = 'excluida-' || id || '@removido.invalid', cpf = null,
       password_hash = $2, deleted_at = now(), password_changed_at = now()
     where id = $1`,
    [userId, await bcrypt.hash(randomBytes(32).toString("hex"), 10)],
  );
}
