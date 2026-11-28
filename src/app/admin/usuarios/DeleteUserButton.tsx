"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { adminDeleteUser } from "../actions";

export function DeleteUserButton({ id, label }: { id: string; label: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button
      className="btn-danger !px-3 !py-1.5 !text-xs"
      disabled={pending}
      onClick={() => {
        if (!confirm(`Excluir a conta de ${label}? A assinatura é cancelada e os dados pessoais são apagados. Não dá para desfazer.`)) return;
        start(async () => {
          const r = await adminDeleteUser(id);
          if (r?.error) alert(r.error);
          router.refresh();
        });
      }}
    >
      {pending ? "Excluindo…" : "Excluir"}
    </button>
  );
}
