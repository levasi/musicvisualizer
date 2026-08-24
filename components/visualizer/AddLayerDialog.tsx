'use client'

import { useEffect, useMemo, useState, type ComponentType } from 'react'
import {
  Box,
  CircleDot,
  Film,
  FlaskConical,
  ImageIcon,
  LayoutGrid,
  Palette,
  Search,
  Timer,
  Type,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'
import { LAYER_TYPE_LABELS, type LayerType } from '@/types/layers'

type AddLayerKind = Exclude<LayerType, 'specific'>

type LayerCategoryId = 'all' | 'media' | 'text' | '3d' | 'spectrum' | 'effects'

interface AddLayerDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSelectImage: () => void
  onSelectVideo: () => void
  onSelectText: () => void
  onSelectTimer: () => void
  onSelectCircularBars: () => void
  onSelectColor: () => void
  onSelectText3D: () => void
  onSelectShader: () => void
}

interface LayerOption {
  id: AddLayerKind
  category: Exclude<LayerCategoryId, 'all'>
  label: string
  description: string
  keywords: string[]
  icon: ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' | 'false' }>
  appButton: string
  onSelect: () => void
}

interface CategoryOption {
  id: LayerCategoryId
  label: string
  icon: ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' | 'false' }>
}

const LAYER_TYPE_CARD_CLASS =
  'h-auto w-full min-w-0 flex-col items-start gap-2 whitespace-normal py-4 px-3 text-left'

const CATEGORIES: CategoryOption[] = [
  { id: 'all', label: 'All', icon: LayoutGrid },
  { id: 'media', label: 'Media', icon: ImageIcon },
  { id: 'text', label: 'Text', icon: Type },
  { id: '3d', label: '3D', icon: Box },
  { id: 'spectrum', label: 'Spectrum', icon: CircleDot },
  { id: 'effects', label: 'Effects', icon: FlaskConical },
]

function matchesSearch(option: LayerOption, query: string) {
  if (!query) return true
  const haystack = [option.label, option.description, ...option.keywords]
    .join(' ')
    .toLowerCase()
  return haystack.includes(query)
}

export function AddLayerDialog({
  open,
  onOpenChange,
  onSelectImage,
  onSelectVideo,
  onSelectText,
  onSelectTimer,
  onSelectCircularBars,
  onSelectColor,
  onSelectText3D,
  onSelectShader,
}: AddLayerDialogProps) {
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState<LayerCategoryId>('all')

  useEffect(() => {
    if (!open) return
    setSearch('')
    setCategory('all')
  }, [open])

  const options = useMemo<LayerOption[]>(
    () => [
      {
        id: 'image',
        category: 'media',
        label: LAYER_TYPE_LABELS.image,
        description: 'Upload or link an image asset',
        keywords: ['photo', 'picture', 'artwork', 'media'],
        icon: ImageIcon,
        appButton: 'add-layer-image',
        onSelect: onSelectImage,
      },
      {
        id: 'video',
        category: 'media',
        label: LAYER_TYPE_LABELS.video,
        description: 'Upload a video clip for the canvas',
        keywords: ['clip', 'movie', 'mp4', 'media', 'footage'],
        icon: Film,
        appButton: 'add-layer-video',
        onSelect: onSelectVideo,
      },
      {
        id: 'color',
        category: 'media',
        label: LAYER_TYPE_LABELS.color,
        description: 'Solid fills, gradients, borders, and blur',
        keywords: ['fill', 'gradient', 'background', 'shape'],
        icon: Palette,
        appButton: 'add-layer-color',
        onSelect: onSelectColor,
      },
      {
        id: 'text',
        category: 'text',
        label: LAYER_TYPE_LABELS.text,
        description: 'Add a customizable text layer',
        keywords: ['title', 'typography', 'label', 'caption'],
        icon: Type,
        appButton: 'add-layer-text',
        onSelect: onSelectText,
      },
      {
        id: 'timer',
        category: 'text',
        label: LAYER_TYPE_LABELS.timer,
        description: 'Live track minutes and seconds',
        keywords: ['clock', 'time', 'duration', 'countdown'],
        icon: Timer,
        appButton: 'add-layer-timer',
        onSelect: onSelectTimer,
      },
      {
        id: 'text3d',
        category: '3d',
        label: LAYER_TYPE_LABELS.object3d,
        description: 'Text, model, or code from 3D Studio',
        keywords: ['extrude', 'dimensional', 'title', '3d', 'model', 'gltf'],
        icon: Box,
        appButton: 'add-layer-text3d',
        onSelect: onSelectText3D,
      },
      {
        id: 'circularBars',
        category: 'spectrum',
        label: LAYER_TYPE_LABELS.circularBars,
        description: 'Animated radial frequency bars',
        keywords: ['audio', 'frequency', 'visualizer', 'bars', 'spectrum'],
        icon: CircleDot,
        appButton: 'add-layer-circular-bars',
        onSelect: onSelectCircularBars,
      },
      {
        id: 'shader',
        category: 'effects',
        label: LAYER_TYPE_LABELS.shader,
        description: 'GLSL shader from the preset library',
        keywords: ['glsl', 'fx', 'effect', 'preset'],
        icon: FlaskConical,
        appButton: 'add-layer-shader',
        onSelect: onSelectShader,
      },
    ],
    [
      onSelectCircularBars,
      onSelectColor,
      onSelectImage,
      onSelectShader,
      onSelectText,
      onSelectText3D,
      onSelectTimer,
      onSelectVideo,
    ],
  )

  const query = search.trim().toLowerCase()

  const filtered = useMemo(
    () =>
      options.filter((option) => {
        if (category !== 'all' && option.category !== category) return false
        return matchesSearch(option, query)
      }),
    [category, options, query],
  )

  const categoryCounts = useMemo(() => {
    const counts: Record<LayerCategoryId, number> = {
      all: 0,
      media: 0,
      text: 0,
      '3d': 0,
      spectrum: 0,
      effects: 0,
    }
    for (const option of options) {
      if (!matchesSearch(option, query)) continue
      counts.all += 1
      counts[option.category] += 1
    }
    return counts
  }, [options, query])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex h-[75vh] w-[75vw] max-w-[75vw] flex-col gap-0 overflow-hidden p-0 sm:max-w-[75vw]">
        <DialogHeader className="shrink-0 border-b border-border/70 px-4 py-4 pr-12">
          <DialogTitle>Add layer</DialogTitle>
          <DialogDescription>Choose a layer type to add to your project.</DialogDescription>
          <div className="relative mt-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden
            />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search layer types…"
              className="pl-8"
              aria-label="Search layer types"
              autoFocus
            />
          </div>
        </DialogHeader>

        <div className="flex min-h-0 flex-1">
          <nav
            aria-label="Layer categories"
            className="flex w-40 shrink-0 flex-col gap-0.5 overflow-y-auto border-r border-border/70 p-2"
          >
            {CATEGORIES.map((item) => {
              const Icon = item.icon
              const count = categoryCounts[item.id]
              const active = category === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  className={cn(
                    'inline-flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm transition-colors',
                    active
                      ? 'bg-primary/15 text-foreground'
                      : 'text-muted-foreground hover:bg-muted/60 hover:text-foreground',
                  )}
                  aria-pressed={active}
                  onClick={() => setCategory(item.id)}
                >
                  <Icon className="size-4 shrink-0" aria-hidden />
                  <span className="min-w-0 flex-1 truncate font-medium">{item.label}</span>
                  <span
                    className={cn(
                      'tabular-nums text-[11px]',
                      active ? 'text-foreground/70' : 'text-muted-foreground/80',
                    )}
                  >
                    {count}
                  </span>
                </button>
              )
            })}
          </nav>

          <div className="min-h-0 min-w-0 flex-1 overflow-y-auto p-3">
            {filtered.length === 0 ? (
              <p className="px-1 py-8 text-center text-sm text-muted-foreground">
                No layer types match “{search.trim()}”.
              </p>
            ) : (
              <div className="grid gap-2 sm:grid-cols-2">
                {filtered.map((option) => {
                  const Icon = option.icon
                  return (
                    <Button
                      key={option.id}
                      type="button"
                      variant="outline"
                      appButton={option.appButton}
                      className={LAYER_TYPE_CARD_CLASS}
                      onClick={option.onSelect}
                    >
                      <Icon className="size-5 text-primary" aria-hidden />
                      <span className="font-medium">{option.label}</span>
                      <span className="w-full min-w-0 text-wrap text-xs font-normal text-muted-foreground">
                        {option.description}
                      </span>
                    </Button>
                  )
                })}
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
