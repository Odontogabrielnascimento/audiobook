import { getCurrentUser } from "@/lib/auth";
import { query } from "@/lib/db";

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return new Response(null, { status: 401 });
  const body = await req.json().catch(() => null);
  const { bookId, chapterId, position, session, listened } = body ?? {};
  const uuid = /^[0-9a-f-]{36}$/;
  if (!uuid.test(String(bookId)) || !uuid.test(String(chapterId)) || !Number.isFinite(position)) {
    return new Response(null, { status: 400 });
  }
  await query(
    `insert into progress (user_id, book_id, chapter_id, position_seconds, updated_at)
     select $1, c.book_id, c.id, $4, now() from chapters c where c.id = $3 and c.book_id = $2
     on conflict (user_id, book_id) do update set
       chapter_id = excluded.chapter_id, position_seconds = excluded.position_seconds, updated_at = now()`,
    [user.id, bookId, chapterId, Math.max(0, Math.floor(position))],
  );
  // Tempo efetivamente ouvido nesta sessao (estatisticas). Administradores nao entram na conta.
  const delta = Math.floor(Number(listened));
  if (user.role !== "admin" && uuid.test(String(session)) && delta > 0) {
    await query(
      `insert into listen_sessions (id, user_id, book_id, seconds)
       select $1, $2, id, $4 from books where id = $3
       on conflict (id) do update set seconds = listen_sessions.seconds + excluded.seconds, updated_at = now()
        where listen_sessions.user_id = excluded.user_id and listen_sessions.book_id = excluded.book_id`,
      [session, user.id, bookId, Math.min(delta, 180)],
    );
  }
  return new Response(null, { status: 204 });
}
