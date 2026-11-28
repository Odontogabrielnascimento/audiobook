"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

// Atualiza a pagina a cada 4 s por ate 2 minutos, ate o pagamento ser confirmado
export function AutoRefresh() {
  const router = useRouter();
  useEffect(() => {
    let n = 0;
    const id = setInterval(() => {
      n++;
      if (n > 30) return clearInterval(id);
      router.refresh();
    }, 4000);
    return () => clearInterval(id);
  }, [router]);
  return null;
}
