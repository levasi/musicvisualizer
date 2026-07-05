'use client'

import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { Play } from 'lucide-react'
import {
  STUDIO_TEMPLATES,
  catalogMetaToGalleryTemplate,
  getTemplateEditorHref,
  type GalleryTemplate,
} from '@/utils/templates'
import { listCatalogTemplates } from '@/utils/catalogTemplates'
import { Badge } from '@/components/ui/badge'
import { TemplatePreviewPixi } from '@/components/templates/TemplatePreviewPixi'
import { ListingAspectRatioToggle } from '@/components/home/ListingAspectRatioToggle'
import {
  aspectRatioToCss,
  DEFAULT_LISTING_ASPECT_RATIO,
  LISTING_TEMPLATE_GRID_CLASS,
  type ListingAspectRatio,
} from '@/utils/aspectRatio'
import { cn } from '@/lib/utils'

const BADGE_STYLES = {
  popular: 'bg-primary/90 text-primary-foreground border-0',
  new: 'bg-blue-500/90 text-white border-0',
  hot: 'bg-rose-500/90 text-white border-0',
} as const

function templatePreviewSettings(template: GalleryTemplate) {
  if (template.source === 'catalog') return template.settings
  return template.createProject().settings
}

export function TemplatesGallery() {
  const [listingAspectRatio, setListingAspectRatio] =
    useState<ListingAspectRatio>(DEFAULT_LISTING_ASPECT_RATIO)
  const [catalogTemplates, setCatalogTemplates] = useState<
    ReturnType<typeof catalogMetaToGalleryTemplate>[]
  >([])

  useEffect(() => {
    let cancelled = false
    void listCatalogTemplates()
      .then((entries) => {
        if (!cancelled) {
          setCatalogTemplates(entries.map((entry) => catalogMetaToGalleryTemplate(entry)))
        }
      })
      .catch(() => {
        if (!cancelled) setCatalogTemplates([])
      })
    return () => {
      cancelled = true
    }
  }, [])

  const galleryTemplates = useMemo(
    () => [...STUDIO_TEMPLATES, ...catalogTemplates],
    [catalogTemplates],
  )

  const previewSettingsById = useMemo(() => {
    const map = new Map<string, ReturnType<typeof templatePreviewSettings>>()
    for (const template of galleryTemplates) {
      map.set(template.id, templatePreviewSettings(template))
    }
    return map
  }, [galleryTemplates])

  return (
    <section id="templates" className="py-20 sm:py-28 bg-background">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div>
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-foreground">
              Templates
            </h2>
            <p className="mt-2 text-muted-foreground text-lg max-w-2xl">
              Pick a starting point, then customize layers, frequency bands, and export a video.
            </p>
          </div>
          <ListingAspectRatioToggle
            value={listingAspectRatio}
            onChange={setListingAspectRatio}
            className="self-start sm:self-auto"
          />
        </div>

        <ul className={cn('grid gap-4 sm:gap-5', LISTING_TEMPLATE_GRID_CLASS)}>
          {galleryTemplates.map((template, index) => {
            const previewSettings = previewSettingsById.get(template.id)
            if (!previewSettings) return null

            return (
              <motion.li
                key={template.id}
                initial={false}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-40px' }}
                transition={{ duration: 0.45, delay: index * 0.05 }}
                className="group relative min-w-0"
              >
                <Link
                  href={getTemplateEditorHref(template)}
                  className="block h-full rounded-2xl border border-border bg-card/30 overflow-hidden transition-all duration-300 hover:border-primary/40 hover:shadow-2xl hover:shadow-primary/10 hover:-translate-y-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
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
                    {template.source === 'catalog' ? (
                      <Badge className="absolute top-3 right-3 text-[10px] font-semibold bg-violet-500/90 text-white border-0">
                        Studio
                      </Badge>
                    ) : null}
                    <span className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                      <span className="flex size-12 items-center justify-center rounded-full bg-foreground/20 backdrop-blur-md border border-border">
                        <Play className="size-5 text-foreground ml-0.5" fill="currentColor" aria-hidden />
                      </span>
                    </span>
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent px-3 pb-2.5 pt-8 pointer-events-none">
                      <p className="text-sm font-medium text-white truncate">{template.name}</p>
                      {template.description ? (
                        <p className="text-[11px] text-white/70 truncate">{template.description}</p>
                      ) : null}
                    </div>
                  </div>
                </Link>
              </motion.li>
            )
          })}
        </ul>
      </div>
    </section>
  )
}
