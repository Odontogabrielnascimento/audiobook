import "server-only";
import { query, queryOne } from "./db";

export type Review = { user_id: string; book_id: string; stars: number; comment: string; name: string; updated_at: Date; title: string; slug: string; kind: string; hidden: boolean };

// Nome publico: primeiro nome e inicial do ultimo ("Maria S."), nunca e-mail
export function publicName(full: string | null) {
  const parts = (full ?? "").trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "Assinante";
  return parts.length > 1 ? `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.` : parts[0];
}

const SELECT = `select r.user_id, r.book_id, r.stars, r.comment, r.updated_at, r.hidden, u.name, b.title, b.slug, b.kind
  from ratings r join users u on u.id = r.user_id and u.deleted_at is null
  join books b on b.id = r.book_id`;

async function withNames(rows: Review[]) {
  return rows.map((r) => ({ ...r, name: publicName(r.name) }));
}

// Comentarios visiveis de um livro ou serie, do mais recente
export async function bookReviews(bookId: string, limit = 30) {
  return withNames(await query<Review>(
    `${SELECT} where r.book_id = $1 and r.comment is not null and not r.hidden order by r.updated_at desc limit $2`,
    [bookId, limit],
  ));
}

// Para a vitrine (pagina inicial e apresentacao): comentarios recentes de 4 ou 5 estrelas, de titulos publicados
export async function featuredReviews(limit = 12) {
  return withNames(await query<Review>(
    `${SELECT} where r.comment is not null and not r.hidden and r.stars >= 4 and b.published
      and length(r.comment) >= 15 order by r.updated_at desc limit $1`,
    [limit],
  ));
}

export async function myReview(userId: string, bookId: string) {
  return queryOne<{ stars: number; comment: string | null }>(
    "select stars, comment from ratings where user_id = $1 and book_id = $2", [userId, bookId]);
}

// Admin: todos os comentarios, inclusive ocultos
export async function allReviews(limit = 200) {
  return query<Review>(`${SELECT} where r.comment is not null order by r.updated_at desc limit $1`, [limit]);
}
