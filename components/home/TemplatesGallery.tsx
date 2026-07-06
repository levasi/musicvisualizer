'use client'

import Link from 'next/link'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { Pencil, Play, Trash2 } from 'lucide-react'
import {
  builtinMetaToGalleryTemplate,
  catalogMetaToGalleryTemplate,
  getTemplateEditorHref,
  type BuiltinStudioTemplate,
  type CatalogStudioTemplate,
  type GalleryTemplate,
} from '@/utils/templates'
import {
  deleteCatalogTemplate,
  fetchBuiltinCatalog,
  hideBuiltinTemplate,
  listCatalogTemplates,
} from '@/utils/catalogTemplates'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { TemplatePreviewPixi } from '@/components/templates/TemplatePreviewPixi'
import { ListingAspectRatioToggle } from '@/components/home/ListingAspectRatioToggle'
import { getListingDemoAudio } from '@/utils/listingDemoAudio'
import {
  aspectRatioToCss,
  DEFAULT_LISTING_ASPECT_RATIO,
  LISTING_TEMPLATE_GRID_CLASS,
  type ListingAspectRatio,
} from '@/utils/aspectRatio'
import { useAuth } from '@/lib/providers/auth-provider'
import { useConfirmDialog } from '@/lib/providers/confirm-dialog-provider'
import { cn } from '@/lib/utils'

const BADGE_STYLES = {
  popular: 'bg-primary/90 text-primary-foreground border-0',
  new: 'bg-blue-500/90 text-white border-0',
  hot: 'bg-rose-500/90 text-white border-0',
} as const

function templatePreviewSettings(template: GalleryTemplate) {
  if (template.source === 'user') {
    return template.createProject().settings
  }
  return template.settings
}

export function TemplatesGallery() {
  const { isAdmin } = useAuth()
  const { confirm } = useConfirmDialog()
  const [listingAspectRatio, setListingAspectRatio] =
    useState<ListingAspectRatio>(DEFAULT_LISTING_ASPECT_RATIO)
  const [catalogTemplates, setCatalogTemplates] = useState<CatalogStudioTemplate[]>([])
  const [builtinTemplates, setBuiltinTemplates] = useState<BuiltinStudioTemplate[]>([])
  const [hiddenBuiltinIds, setHiddenBuiltinIds] = useState<string[]>([])
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [hoveredTemplateId, setHoveredTemplateId] = useState<string | null>(null)

  const refreshGallery = useCallback(() => {
    return Promise.all([listCatalogTemplates(), fetchBuiltinCatalog()])
      .then(([catalogEntries, builtinCatalog]) => {
        setCatalogTemplates(catalogEntries.map((entry) => catalogMetaToGalleryTemplate(entry)))
        setBuiltinTemplates(builtinCatalog.templates.map((entry) => builtinMetaToGalleryTemplate(entry)))
        setHiddenBuiltinIds(builtinCatalog.hidden)
      })
      .catch(() => {
        setCatalogTemplates([])
        setBuiltinTemplates([])
        setHiddenBuiltinIds([])
      })
  }, [])

  useEffect(() => {
    let cancelled = false
    void refreshGallery().then(() => {
      if (cancelled) return
    })
    return () => {
      cancelled = true
    }
  }, [refreshGallery])

  useEffect(() => {
    const refreshOnVisible = () => {
      if (document.visibilityState === 'visible') {
        void refreshGallery()
      }
    }
    window.addEventListener('focus', refreshOnVisible)
    document.addEventListener('visibilitychange', refreshOnVisible)
    return () => {
      window.removeEventListener('focus', refreshOnVisible)
      document.removeEventListener('visibilitychange', refreshOnVisible)
    }
  }, [refreshGallery])

  const getTemplateDeleteId = useCallback((template: GalleryTemplate) => {
    if (template.source === 'catalog') return template.catalogId
    if (template.source === 'builtin') return template.id
    return null
  }, [])

  const handleDeleteTemplate = useCallback(
    async (template: GalleryTemplate) => {
      const deleteId = getTemplateDeleteId(template)
      if (!deleteId) return

      const confirmed = await confirm(`Remove “${template.name}” from the public gallery?`, {
        title: 'Delete template',
        confirmLabel: 'Delete',
        destructive: true,
      })
      if (!confirmed) return

      setDeletingId(deleteId)
      try {
        if (template.source === 'catalog') {
          await deleteCatalogTemplate(template.catalogId)
          setCatalogTemplates((current) =>
            current.filter((entry) => entry.catalogId !== template.catalogId),
          )
        } else if (template.source === 'builtin') {
          await hideBuiltinTemplate(template.id)
          setHiddenBuiltinIds((current) =>
            current.includes(template.id) ? current : [...current, template.id],
          )
        }
      } catch {
        await refreshGallery()
      } finally {
        setDeletingId(null)
      }
    },
    [confirm, getTemplateDeleteId, refreshGallery],
  )

  const galleryTemplates = useMemo(() => {
    const hidden = new Set(hiddenBuiltinIds)
    const builtins = builtinTemplates.filter((template) => !hidden.has(template.id))
    return [...builtins, ...catalogTemplates]
  }, [builtinTemplates, catalogTemplates, hiddenBuiltinIds])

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

            const showAdminControls = isAdmin
            const showDelete = isAdmin && (template.source === 'catalog' || template.source === 'builtin')
            const deleteId = getTemplateDeleteId(template)

            return (
              <motion.li
                key={template.id}
                initial={false}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-40px' }}
                transition={{ duration: 0.45, delay: index * 0.05 }}
                className="group relative min-w-0"
              >
                <div
                  data-template-card
                  className={cn(
                    'relative h-full overflow-hidden rounded-2xl border border-border bg-card/30 transition-all duration-300 hover:border-primary/40 hover:shadow-2xl hover:shadow-primary/10 hover:-translate-y-1',
                    showAdminControls && 'hover:border-primary/50',
                  )}
                  onMouseEnter={() => {
                    setHoveredTemplateId(template.id)
                    getListingDemoAudio().play()
                  }}
                  onMouseLeave={() => {
                    setHoveredTemplateId(null)
                    getListingDemoAudio().pause()
                  }}
                >
                  <Link
                    href={getTemplateEditorHref(template)}
                    className="block h-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <div
                      className="relative w-full overflow-hidden bg-background"
                      style={{ aspectRatio: aspectRatioToCss(listingAspectRatio) }}
                    >
                      <TemplatePreviewPixi
                        key={`${template.id}-${template.savedAt}`}
                        settings={previewSettings}
                        aspectRatio={listingAspectRatio}
                        animate={hoveredTemplateId === template.id}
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
                        <Badge
                          className={cn(
                            'absolute top-3 text-[10px] font-semibold bg-violet-500/90 text-white border-0',
                            showAdminControls ? 'right-14' : 'right-3',
                          )}
                        >
                          Studio
                        </Badge>
                      ) : null}
                      <span className="pointer-events-none absolute inset-0 flex items-center justify-center">
                        <span className="flex size-12 scale-90 items-center justify-center rounded-full border border-white/25 bg-black/45 text-white opacity-0 transition-[opacity,transform] duration-200 ease-out group-hover:scale-100 group-hover:opacity-100">
                          <Play className="size-5 ml-0.5" fill="currentColor" aria-hidden />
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

                  {showAdminControls ? (
                    <div className="absolute right-2 top-1/2 z-20 flex -translate-y-1/2 flex-col items-center gap-1.5">
                      <Button
                        asChild
                        variant="secondary"
                        size="icon-sm"
                        className="size-8 rounded-lg border border-white/20 bg-black/70 text-white shadow-lg shadow-black/30 backdrop-blur-sm hover:bg-black/85 hover:text-white"
                      >
                        <Link
                          href={getTemplateEditorHref(template, { edit: true })}
                          title={`Edit “${template.name}”`}
                          aria-label={`Edit “${template.name}”`}
                        >
                          <Pencil className="size-3.5" aria-hidden />
                        </Link>
                      </Button>
                      {showDelete ? (
                        <Button
                          type="button"
                          variant="destructive"
                          size="icon-sm"
                          className="size-8 rounded-lg bg-rose-600/90 text-white shadow-lg shadow-black/30 hover:bg-rose-600 hover:text-white"
                          title={`Delete “${template.name}”`}
                          aria-label={`Delete “${template.name}”`}
                          disabled={deletingId === deleteId}
                          onClick={() => void handleDeleteTemplate(template)}
                        >
                          <Trash2 className="size-3.5" aria-hidden />
                        </Button>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              </motion.li>
            )
          })}
        </ul>
      </div>
    </section>
  )
}
