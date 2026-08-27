import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { DocsArticleView } from '@/components/docs/DocsArticleView'
import { DOCS_PAGES, getDocsPage } from '@/lib/docs/catalog'

interface DocsSlugPageProps {
  params: Promise<{ slug: string }>
}

export function generateStaticParams() {
  return DOCS_PAGES.filter((page) => page.slug).map((page) => ({ slug: page.slug }))
}

export async function generateMetadata({ params }: DocsSlugPageProps): Promise<Metadata> {
  const { slug } = await params
  const page = getDocsPage(slug)
  if (!page) return { title: 'Docs' }
  return {
    title: page.title,
    description: page.description,
  }
}

export default async function DocsSlugPage({ params }: DocsSlugPageProps) {
  const { slug } = await params
  if (!getDocsPage(slug) || slug === '') notFound()
  return <DocsArticleView slug={slug} />
}
