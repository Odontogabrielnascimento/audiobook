import { notFound } from "next/navigation";
import { BookGrid } from "@/components/BookCard";
import { CategoryChips } from "@/components/CategoryChips";
import { ALL_SLUG, allBooksAlphabetical, booksInCategory, getCategoryBySlug, listCategories } from "@/lib/catalog";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const slug = (await params).slug;
  if (slug === ALL_SLUG) return { title: "Todos" };
  const c = await getCategoryBySlug(slug);
  return { title: c?.name ?? "Categoria" };
}

export default async function CategoryPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (slug === ALL_SLUG) {
    const [books, categories] = await Promise.all([allBooksAlphabetical(), listCategories({ onlyWithBooks: true, kind: "audio" })]);
    return (
      <div className="container-page space-y-6 py-6">
        <CategoryChips categories={categories} active={slug} />
        <h1 className="text-3xl font-semibold">Todos <span className="text-lg font-normal text-muted">{books.length}</span></h1>
        {books.length === 0 ? <p className="text-muted">Nenhum título ainda.</p> : <BookGrid books={books} />}
      </div>
    );
  }
  const category = await getCategoryBySlug(slug);
  if (!category) notFound();
  // Categoria de video mostra so videos (e as outras categorias de video); de audio, so audiolivros
  const isVideo = category.kind === "video";
  const [all, categories] = await Promise.all([booksInCategory(category.id, 200), listCategories({ onlyWithBooks: true, kind: category.kind })]);
  const books = all.filter((b) => (isVideo ? b.kind === "video" : b.kind !== "video"));

  return (
    <div className="container-page space-y-6 py-6">
      <CategoryChips categories={categories} active={slug} all={!isVideo} />
      <h1 className="text-3xl font-semibold">{category.name}</h1>
      {books.length === 0 ? <p className="text-muted">Nenhum título nesta categoria ainda.</p> : <BookGrid books={books} />}
    </div>
  );
}
