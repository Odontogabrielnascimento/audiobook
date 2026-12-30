"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { getBookById, listChapters, slugify } from "@/lib/catalog";
import { pool, query, queryOne } from "@/lib/db";
import { deleteFile, isSafeKey } from "@/lib/storage";
import { getSetting, setSetting } from "@/lib/settings";
import { deleteAccount } from "@/lib/accounts";
import { normalizePhone, type CountryId } from "@/lib/phone";

export type BookFormState = { error?: string; ok?: boolean } | undefined;

function readBook(form: FormData) {
  return {
    title: String(form.get("title") || "").trim(),
    author: String(form.get("author") || "").trim(),
    narrator: String(form.get("narrator") || "").trim() || null,
    description: String(form.get("description") || "").trim(),
  };
}

async function uniqueSlug(title: string, ignoreId?: string, table: "books" | "categories" | "series" = "books") {
  const base = slugify(title);
  let slug = base;
  for (let i = 2; ; i++) {
    const hit = await queryOne<{ id: string }>(`select id from ${table} where slug = $1`, [slug]);
    if (!hit || hit.id === ignoreId) return slug;
    slug = `${base}-${i}`;
  }
}

const UUID = /^[0-9a-f-]{36}$/;

// Botoes de compra do livro fisico ou PDF (cada um ligado separadamente)
function readSale(form: FormData) {
  const authorSale = form.get("author_sale") === "on";
  const courseSale = form.get("course_sale") === "on";
  const needsPhone = authorSale || courseSale;
  const country = String(form.get("author_country") || "br") as CountryId;
  const parsed = normalizePhone(country, String(form.get("author_whatsapp") || ""));
  // Com a venda pelo autor desligada, um numero invalido nao impede salvar o resto (so e descartado)
  if ("error" in parsed && needsPhone) return { error: `WhatsApp do autor: ${parsed.error}` };
  const phone = "phone" in parsed ? parsed.phone : "";
  let url = String(form.get("store_url") || "").trim();
  if (url && !/^https?:\/\//i.test(url)) url = "https://" + url;
  const storeSale = form.get("store_sale") === "on";

  if (needsPhone && !phone) return { error: "Para ligar a venda com o autor, informe o WhatsApp dele." };
  if (url) {
    try {
      const u = new URL(url);
      if (!u.hostname.includes(".")) throw new Error();
    } catch {
      return { error: "Link da loja inválido. Cole o endereço completo da página do livro." };
    }
  }
  if (storeSale && !url) return { error: "Para ligar a venda pela loja, cole o link da página do livro." };
  return { authorSale, courseSale, phone: phone || null, storeSale, url: url || null };
}

async function saveSale(bookId: string, sale: Exclude<ReturnType<typeof readSale>, { error: string }>) {
  await query(
    "update books set author_sale = $2, author_whatsapp = $3, store_sale = $4, store_url = $5, course_sale = $6 where id = $1",
    [bookId, sale.authorSale, sale.phone, sale.storeSale, sale.url, sale.courseSale],
  );
}

// Grava categorias e serie do livro a partir do formulario
async function saveTaxonomy(bookId: string, form: FormData) {
  const categoryIds = form.getAll("categories").map(String).filter((id) => UUID.test(id));
  await query("delete from book_categories where book_id = $1", [bookId]);
  if (categoryIds.length) {
    await query(
      `insert into book_categories (book_id, category_id)
       select $1, id from categories where id = any($2::uuid[]) on conflict do nothing`,
      [bookId, categoryIds],
    );
  }

  let seriesId: string | null = String(form.get("series_id") || "");
  const newSeries = String(form.get("series_new") || "").trim();
  if (seriesId === "new" && newSeries) {
    const [row] = await query<{ id: string }>(
      "insert into series (slug, name) values ($1, $2) returning id",
      [await uniqueSlug(newSeries, undefined, "series"), newSeries],
    );
    seriesId = row.id;
  } else if (!UUID.test(seriesId)) {
    seriesId = null;
  }
  const access = String(form.get("access") || "subscribers");
  await query("update books set featured = $2, access = $3 where id = $1", [
    bookId,
    form.get("featured") === "on",
    ["subscribers", "sample", "free"].includes(access) ? access : "subscribers",
  ]);

  if (form.has("video_format")) {
    const fmt = String(form.get("video_format"));
    await query("update books set video_format = $2 where id = $1", [bookId, fmt === "movie" || fmt === "series" ? fmt : null]);
  }
  const pos = Number(form.get("series_position"));
  const label = String(form.get("season_label") ?? "").trim().slice(0, 80);
  await query("update books set series_id = $2, series_position = $3, season_label = $4 where id = $1", [
    bookId,
    seriesId,
    seriesId && Number.isInteger(pos) && pos > 0 ? pos : null,
    seriesId && label ? label : null,
  ]);
  // Remove series que ficaram sem livros
  await query("delete from series s where not exists (select 1 from books b where b.series_id = s.id)");
}

export async function createBook(_: BookFormState, form: FormData): Promise<BookFormState> {
  await requireAdmin();
  const b = readBook(form);
  const isVideo = form.get("kind") === "video";
  if (!b.title || (!b.author && !isVideo)) return { error: isVideo ? "O título é obrigatório." : "Título e autor são obrigatórios." };
  const sale = readSale(form);
  if ("error" in sale) return { error: sale.error };
  const [row] = await query<{ id: string }>(
    `insert into books (slug, title, author, narrator, description, kind) values ($1, $2, $3, $4, $5, $6) returning id`,
    [await uniqueSlug(b.title), b.title, b.author, b.narrator, b.description, form.get("kind") === "video" ? "video" : "audio"],
  );
  await saveTaxonomy(row.id, form);
  await saveSale(row.id, sale);
  redirect(`/admin/livros/${row.id}`);
}

export async function updateBook(bookId: string, _: BookFormState, form: FormData): Promise<BookFormState> {
  await requireAdmin();
  const b = readBook(form);
  const isVideo = form.get("kind") === "video";
  if (!b.title || (!b.author && !isVideo)) return { error: isVideo ? "O título é obrigatório." : "Título e autor são obrigatórios." };
  const sale = readSale(form);
  if ("error" in sale) return { error: sale.error };
  await query(
    `update books set title = $2, author = $3, narrator = $4, description = $5 where id = $1`,
    [bookId, b.title, b.author, b.narrator, b.description],
  );
  await saveTaxonomy(bookId, form);
  await saveSale(bookId, sale);
  revalidatePath(`/admin/livros/${bookId}`); revalidatePath("/admin");
  return { ok: true };
}

export async function setCover(bookId: string, key: string) {
  await requireAdmin();
  if (!isSafeKey(key) || !key.startsWith("covers/")) throw new Error("Chave inválida");
  const old = await queryOne<{ cover_key: string | null }>("select cover_key from books where id = $1", [bookId]);
  await query("update books set cover_key = $2 where id = $1", [bookId, key]);
  if (old?.cover_key && old.cover_key !== key) await deleteFile(old.cover_key);
  revalidatePath(`/admin/livros/${bookId}`); revalidatePath("/admin");
}

export async function togglePublished(bookId: string) {
  await requireAdmin();
  // Nao publica sem autor ou produtora (o cadastro rapido de video deixa em branco)
  await query("update books set published = not published where id = $1 and (published or author <> '')", [bookId]);
  revalidatePath(`/admin/livros/${bookId}`);
  revalidatePath("/admin");
}

export async function deleteBook(bookId: string) {
  await requireAdmin();
  const book = await getBookById(bookId);
  if (!book) redirect("/admin");
  const chapters = await listChapters(bookId);
  await query("delete from books where id = $1", [bookId]);
  await Promise.all([deleteFile(book.cover_key), ...chapters.filter((c) => c.audio_key).map((c) => deleteFile(c.audio_key))]);
  redirect("/admin");
}

export async function addChapter(bookId: string, input: { title: string; key: string; duration: number }) {
  await requireAdmin();
  if (!isSafeKey(input.key) || !input.key.startsWith("audio/")) throw new Error("Chave inválida");
  await query(
    `insert into chapters (book_id, position, title, audio_key, duration_seconds)
     values ($1, coalesce((select max(position) + 1 from chapters where book_id = $1), 1), $2, $3, $4)`,
    [bookId, input.title.trim() || "Faixa", input.key, Math.round(input.duration) || 0],
  );
  revalidatePath(`/admin/livros/${bookId}`);
  revalidatePath("/admin");
}

// Faixa que ficou com duracao 0 no envio: grava a duracao lida depois (so corrige quem esta em 0)
export async function fixChapterDuration(chapterId: string, seconds: number) {
  await requireAdmin();
  const s = Math.round(Number(seconds));
  if (!Number.isFinite(s) || s <= 0 || s > 60 * 60 * 30) return;
  const row = await queryOne<{ book_id: string }>(
    "update chapters set duration_seconds = $2 where id = $1 and duration_seconds = 0 returning book_id",
    [chapterId, s],
  );
  if (row) { revalidatePath(`/admin/livros/${row.book_id}`); revalidatePath("/admin"); }
}

export async function renameChapter(chapterId: string, title: string) {
  await requireAdmin();
  const row = await queryOne<{ book_id: string }>(
    "update chapters set title = $2 where id = $1 returning book_id",
    [chapterId, title.trim() || "Faixa"],
  );
  if (row) revalidatePath(`/admin/livros/${row.book_id}`); revalidatePath("/admin");
}

export async function moveChapter(chapterId: string, direction: -1 | 1) {
  await requireAdmin();
  const ch = await queryOne<{ book_id: string }>("select book_id from chapters where id = $1", [chapterId]);
  if (!ch) return;
  const list = await listChapters(ch.book_id);
  const i = list.findIndex((c) => c.id === chapterId);
  const j = i + direction;
  if (i < 0 || j < 0 || j >= list.length) return;
  [list[i], list[j]] = [list[j], list[i]];
  const client = await pool.connect();
  try {
    await client.query("begin");
    for (let k = 0; k < list.length; k++) {
      await client.query("update chapters set position = $2 where id = $1", [list[k].id, k + 1]);
    }
    await client.query("commit");
  } catch (e) {
    await client.query("rollback");
    throw e;
  } finally {
    client.release();
  }
  revalidatePath(`/admin/livros/${ch.book_id}`); revalidatePath("/admin");
}

export async function deleteChapter(chapterId: string) {
  await requireAdmin();
  const row = await queryOne<{ book_id: string; audio_key: string }>(
    "delete from chapters where id = $1 returning book_id, audio_key",
    [chapterId],
  );
  if (!row) return;
  if (row.audio_key) await deleteFile(row.audio_key);
  revalidatePath(`/admin/livros/${row.book_id}`); revalidatePath("/admin");
}

// ---- Categorias ----

export async function createCategory(form: FormData) {
  await requireAdmin();
  const name = String(form.get("name") || "").trim().slice(0, 60);
  const kind = form.get("kind") === "video" ? "video" : "audio";
  if (!name) return;
  await query(
    `insert into categories (slug, name, position, kind)
     values ($1, $2, coalesce((select max(position) + 1 from categories), 1), $3)`,
    [await uniqueSlug(name, undefined, "categories"), name, kind],
  );
  revalidatePath("/admin/categorias");
}

export async function renameCategory(id: string, name: string) {
  await requireAdmin();
  const n = name.trim().slice(0, 60);
  if (!UUID.test(id) || !n) return;
  await query("update categories set name = $2 where id = $1", [id, n]);
  revalidatePath("/admin/categorias");
}

export async function moveCategory(id: string, direction: -1 | 1) {
  await requireAdmin();
  // Ordena so entre as categorias do mesmo tipo (audiolivros ou videos)
  const list = await query<{ id: string }>(
    "select id from categories where kind = (select kind from categories where id = $1) order by position, name", [id]);
  const i = list.findIndex((c) => c.id === id);
  const j = i + direction;
  if (i < 0 || j < 0 || j >= list.length) return;
  [list[i], list[j]] = [list[j], list[i]];
  await query(
    "update categories c set position = v.pos from unnest($1::uuid[]) with ordinality as v(id, pos) where c.id = v.id",
    [list.map((c) => c.id)],
  );
  revalidatePath("/admin/categorias");
}

export async function deleteCategory(id: string) {
  await requireAdmin();
  if (!UUID.test(id)) return;
  await query("delete from categories where id = $1", [id]);
  revalidatePath("/admin/categorias");
}

// ---- Aparencia ----

export async function setHeroImage(key: string | null) {
  await requireAdmin();
  if (key !== null && (!isSafeKey(key) || !key.startsWith("covers/"))) throw new Error("Chave inválida");
  const old = await getSetting("hero_key");
  await setSetting("hero_key", key);
  if (old && old !== key) await deleteFile(old);
  revalidatePath("/", "layout");
}

// ---- Planos ----

export type OfferFormState = { error?: string; ok?: boolean } | undefined;

export async function saveAnnualOffer(_: OfferFormState, form: FormData): Promise<OfferFormState> {
  await requireAdmin();
  const enabled = form.get("enabled") === "on";
  const price = Number(String(form.get("price") || "").replace(",", "."));
  const until = String(form.get("until") || "").trim();
  if (!Number.isFinite(price) || price <= 0) return { error: "Informe um valor válido para o plano anual." };
  if (until && !/^\d{4}-\d{2}-\d{2}$/.test(until)) return { error: "Data inválida." };
  if (enabled && !until) return { error: "Para dizer que a oferta é por tempo limitado, defina a data de encerramento." };
  await setSetting("annual_offer_enabled", enabled ? "1" : "0");
  await setSetting("annual_price", price.toFixed(2));
  await setSetting("annual_offer_until", until || null);
  revalidatePath("/", "layout");
  return { ok: true };
}

// ---- Usuarios ----

export async function adminDeleteUser(userId: string) {
  const me = await requireAdmin();
  if (!UUID.test(userId) || userId === me.id) return { error: "Operação inválida." };
  const target = await queryOne<{ role: string }>("select role from users where id = $1 and deleted_at is null", [userId]);
  if (!target) return { error: "Conta não encontrada." };
  if (target.role === "admin") return { error: "Contas de administrador não podem ser excluídas por aqui." };
  try {
    await deleteAccount(userId);
  } catch (e) {
    console.error(e);
    return { error: "Não foi possível cancelar a assinatura no Asaas agora. Tente de novo." };
  }
  revalidatePath("/admin/usuarios");
  return { ok: true };
}

// ---- Cortesia (acesso gratis por um prazo) ----

export async function adminSetCourtesy(userId: string, period: string, note: string) {
  await requireAdmin();
  if (!UUID.test(userId)) return { error: "Operação inválida." };
  const intervals: Record<string, string> = { "7d": "7 days", "30d": "30 days", "3m": "3 months", "6m": "6 months", "1y": "1 year" };
  if (period === "remove") {
    await query("update users set courtesy_until = null, courtesy_note = null where id = $1", [userId]);
  } else if (intervals[period]) {
    // Soma ao prazo atual se a cortesia ainda estiver valendo
    await query(
      `update users set courtesy_until = greatest(coalesce(courtesy_until, now()), now()) + $2::interval,
              courtesy_note = nullif($3, '')
        where id = $1 and deleted_at is null`,
      [userId, intervals[period], note.trim().slice(0, 200)],
    );
  } else {
    return { error: "Prazo inválido." };
  }
  revalidatePath("/admin/usuarios");
  return { ok: true };
}

// ---- Cupons ----

export type CouponFormState = { error?: string; ok?: boolean } | undefined;

export async function createCoupon(_: CouponFormState, form: FormData): Promise<CouponFormState> {
  await requireAdmin();
  const { normalizeCode } = await import("@/lib/coupons");
  const code = normalizeCode(String(form.get("code") || ""));
  const kind = form.get("kind") === "fixed" ? "fixed" : "percent";
  const amount = Number(String(form.get("amount") || "").replace(",", "."));
  const plans = ["monthly", "yearly"].includes(String(form.get("plans"))) ? String(form.get("plans")) : "all";
  const duration = form.get("duration") === "forever" ? "forever" : "first";
  const validUntil = String(form.get("valid_until") || "") || null;
  const maxUsesRaw = String(form.get("max_uses") || "").trim();
  const maxUses = maxUsesRaw ? Number(maxUsesRaw) : null;

  if (!/^[A-Z0-9_-]{3,30}$/.test(code)) return { error: "Código: de 3 a 30 letras, números, - ou _ (sem espaço nem acento)." };
  if (!(amount > 0)) return { error: "Informe o valor do desconto." };
  if (kind === "percent" && amount >= 100) return { error: "Desconto de 100% não é aceito. Para dar acesso grátis, use a cortesia em Usuários." };
  if (kind === "fixed" && amount > 1000) return { error: "Valor de desconto alto demais." };
  if (validUntil && !/^\d{4}-\d{2}-\d{2}$/.test(validUntil)) return { error: "Data inválida." };
  if (maxUses !== null && !(Number.isInteger(maxUses) && maxUses > 0)) return { error: "Limite de usos: um número inteiro maior que zero, ou deixe vazio." };

  try {
    await query(
      `insert into coupons (code, kind, amount, plans, duration, valid_until, max_uses)
       values ($1, $2, $3, $4, $5, $6, $7)`,
      [code, kind, amount, plans, duration, validUntil, maxUses],
    );
  } catch (e) {
    if ((e as { code?: string }).code === "23505") return { error: "Já existe um cupom com esse código." };
    throw e;
  }
  revalidatePath("/admin/cupons");
  return { ok: true };
}

export async function toggleCoupon(id: string, active: boolean) {
  await requireAdmin();
  if (!UUID.test(id)) return;
  await query("update coupons set active = $2 where id = $1", [id, active]);
  revalidatePath("/admin/cupons");
}

export async function deleteCoupon(id: string) {
  await requireAdmin();
  if (!UUID.test(id)) return { error: "Operação inválida." };
  const used = await queryOne<{ n: number }>("select count(*)::int as n from coupon_redemptions where coupon_id = $1", [id]);
  if (used && used.n > 0) return { error: "Este cupom já foi usado. Desative em vez de excluir, para manter o histórico." };
  await query("delete from coupons where id = $1", [id]);
  revalidatePath("/admin/cupons");
  return { ok: true };
}

// ===== Hotmart =====
export async function saveHotmart(_: { ok?: string; error?: string } | null, form: FormData) {
  await requireAdmin();
  const token = String(form.get("hottok") || "").trim();
  const products = String(form.get("products") || "").split(/[,\s]+/).map((s) => s.trim()).filter(Boolean);
  if (token) {
    if (token.length < 10 || token.length > 200 || /\s/.test(token)) return { error: "Esse Hottok não parece certo. Copie de novo da tela de Webhook da Hotmart." };
    await setSetting("hotmart_hottok", token);
  }
  if (products.some((p) => !/^\d{1,20}$/.test(p))) return { error: "O ID do produto é só número (aparece em Produtos, na Hotmart)." };
  await setSetting("hotmart_product_ids", products.length ? products.join(",") : null);
  revalidatePath("/admin/hotmart");
  return { ok: "Salvo." };
}

// ===== Video (Bunny Stream) =====
export async function addVideoChapter(bookId: string, input: { title: string; video: string; duration: string }) {
  await requireAdmin();
  const { VIDEO_ID_RE } = await import("@/lib/video");
  const id = input.video.match(VIDEO_ID_RE)?.[0]?.toLowerCase();
  if (!id) return { error: "Não achei o ID do vídeo. Cole o link do vídeo na Bunny ou o Video ID (formato 1a2b3c4d-...)." };
  const parts = input.duration.trim().split(":").map((n) => Number(n));
  if (!input.duration.trim() || parts.some((n) => !Number.isFinite(n) || n < 0) || parts.length > 3)
    return { error: "Duração no formato mm:ss ou h:mm:ss (ex.: 26:38)." };
  const seconds = parts.reduce((acc, n) => acc * 60 + n, 0);
  await query(
    `insert into chapters (book_id, position, title, audio_key, duration_seconds, video_id)
     values ($1, coalesce((select max(position) + 1 from chapters where book_id = $1), 1), $2, '', $3, $4)`,
    [bookId, input.title.trim() || "Episódio", Math.round(seconds), id],
  );
  revalidatePath(`/admin/livros/${bookId}`);
  revalidatePath("/admin");
  return { ok: true };
}

export async function saveBunny(_: { ok?: string; error?: string } | null, form: FormData) {
  await requireAdmin();
  const lib = String(form.get("library") || "").trim();
  const key = String(form.get("token") || "").trim();
  if (lib && !/^\d{1,12}$/.test(lib)) return { error: "O Library ID é só número (aparece em Stream › API, na Bunny)." };
  await setSetting("bunny_library_id", lib || null);
  const cdn = String(form.get("cdn") || "").trim().replace(/^https?:\/\//i, "").replace(/\/.*$/, "");
  const { CDN_HOST_RE } = await import("@/lib/video");
  if (cdn && !CDN_HOST_RE.test(cdn)) return { error: "O CDN Hostname tem o formato vz-xxxxxxxx-xxx.b-cdn.net (Stream › Sarça Play › API)." };
  await setSetting("bunny_cdn_host", cdn ? cdn.toLowerCase() : null);
  const apiKey = String(form.get("apikey") || "").trim();
  if (apiKey) {
    if (apiKey.length < 16 || apiKey.length > 200 || /\s/.test(apiKey)) return { error: "Essa API key não parece certa. Copie de novo em Stream › Sarça Play › API." };
    await setSetting("bunny_api_key", apiKey);
  }
  if (key) {
    if (key.length < 16 || key.length > 200 || /\s/.test(key)) return { error: "Essa chave não parece certa. Copie de novo da Bunny." };
    await setSetting("bunny_token_key", key);
  }
  revalidatePath("/admin/video");
  return { ok: "Salvo." };
}

// Diagnostico: o servidor pede o player assinado a Bunny (como o navegador do assinante faria) e diz o que ela respondeu
export async function testBunnyVideo(video: string) {
  await requireAdmin();
  const { VIDEO_ID_RE, bunnyConfig, embedUrl } = await import("@/lib/video");
  const id = video.match(VIDEO_ID_RE)?.[0]?.toLowerCase();
  if (!id) return { msg: "Cole o Video ID (código comprido com tracinhos) ou o link do vídeo." };
  const { libraryId, tokenKey } = await bunnyConfig();
  if (!libraryId || !tokenKey) return { msg: "Falta o Library ID ou a chave do token." };
  const url = (await embedUrl(id))!; // o mesmo link que a pagina do episodio gera
  const get = async (referer: string | null) => {
    try {
      const r = await fetch(url, { headers: referer ? { Referer: referer } : {}, redirect: "manual", cache: "no-store" });
      return r.status;
    } catch { return 0; }
  };
  const [withSite, noReferer, bare] = await Promise.all([get("https://www.sarcaplay.com.br/"), get(null), get("https://sarcaplay.com.br/")]);
  const keyShape = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(tokenKey) ? "formato de código com tracinhos" : `${tokenKey.length} caracteres`;
  let msg: string;
  if (withSite === 200) msg = "Funcionou: a Bunny aceitou o token. Se o episódio não abre, recarregue a página dele.";
  else if (withSite === 403 && noReferer === 403) msg = "A Bunny recusou o token (403). A chave salva não é a da biblioteca: copie de novo em Stream › Sarça Play › Security › cartão “Token authentication key” e cole aqui acima.";
  else if (withSite === 403) msg = "Recusado só vindo do site (403): confira em Security › Allowed domains se estão sarcaplay.com.br e www.sarcaplay.com.br, sem espaço nem https://.";
  else if (withSite === 404) msg = "A Bunny não achou esse vídeo nessa biblioteca (404): confira o Video ID e o Library ID.";
  else msg = `A Bunny respondeu ${withSite || "sem resposta"}.`;
  return { msg: `${msg} [www: ${withSite || "—"} · sem www: ${bare || "—"} · sem site: ${noReferer || "—"} · chave: ${keyShape}]`, url };
}

// ===== Envio de video direto para a Bunny =====
// 1) cria o video na Bunny e assina o envio (o navegador manda o arquivo direto para la)
export async function startBunnyUpload(title: string, resumeVideoId: string | null) {
  await requireAdmin();
  const v = await import("@/lib/video");
  try {
    if (resumeVideoId && v.VIDEO_ID_RE.test(resumeVideoId)) {
      const cur = await v.getBunnyVideo(resumeVideoId).catch(() => null);
      if (cur?.status === 0) return { ok: true as const, ...(await v.signBunnyUpload(resumeVideoId)) };
    }
    const id = await v.createBunnyVideo(title.trim().slice(0, 200) || "Vídeo");
    return { ok: true as const, ...(await v.signBunnyUpload(id)) };
  } catch (e) {
    return { ok: false as const, error: e instanceof Error ? e.message : "Erro ao falar com a Bunny" };
  }
}

// 2) arquivo enviado: vira episodio do livro (a duracao chega quando a Bunny terminar de converter)
export async function finishBunnyUpload(bookId: string, title: string, videoId: string) {
  await requireAdmin();
  const { VIDEO_ID_RE } = await import("@/lib/video");
  if (!VIDEO_ID_RE.test(videoId)) return;
  await query(
    `insert into chapters (book_id, position, title, audio_key, duration_seconds, video_id)
     select $1, coalesce((select max(position) + 1 from chapters where book_id = $1), 1), $2, '', 0, $3
     where not exists (select 1 from chapters where book_id = $1 and video_id = $3)`,
    [bookId, title.trim() || "Episódio", videoId.toLowerCase()],
  );
  revalidatePath(`/admin/livros/${bookId}`);
  revalidatePath("/admin");
}

// 3) episodios sem duracao: pergunta a Bunny se ja terminou de converter
export async function refreshVideoDurations(bookId: string) {
  await requireAdmin();
  const { getBunnyVideo } = await import("@/lib/video");
  const rows = await query<{ id: string; video_id: string }>(
    "select id, video_id from chapters where book_id = $1 and video_id is not null and duration_seconds = 0", [bookId],
  );
  const out: Record<string, string> = {};
  let changed = false;
  for (const r of rows) {
    try {
      const v = await getBunnyVideo(r.video_id);
      if (v.status === 4 && v.length > 0) {
        await query("update chapters set duration_seconds = $2 where id = $1 and duration_seconds = 0", [r.id, Math.round(v.length)]);
        changed = true;
      } else out[r.id] = v.status >= 5 ? "erro na Bunny" : `convertendo${v.encodeProgress ? ` ${v.encodeProgress}%` : "…"}`;
    } catch (e) {
      out[r.id] = e instanceof Error ? e.message : "sem resposta da Bunny";
    }
  }
  if (changed) { revalidatePath(`/admin/livros/${bookId}`); revalidatePath("/admin"); }
  return { pending: out, changed };
}

// Cadastro rapido de video: so o titulo; o resto se completa antes de publicar
export async function createVideoQuick(title: string) {
  await requireAdmin();
  const t = title.trim().slice(0, 200);
  if (!t) return { error: "Dê um título para a série." };
  const [row] = await query<{ id: string }>(
    `insert into books (slug, title, author, description, kind) values ($1, $2, '', '', 'video') returning id`,
    [await uniqueSlug(t), t],
  );
  revalidatePath("/admin");
  return { id: row.id };
}

// ===== Ordem dos livros dentro de uma categoria =====
export async function categoryBooksAdmin(categoryId: string) {
  await requireAdmin();
  return query<{ id: string; title: string; author: string; published: boolean; kind: string }>(
    `select b.id, b.title, b.author, b.published, b.kind from book_categories bc join books b on b.id = bc.book_id
      where bc.category_id = $1 order by bc.position nulls first, b.created_at desc`, [categoryId]);
}

export async function moveBookInCategory(categoryId: string, bookId: string, direction: -1 | 1) {
  await requireAdmin();
  if (!UUID.test(categoryId) || !UUID.test(bookId)) return;
  const list = await categoryBooksAdmin(categoryId);
  const i = list.findIndex((b) => b.id === bookId);
  const j = i + direction;
  if (i < 0 || j < 0 || j >= list.length) return;
  [list[i], list[j]] = [list[j], list[i]];
  await query(
    `update book_categories bc set position = v.pos from unnest($2::uuid[]) with ordinality as v(id, pos)
      where bc.category_id = $1 and bc.book_id = v.id`,
    [categoryId, list.map((b) => b.id)],
  );
  revalidatePath(`/admin/categorias/${categoryId}`);
  revalidatePath("/", "layout");
}

export async function resetCategoryOrder(categoryId: string) {
  await requireAdmin();
  if (!UUID.test(categoryId)) return;
  await query("update book_categories set position = null where category_id = $1", [categoryId]);
  revalidatePath(`/admin/categorias/${categoryId}`);
  revalidatePath("/", "layout");
}

// Capa da serie = miniatura do 1o episodio, puxada da Bunny e guardada como capa normal
export async function coverFromFirstEpisode(bookId: string) {
  await requireAdmin();
  const { bunnyCdnHost, thumbUrl } = await import("@/lib/video");
  const host = await bunnyCdnHost();
  if (!host) return { error: "Falta o CDN Hostname em Admin › Aparência › Vídeo." };
  const ch = await queryOne<{ video_id: string }>(
    "select video_id from chapters where book_id = $1 and video_id is not null order by position, created_at limit 1", [bookId]);
  if (!ch) return { error: "Esta série ainda não tem episódios." };
  // A biblioteca so entrega arquivos para o site do Sarca, por isso o Referer
  const r = await fetch(thumbUrl(host, ch.video_id), { headers: { Referer: "https://www.sarcaplay.com.br/" }, cache: "no-store" })
    .catch(() => null);
  if (!r) return { error: "Sem resposta da Bunny. Confira o CDN Hostname e tente de novo." };
  const type = r.headers.get("content-type") || "";
  if (!r.ok || !type.startsWith("image/")) {
    return { error: r.status === 404 ? "A Bunny ainda não gerou a miniatura (espere terminar de converter)." : `A Bunny não entregou a imagem (${r.status}).` };
  }
  const bytes = new Uint8Array(await r.arrayBuffer());
  if (bytes.length > 5 * 1024 * 1024) return { error: "Imagem grande demais." };
  const { putFile } = await import("@/lib/storage");
  const key = `covers/${randomUUID()}.jpg`;
  await putFile(key, bytes, "image/jpeg");
  await setCover(bookId, key);
  return { ok: true };
}

// Move um episodio para outra serie/temporada (vai para o fim da lista de la)
export async function moveChapterToBook(chapterId: string, targetBookId: string) {
  await requireAdmin();
  if (!UUID.test(chapterId) || !UUID.test(targetBookId)) return { error: "Destino inválido." };
  const ch = await queryOne<{ book_id: string }>("select book_id from chapters where id = $1", [chapterId]);
  if (!ch) return { error: "Episódio não encontrado." };
  if (ch.book_id === targetBookId) return { error: "Já está nesta série." };
  const target = await queryOne<{ id: string }>("select id from books where id = $1", [targetBookId]);
  if (!target) return { error: "Destino não encontrado." };
  const client = await pool.connect();
  try {
    await client.query("begin");
    await client.query(
      `update chapters set book_id = $2, position = coalesce((select max(position) + 1 from chapters where book_id = $2), 1) where id = $1`,
      [chapterId, targetBookId]);
    // "Continuar" apontando para este episodio na serie antiga deixaria de fazer sentido
    await client.query("delete from progress where chapter_id = $1 and book_id <> $2", [chapterId, targetBookId]);
    // Renumera a serie de origem sem buracos
    await client.query(
      `update chapters c set position = r.n from (select id, row_number() over (order by position, created_at) as n from chapters where book_id = $1) r
        where c.id = r.id`, [ch.book_id]);
    await client.query("commit");
  } catch (e) {
    await client.query("rollback");
    throw e;
  }
  revalidatePath(`/admin/livros/${ch.book_id}`); revalidatePath(`/admin/livros/${targetBookId}`); revalidatePath("/admin");
  return { ok: true };
}

// Liga/desliga a estetica nova para todos (desligada, so administradores veem)
export async function setNewLook(on: boolean) {
  await requireAdmin();
  await setSetting("estetica_nova", on ? "on" : null);
  revalidatePath("/", "layout");
}

// ===== Comentarios: ocultar ou mostrar de novo (nada e apagado) =====
export async function setReviewHidden(userId: string, bookId: string, hidden: boolean) {
  await requireAdmin();
  if (!UUID.test(userId) || !UUID.test(bookId)) return;
  await query("update ratings set hidden = $3 where user_id = $1 and book_id = $2", [userId, bookId, hidden]);
  revalidatePath("/admin/comentarios");
  revalidatePath("/", "layout");
}
