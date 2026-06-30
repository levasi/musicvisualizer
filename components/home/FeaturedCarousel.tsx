'use client'

import { useRef } from 'react'
import Link from 'next/link'
import { ChevronLeft, ChevronRight, Play } from 'lucide-react'
import { getTemplateEditorHref, type StudioTemplate } from '@/utils/templates'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

const BADGE_STYLES = {
  popular: 'bg-violet-500/90 text-white border-0',
  new: 'bg-blue-500/90 text-white border-0',
  hot: 'bg-rose-500/90 text-white border-0',
} as const

interface FeaturedCarouselProps {
  templates: StudioTemplate[]
}

export function FeaturedCarousel({ templates }: FeaturedCarouselProps) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const featured = templates.filter((t) => t.badge).slice(0, 6)

  const scroll = (dir: 'left' | 'right') => {
    scrollRef.current?.scrollBy({ left: dir === 'left' ? -320 : 320, behavior: 'smooth' })
  }

  if (featured.length === 0) return null

  return (
    <section className="py-16 bg-[#050508] border-t border-white/[0.06]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="flex items-center justify-between mb-8">
          <h2 className="text-2xl font-bold text-white">Featured templates</h2>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="border-white/10 bg-white/5 text-white hover:bg-white/10"
              onClick={() => scroll('left')}
              aria-label="Scroll left"
            >
              <ChevronLeft className="size-4" />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="border-white/10 bg-white/5 text-white hover:bg-white/10"
              onClick={() => scroll('right')}
              aria-label="Scroll right"
            >
              <ChevronRight className="size-4" />
            </Button>
          </div>
        </div>
        <div
          ref={scrollRef}
          className="flex gap-5 overflow-x-auto pb-4 snap-x snap-mandatory scrollbar-thin scrollbar-thumb-white/10"
        >
          {featured.map((template) => (
            <Link
              key={template.id}
              href={getTemplateEditorHref(template)}
              className="snap-start shrink-0 w-72 group rounded-2xl border border-white/[0.08] bg-white/[0.03] overflow-hidden hover:border-violet-500/30 transition-colors"
            >
              <div className="relative aspect-video">
                <div className={cn('absolute inset-0', template.previewClass)} />
                {template.badge ? (
                  <Badge className={cn('absolute top-2 left-2 text-[10px] capitalize', BADGE_STYLES[template.badge])}>
                    {template.badge}
                  </Badge>
                ) : null}
                <span className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity bg-black/30">
                  <Play className="size-8 text-white" fill="white" aria-hidden />
                </span>
              </div>
              <div className="p-4">
                <p className="font-medium text-white">{template.name}</p>
                <p className="text-xs text-white/40 mt-1 line-clamp-1">{template.description}</p>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  )
}
