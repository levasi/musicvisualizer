'use client'

import dynamic from 'next/dynamic'
import Link from 'next/link'
import { useCallback, useEffect, useMemo, useState } from 'react'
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
import { Button } from '@/components/ui/button'
import { ListingAspectRatioToggle } from '@/components/home/ListingAspectRatioToggle'
import {
  aspectRatioToCss,
  DEFAULT_LISTING_ASPECT_RATIO,
  LISTING_TEMPLATE_GRID_CLASS,
  type ListingAspectRatio,
} from '@/utils/aspectRatio'
import { useShaderPresets } from '@/lib/hooks/useShaderPresets'
import { useObject3DTemplates } from '@/lib/hooks/useObject3DTemplates'
import { useAuth } from '@/lib/providers/auth-provider'
import { useConfirmDialog } from '@/lib/providers/confirm-dialog-provider'
import { cn } from '@/lib/utils'

/** Pixi touches `navigator` at import time — keep it off the SSR graph. */
const TemplatePreviewPixi = dynamic(
  () =>
    import('@/components/templates/TemplatePreviewPixi').then((m) => m.TemplatePreviewPixi),
  { ssr: false },
)

const BADGE_MODIFIERS = {
  popular: 'template-card-badge-popular',
  new: 'template-card-badge-new',
  hot: 'template-card-badge-hot',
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
  const { presets: shaderPresets } = useShaderPresets()
  const { templates: object3dTemplates } = useObject3DTemplates()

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

  // Touch screens have no hover: animate the most visible card that is mostly on screen.
  // Every card ≥60% visible is tracked, so when one scrolls away another can take over.
  useEffect(() => {
    if (window.matchMedia('(hover: hover)').matches) return
    const visible = new Map<string, number>()
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const id = (entry.target as HTMLElement).dataset.templateId
          if (!id) continue
          if (entry.intersectionRatio >= 0.6) visible.set(id, entry.intersectionRatio)
          else visible.delete(id)
        }
        let mostVisible: string | null = null
        let bestRatio = 0
        for (const [id, ratio] of visible) {
          if (ratio > bestRatio) {
            mostVisible = id
            bestRatio = ratio
          }
        }
        setHoveredTemplateId(mostVisible)
      },
      { threshold: [0, 0.6, 0.8, 1] },
    )
    document.querySelectorAll('[data-template-id]').forEach((el) => observer.observe(el))
    return () => observer.disconnect()
  }, [galleryTemplates])

  const previewSettingsById = useMemo(() => {
    const map = new Map<string, ReturnType<typeof templatePreviewSettings>>()
    for (const template of galleryTemplates) {
      map.set(template.id, templatePreviewSettings(template))
    }
    return map
  }, [galleryTemplates])

  return (
    <section id="templates" className="home-templates">
      <div className="home-templates-inner">
        <div className="home-templates-header">
          <div>
            <h2 className="home-templates-title">Templates</h2>
            <p className="home-templates-subtitle">
              Pick a starting point, then customize layers, frequency bands, and export a video.
            </p>
          </div>
          <ListingAspectRatioToggle
            value={listingAspectRatio}
            onChange={setListingAspectRatio}
          />
        </div>

        <ul className={cn('home-templates-grid', LISTING_TEMPLATE_GRID_CLASS)}>
          {galleryTemplates.map((template) => {
            const previewSettings = previewSettingsById.get(template.id)
            if (!previewSettings) return null

            const showAdminControls = isAdmin
            const showDelete = isAdmin && (template.source === 'catalog' || template.source === 'builtin')
            const deleteId = getTemplateDeleteId(template)

            return (
              <li key={template.id} className="template-card">
                <div
                  data-template-card
                  data-template-id={template.id}
                  className={cn(
                    'template-card-container',
                    showAdminControls && 'template-card-container-admin',
                  )}
                  onMouseEnter={() => setHoveredTemplateId(template.id)}
                  onMouseLeave={() => setHoveredTemplateId(null)}
                >
                  <Link
                    href={getTemplateEditorHref(template)}
                    className="template-card-link"
                    onClick={() => {
                      // Stop listing WebGL before the editor mounts a new Pixi context.
                      setHoveredTemplateId(null)
                    }}
                  >
                    <div
                      className="template-card-preview"
                      style={{ aspectRatio: aspectRatioToCss(listingAspectRatio) }}
                    >
                      <TemplatePreviewPixi
                        key={`${template.id}-${template.savedAt}`}
                        settings={previewSettings}
                        aspectRatio={listingAspectRatio}
                        animate={hoveredTemplateId === template.id}
                        shaderPresets={shaderPresets}
                        object3dTemplates={object3dTemplates}
                      />
                      <div className="template-card-overlay" />
                      {template.badge ? (
                        <span className={cn('template-card-badge', BADGE_MODIFIERS[template.badge])}>
                          {template.badge}
                        </span>
                      ) : null}
                      {template.source === 'catalog' ? (
                        <span
                          className={cn(
                            'template-card-badge template-card-badge-studio',
                            showAdminControls && 'template-card-badge-admin',
                          )}
                        >
                          Studio
                        </span>
                      ) : null}
                      <span className="template-card-play-icon">
                        <span className="template-card-play-button">
                          <Play fill="currentColor" aria-hidden />
                        </span>
                      </span>
                      <div className="template-card-info">
                        <p className="template-card-name">{template.name}</p>
                      </div>
                    </div>
                  </Link>

                  {showAdminControls ? (
                    <div className="template-card-admin-controls">
                      <Button
                        asChild
                        variant="secondary"
                        size="icon-sm"
                        className="template-card-admin-btn"
                      >
                        <Link
                          href={getTemplateEditorHref(template, { edit: true })}
                          title={`Edit “${template.name}”`}
                          aria-label={`Edit “${template.name}”`}
                          onClick={() => {
                            setHoveredTemplateId(null)
                          }}
                        >
                          <Pencil aria-hidden />
                        </Link>
                      </Button>
                      {showDelete ? (
                        <Button
                          type="button"
                          variant="destructive"
                          size="icon-sm"
                          className="template-card-admin-btn template-card-admin-btn-danger"
                          title={`Delete “${template.name}”`}
                          aria-label={`Delete “${template.name}”`}
                          disabled={deletingId === deleteId}
                          onClick={() => void handleDeleteTemplate(template)}
                        >
                          <Trash2 aria-hidden />
                        </Button>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              </li>
            )
          })}
        </ul>
      </div>
    </section>
  )
}
