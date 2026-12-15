// Botao "Adquira o livro fisico ou o PDF": abre o WhatsApp em nova aba, sem interromper o player
export function AuthorWhatsApp({ phone, author, bookTitle }: { phone: string; author: string; bookTitle: string }) {
  const digits = phone.replace(/\D/g, "");
  const text = `Olá! Estou ouvindo "${bookTitle}" no Sarça Play e quero adquirir o livro físico ou o PDF.`;
  const href = `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="group mt-4 flex w-full max-w-sm items-center gap-3 rounded-2xl border border-accent/30 bg-surface/60 p-3 pr-4 backdrop-blur transition hover:border-accent hover:bg-surface-2"
    >
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-accent-ink"
        style={{ background: "linear-gradient(135deg, var(--accent), var(--flame))" }} aria-hidden>
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3.5 20.5l1.3-4.2A8.5 8.5 0 1 1 8 19.4z" />
          <path d="M9 8.6c.2-.5.6-.6.9-.6h.4c.2 0 .4.1.5.4l.7 1.6c.1.2 0 .5-.1.7l-.5.6c-.1.1-.1.3 0 .5.6 1.1 1.5 2 2.6 2.6.2.1.4.1.5 0l.6-.5c.2-.2.5-.2.7-.1l1.6.7c.3.1.4.3.4.5v.4c0 .3-.1.7-.6.9-.6.3-1.7.5-3.3-.3a9.5 9.5 0 0 1-4.1-4.1c-.8-1.6-.6-2.7-.3-3.3z" fill="currentColor" stroke="none" />
        </svg>
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold">Adquira o livro físico ou o PDF</span>
        <span className="block truncate text-xs text-muted">Diretamente com o autor, pelo WhatsApp</span>
      </span>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="shrink-0 text-accent transition group-hover:translate-x-0.5" aria-hidden>
        <path d="M7 17 17 7M9 7h8v8" />
      </svg>
    </a>
  );
}
