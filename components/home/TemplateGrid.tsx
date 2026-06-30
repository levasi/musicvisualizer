'use client'

import Link from 'next/link'
import type { StudioTemplate } from '@/utils/templates'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { cn } from '@/lib/utils'

interface TemplateGridProps {
  templates: StudioTemplate[]
}

export function TemplateGrid({ templates }: TemplateGridProps) {
  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {templates.map((template) => (
        <li key={template.id}>
          <Link href={`/editor?template=${template.id}`} className="group block h-full">
            <Card className="h-full gap-0 py-0 overflow-hidden transition-colors group-hover:border-primary/40">
              <div
                className={cn('aspect-video w-full shrink-0', template.previewClass)}
                aria-hidden="true"
              />
              <CardHeader className="px-4 pt-4 pb-2">
                <CardTitle className="text-base">{template.name}</CardTitle>
                <CardDescription className="line-clamp-2">{template.description}</CardDescription>
              </CardHeader>
              <CardContent className="px-4 pb-4 pt-0">
                <p className="text-xs text-muted-foreground capitalize">{template.preset.replace('-', ' ')}</p>
              </CardContent>
            </Card>
          </Link>
        </li>
      ))}
    </ul>
  )
}
