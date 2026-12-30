import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { allReviews } from "@/lib/reviews";
import { setReviewHidden } from "../actions";

export const metadata = { title: "Comentários" };
export const dynamic = "force-dynamic";

// Moderacao: os comentarios entram no ar na hora; aqui o admin oculta ou mostra de novo (nada e apagado)
export default async function Comentarios() {
  await requireAdmin();
  const list = await allReviews();
  return (
    <div className="container-page max-w-4xl py-8">
      <h1 className="mb-2 text-3xl font-semibold">Comentários</h1>
      <p className="mb-6 text-sm text-muted">
        Assinantes avaliam com estrelas e podem escrever um comentário. O comentário aparece na página do título na hora, e os de 4 e 5 estrelas também
        na vitrine “O que dizem os assinantes”. Para tirar um do ar, use Ocultar; dá para mostrar de novo quando quiser. No site, aparece só o primeiro nome e a inicial do sobrenome.
      </p>
      {list.length === 0 ? <p className="card p-6 text-sm text-muted">Nenhum comentário ainda.</p> : (
        <ul className="space-y-3">
          {list.map((r) => (
            <li key={`${r.user_id}-${r.book_id}`} className={`card p-4 ${r.hidden ? "opacity-60" : ""}`}>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="text-sm">
                  <Link href={`/admin/usuarios/${r.user_id}`} className="font-semibold hover:underline">{r.name || "Sem nome"}</Link>
                  <span className="text-muted"> sobre </span>
                  <Link href={`/livro/${r.slug}#avaliacoes`} className="font-semibold text-accent hover:underline">{r.title}</Link>
                  <span className="ml-2 text-warn">{"★".repeat(r.stars)}</span>
                </p>
                <div className="flex items-center gap-3">
                  <span className="text-xs text-muted">{r.updated_at.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" })}</span>
                  {r.hidden && <span className="rounded-full bg-white/10 px-2 py-0.5 text-xs font-bold">Oculto</span>}
                  <form action={setReviewHidden.bind(null, r.user_id, r.book_id, !r.hidden)}>
                    <button className="btn-ghost !px-3 !py-1 text-xs">{r.hidden ? "Mostrar" : "Ocultar"}</button>
                  </form>
                </div>
              </div>
              <p className="mt-2 whitespace-pre-line text-sm">{r.comment}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
