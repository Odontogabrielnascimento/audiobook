"use client";

// Link de venda que registra o clique (para o dashboard) sem atrasar a abertura
export function SaleLink({ bookId, kind, href, className, children }: {
  bookId: string; kind: "store" | "author" | "course"; href: string; className: string; children: React.ReactNode;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={className}
      onClick={() => {
        try {
          const body = new Blob([JSON.stringify({ bookId, kind })], { type: "application/json" });
          if (!navigator.sendBeacon?.("/api/venda", body)) {
            fetch("/api/venda", { method: "POST", body, keepalive: true }).catch(() => {});
          }
        } catch {}
      }}
    >
      {children}
    </a>
  );
}
