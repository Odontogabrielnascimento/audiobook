import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { MigrationPanel } from "./MigrationPanel";

export const metadata = { title: "Migração do armazenamento" };

export default async function Migracao() {
  await requireAdmin();
  return (
    <div className="container-page max-w-2xl py-8">
      <Link href="/admin" className="text-sm text-accent underline">← Painel</Link>
      <h1 className="mb-2 mt-4 text-3xl font-semibold">Migração do armazenamento</h1>
      <p className="mb-6 text-muted">
        Copia áudios, capas e banner do armazenamento atual (variáveis <code>S3_*</code>) para o novo (variáveis{" "}
        <code>NEW_S3_*</code>). O app continua usando o atual até você trocar as variáveis na Vercel.
      </p>
      <MigrationPanel />
    </div>
  );
}
