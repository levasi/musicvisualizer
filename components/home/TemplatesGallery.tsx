'use client'

import Link from 'next/link'
import { useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { Play } from 'lucide-react'
import { STUDIO_TEMPLATES, getTemplateEditorHref } from '@/utils/templates'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { TemplatePreviewPixi } from '@/components/templates/TemplatePreviewPixi'
import { ListingAspectRatioToggle } from '@/components/home/ListingAspectRatioToggle'
import {
  aspectRatioToCss,
  DEFAULT_LISTING_ASPECT_RATIO,
  type ListingAspectRatio,
} from '@/utils/aspectRatio'
import { cn } from '@/lib/utils'

const BADGE_STYLES = {
  popular: 'bg-primary/90 text-primary-foreground border-0',
  new: 'bg-blue-500/90 text-white border-0',
  hot: 'bg-rose-500/90 text-white border-0',
} as const

export function TemplatesGallery() {
  const [listingAspectRatio, setListingAspectRatio] =
    useState<ListingAspectRatio>(DEFAULT_LISTING_ASPECT_RATIO)
  const template = STUDIO_TEMPLATES[0]
  const previewSettings = useMemo(
    () => (template ? template.createProject().settings : null),
    [template],
  )
  if (!template || !previewSettings) return null

  return (
    <section id="templates" className="py-20 sm:py-28 bg-background">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div>
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-foreground">
              Start with the Vinyl Template
            </h2>
            <p className="mt-2 text-muted-foreground text-lg max-w-2xl">
              Background art, a spinning vinyl, album logo, and editable track title and artist text —
              ready to customize in the editor.
            </p>
          </div>
          <div className="flex flex-col items-start sm:items-end gap-3 self-start sm:self-auto">
            <ListingAspectRatioToggle
              value={listingAspectRatio}
              onChange={setListingAspectRatio}
            />
            <Button variant="ghost" className="text-primary hover:text-primary/80 hover:bg-accent" asChild>
              <Link href={getTemplateEditorHref(template)}>Open in editor →</Link>
            </Button>
          </div>
        </div>

        <div
          className={cn(
            'mx-auto',
            listingAspectRatio === '9:16' ? 'max-w-sm' : 'max-w-2xl',
          )}
        >
          <motion.article
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-40px' }}
            transition={{ duration: 0.45 }}
            className="group relative"
          >
            <Link
              href={getTemplateEditorHref(template)}
              className="block rounded-2xl border border-border bg-card/30 overflow-hidden transition-all duration-300 hover:border-primary/40 hover:shadow-2xl hover:shadow-primary/10 hover:-translate-y-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <div
                className="relative w-full overflow-hidden bg-background"
                style={{ aspectRatio: aspectRatioToCss(listingAspectRatio) }}
              >
                <TemplatePreviewPixi
                  settings={previewSettings}
                  aspectRatio={listingAspectRatio}
                />
                <div className="absolute inset-0 bg-black/20 group-hover:bg-black/10 transition-colors" />
                {template.badge ? (
                  <Badge
                    className={cn(
                      'absolute top-3 left-3 capitalize text-[10px] font-semibold',
                      BADGE_STYLES[template.badge],
                    )}
                  >
                    {template.badge}
                  </Badge>
                ) : null}
                <span className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                  <span className="flex size-12 items-center justify-center rounded-full bg-foreground/20 backdrop-blur-md border border-border">
                    <Play className="size-5 text-foreground ml-0.5" fill="currentColor" aria-hidden />
                  </span>
                </span>
              </div>
              <div className="p-5">
                <h3 className="font-semibold text-foreground text-lg">{template.name}</h3>
                <p className="text-xs text-muted-foreground mt-0.5">By {template.author ?? 'Wave Studio'}</p>
                <p className="mt-2 text-sm text-muted-foreground leading-relaxed">{template.description}</p>
                <div className="mt-4 flex flex-wrap gap-1.5">
                  {template.tags.map((tag) => (
                    <span
                      key={tag}
                      className="text-[10px] font-medium px-2 py-0.5 rounded-md bg-muted/40 text-muted-foreground border border-border"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
            </Link>
          </motion.article>
        </div>
      </div>
    </section>
  )
}
