import { getCurrentUser } from "@/lib/auth";
import { query } from "@/lib/db";
import { clientIp, recordAttempt, tooMany } from "@/lib/ratelimit";

// Registra o clique num botao de venda do livro (loja, autor ou apostila)
export async function POST(req: Request) {
  const { bookId, kind } = (await req.json().catch(() => ({}))) as { bookId?: string; kind?: string };
  if (!/^[0-9a-f-]{36}$/.test(String(bookId)) || !["store", "author", "course"].includes(String(kind))) {
    return new Response(null, { status: 400 });
  }
  const user = await getCurrentUser();
  if (user?.role === "admin") return new Response(null, { status: 204 });
  // No maximo 1 clique contado por livro e botao, por rede, a cada 10 minutos
  const key = `${await clientIp()}:${bookId}:${kind}`;
  if (await tooMany("sale-click", key, 1, 10)) return new Response(null, { status: 204 });
  await recordAttempt("sale-click", key);
  await query(
    "insert into sale_clicks (book_id, kind, user_id) select id, $2, $3 from books where id = $1",
    [bookId, kind, user?.id ?? null],
  );
  return new Response(null, { status: 204 });
}
