import { SaleLink } from "./SaleLink";
// Botoes de compra do livro fisico ou PDF, ligados por livro no Admin.
// Abrem em nova aba, para o player continuar tocando.

const card =
  "group flex w-full max-w-sm items-center gap-3 rounded-2xl border border-accent/30 bg-surface/60 p-3 pr-4 backdrop-blur transition hover:border-accent hover:bg-surface-2";

function Badge({ children }: { children: React.ReactNode }) {
  return (
    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-accent-ink"
      style={{ background: "linear-gradient(135deg, var(--accent), var(--flame))" }} aria-hidden>
      {children}
    </span>
  );
}

function Arrow() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"
      className="shrink-0 text-accent transition group-hover:translate-x-0.5" aria-hidden>
      <path d="M7 17 17 7M9 7h8v8" />
    </svg>
  );
}

function host(url: string) {
  try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return ""; }
}

export function BuyButtons({ bookId, authorWhatsapp, courseWhatsapp, storeUrl, bookTitle }: {
  bookId: string;
  authorWhatsapp: string | null; // so digitos, com o codigo do pais
  courseWhatsapp: string | null; // apostila do curso, mesmo numero do autor
  storeUrl: string | null;
  bookTitle: string;
}) {
  if (!authorWhatsapp && !courseWhatsapp && !storeUrl) return null;
  const text = `Olá! Estou ouvindo "${bookTitle}" no Sarça Play e quero adquirir o livro físico ou o PDF.`;
  const courseText = `Olá! Estou ouvindo "${bookTitle}" no Sarça Play e quero adquirir a apostila do curso.`;
  return (
    <div className="mt-4 flex flex-col gap-2.5">
      {storeUrl && (
        <SaleLink bookId={bookId} kind="store" href={storeUrl} className={card}>
          <Badge>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
              <path d="M5 8h14l-1.2 11.1a2 2 0 0 1-2 1.9H8.2a2 2 0 0 1-2-1.9z" /><path d="M9 10V7a3 3 0 0 1 6 0v3" />
            </svg>
          </Badge>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold">Adquira o livro físico ou o PDF</span>
            <span className="block truncate text-xs text-muted">Clique aqui{host(storeUrl) ? ` · ${host(storeUrl)}` : ""}</span>
          </span>
          <Arrow />
        </SaleLink>
      )}
      {authorWhatsapp && (
        <SaleLink bookId={bookId} kind="author" href={`https://wa.me/${authorWhatsapp}?text=${encodeURIComponent(text)}`} className={card}>
          <Badge>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3.5 20.5l1.3-4.2A8.5 8.5 0 1 1 8 19.4z" />
              <path d="M9 8.6c.2-.5.6-.6.9-.6h.4c.2 0 .4.1.5.4l.7 1.6c.1.2 0 .5-.1.7l-.5.6c-.1.1-.1.3 0 .5.6 1.1 1.5 2 2.6 2.6.2.1.4.1.5 0l.6-.5c.2-.2.5-.2.7-.1l1.6.7c.3.1.4.3.4.5v.4c0 .3-.1.7-.6.9-.6.3-1.7.5-3.3-.3a9.5 9.5 0 0 1-4.1-4.1c-.8-1.6-.6-2.7-.3-3.3z" fill="currentColor" stroke="none" />
            </svg>
          </Badge>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold">Adquira o livro físico ou o PDF</span>
            <span className="block truncate text-xs text-muted">Diretamente com o autor, pelo WhatsApp</span>
          </span>
          <Arrow />
        </SaleLink>
      )}
      {courseWhatsapp && (
        <SaleLink bookId={bookId} kind="course" href={`https://wa.me/${courseWhatsapp}?text=${encodeURIComponent(courseText)}`} className={card}>
          <Badge>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3.5 20.5l1.3-4.2A8.5 8.5 0 1 1 8 19.4z" />
              <path d="M9 8.6c.2-.5.6-.6.9-.6h.4c.2 0 .4.1.5.4l.7 1.6c.1.2 0 .5-.1.7l-.5.6c-.1.1-.1.3 0 .5.6 1.1 1.5 2 2.6 2.6.2.1.4.1.5 0l.6-.5c.2-.2.5-.2.7-.1l1.6.7c.3.1.4.3.4.5v.4c0 .3-.1.7-.6.9-.6.3-1.7.5-3.3-.3a9.5 9.5 0 0 1-4.1-4.1c-.8-1.6-.6-2.7-.3-3.3z" fill="currentColor" stroke="none" />
            </svg>
          </Badge>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold">Adquira a apostila do curso</span>
            <span className="block truncate text-xs text-muted">Diretamente com o autor, pelo WhatsApp</span>
          </span>
          <Arrow />
        </SaleLink>
      )}
    </div>
  );
}
