import { notFound } from 'next/navigation'
import { DOCS_ARTICLES } from '@/components/docs/articles'
import { DocsPager } from '@/components/docs/DocsProse/DocsProse'
import { getDocsNeighbors } from '@/lib/docs/catalog'

export function DocsArticleView({ slug }: { slug: string }) {
  const Article = DOCS_ARTICLES[slug]
  if (!Article) notFound()
  const { previous, next } = getDocsNeighbors(slug)

  return (
    <article>
      <Article />
      <DocsPager previous={previous} next={next} />
    </article>
  )
}
