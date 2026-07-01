'use client'

import Link from 'next/link'
import { useMemo, useState } from 'react'
import type { StudioTemplate } from '@/utils/templates'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { ListingAspectRatioToggle } from '@/components/home/ListingAspectRatioToggle'
import { TemplatePreviewPixi } from '@/components/templates/TemplatePreviewPixi'
import {
  aspectRatioToCss,
  DEFAULT_LISTING_ASPECT_RATIO,
  type ListingAspectRatio,
} from '@/utils/aspectRatio'
import { cn } from '@/lib/utils'

interface TemplateGridProps {
  templates: StudioTemplate[]
}

export function TemplateGrid({ templates }: TemplateGridProps) {
  const [listingAspectRatio, setListingAspectRatio] =
    useState<ListingAspectRatio>(DEFAULT_LISTING_ASPECT_RATIO)

  const previewSettingsById = useMemo(() => {
    const map = new Map<string, ReturnType<StudioTemplate['createProject']>['settings']>()
    for (const template of templates) {
      map.set(template.id, template.createProject().settings)
    }
    return map
  }, [templates])

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <ListingAspectRatioToggle
          value={listingAspectRatio}
          onChange={setListingAspectRatio}
        />
      </div>
      <ul
        className={cn(
          'grid gap-4',
          listingAspectRatio === '9:16'
            ? 'sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4'
            : 'sm:grid-cols-1 lg:grid-cols-2 xl:grid-cols-3',
        )}
      >
        {templates.map((template) => {
          const previewSettings = previewSettingsById.get(template.id)
          if (!previewSettings) return null

          return (
            <li key={template.id}>
              <Link href={`/editor?template=${template.id}`} className="group block h-full">
                <Card className="h-full gap-0 py-0 overflow-hidden transition-colors group-hover:border-primary/40">
                  <div
                    className="relative w-full shrink-0 overflow-hidden bg-background"
                    style={{ aspectRatio: aspectRatioToCss(listingAspectRatio) }}
                    aria-hidden="true"
                  >
                    <TemplatePreviewPixi
                      settings={previewSettings}
                      aspectRatio={listingAspectRatio}
                    />
                  </div>
                  <CardHeader className="px-4 pt-4 pb-2">
                    <CardTitle className="text-base">{template.name}</CardTitle>
                    <CardDescription className="line-clamp-2">{template.description}</CardDescription>
                  </CardHeader>
                  <CardContent className="px-4 pb-4 pt-0">
                    <p className="text-xs text-muted-foreground capitalize">
                      {template.preset.replace('-', ' ')}
                    </p>
                  </CardContent>
                </Card>
              </Link>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
