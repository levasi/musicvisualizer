'use client'

import { useEffect, useMemo, useState, type ComponentType } from 'react'
import {
  Activity,
  AudioWaveform,
  Box,
  Circle,
  CircleDot,
  Film,
  FlaskConical,
  Hexagon,
  ImageIcon,
  LayoutGrid,
  Minus,
  Palette,
  Search,
  Shapes,
  Snowflake,
  Square,
  Star,
  Timer,
  Triangle,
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
import {
  LAYER_TYPE_LABELS,
  SHAPE_KIND_LABELS,
  type ShapeKind,
} from '@/types/layers'

type LayerCategoryId = 'all' | 'media' | 'shapes' | 'text' | '3d' | 'spectrum' | 'effects'

interface AddLayerDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSelectImage: () => void
  onSelectVideo: () => void
  onSelectText: () => void
  onSelectTimer: () => void
  onSelectCircularBars: () => void
  onSelectWaveform: () => void
  onSelectStereoTrace: () => void
  onSelectColor: () => void
  onSelectShape: (shape: ShapeKind) => void
  onSelectText3D: () => void
  onSelectShader: () => void
  onSelectSnow: () => void
}

interface LayerOption {
  id: string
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

const CATEGORIES: CategoryOption[] = [
  { id: 'all', label: 'All', icon: LayoutGrid },
  { id: 'media', label: 'Media', icon: ImageIcon },
  { id: 'shapes', label: 'Shapes', icon: Shapes },
  { id: 'text', label: 'Text', icon: Type },
  { id: '3d', label: '3D', icon: Box },
  { id: 'spectrum', label: 'Spectrum', icon: CircleDot },
  { id: 'effects', label: 'Effects', icon: FlaskConical },
]

const SHAPE_OPTIONS: Array<{
  kind: ShapeKind
  description: string
  keywords: string[]
  icon: ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' | 'false' }>
}> = [
  {
    kind: 'rectangle',
    description: 'Rounded or sharp rectangle fill',
    keywords: ['rect', 'box', 'square', 'rounded'],
    icon: Square,
  },
  {
    kind: 'circle',
    description: 'Perfect circle using equal width and height',
    keywords: ['round', 'dot', 'disc'],
    icon: Circle,
  },
  {
    kind: 'ellipse',
    description: 'Stretched oval with independent axes',
    keywords: ['oval', 'egg'],
    icon: Circle,
  },
  {
    kind: 'triangle',
    description: 'Three-sided polygon',
    keywords: ['polygon', 'delta'],
    icon: Triangle,
  },
  {
    kind: 'star',
    description: 'Multi-point star with adjustable points',
    keywords: ['burst', 'sparkle', 'points'],
    icon: Star,
  },
  {
    kind: 'hexagon',
    description: 'Six-sided polygon',
    keywords: ['hex', 'polygon'],
    icon: Hexagon,
  },
  {
    kind: 'line',
    description: 'Straight stroke with thickness control',
    keywords: ['stroke', 'bar', 'divider'],
    icon: Minus,
  },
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
  onSelectWaveform,
  onSelectStereoTrace,
  onSelectColor,
  onSelectShape,
  onSelectText3D,
  onSelectShader,
  onSelectSnow,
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
        keywords: ['fill', 'gradient', 'background'],
        icon: Palette,
        appButton: 'add-layer-color',
        onSelect: onSelectColor,
      },
      ...SHAPE_OPTIONS.map((shape) => ({
        id: `shape-${shape.kind}` as const,
        category: 'shapes' as const,
        label: SHAPE_KIND_LABELS[shape.kind],
        description: shape.description,
        keywords: ['shape', shape.kind, ...shape.keywords],
        icon: shape.icon,
        appButton: `add-layer-shape-${shape.kind}`,
        onSelect: () => onSelectShape(shape.kind),
      })),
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
        id: 'waveform',
        category: 'spectrum',
        label: LAYER_TYPE_LABELS.waveform,
        description: 'Live audio pulse ribbon',
        keywords: ['waveform', 'pulse', 'ribbon', 'oscilloscope', 'signal'],
        icon: AudioWaveform,
        appButton: 'add-layer-waveform',
        onSelect: onSelectWaveform,
      },
      {
        id: 'stereoTrace',
        category: 'spectrum',
        label: LAYER_TYPE_LABELS.stereoTrace,
        description: 'Stereo XY scope — left × right as a luminous curve',
        keywords: ['lissajous', 'stereo', 'scope', 'xy', 'phase', 'oscilloscope'],
        icon: Activity,
        appButton: 'add-layer-stereo-trace',
        onSelect: onSelectStereoTrace,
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
      {
        id: 'snow',
        category: 'effects',
        label: LAYER_TYPE_LABELS.snow,
        description: 'Soft snowfall overlay for the canvas',
        keywords: [
          'snow',
          'snowflake',
          'winter',
          'weather',
          'atmosphere',
          'overlay',
          'particles',
        ],
        icon: Snowflake,
        appButton: 'add-layer-snow',
        onSelect: onSelectSnow,
      },
    ],
    [
      onSelectCircularBars,
      onSelectWaveform,
      onSelectStereoTrace,
      onSelectColor,
      onSelectShape,
      onSelectImage,
      onSelectShader,
      onSelectSnow,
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
      shapes: 0,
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
      <DialogContent className="add-layer-dialog">
        <DialogHeader className="add-layer-dialog__header">
          <DialogTitle>Add layer</DialogTitle>
          <DialogDescription>Choose a layer type to add to your project.</DialogDescription>
          <div className="add-layer-dialog__search">
            <Search
              className="add-layer-dialog__search-icon"
              aria-hidden
            />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search layer types…"
              className="add-layer-dialog__search-input"
              aria-label="Search layer types"
              autoFocus
            />
          </div>
        </DialogHeader>

        <div className="add-layer-dialog__body">
          <nav
            aria-label="Layer categories"
            className="add-layer-dialog__nav"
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
                    'add-layer-dialog__nav-btn',
                    active && 'add-layer-dialog__nav-btn--active',
                  )}
                  aria-pressed={active}
                  onClick={() => setCategory(item.id)}
                >
                  <Icon className="add-layer-dialog__nav-icon" aria-hidden />
                  <span className="add-layer-dialog__nav-label">{item.label}</span>
                  <span className="add-layer-dialog__nav-count">
                    {count}
                  </span>
                </button>
              )
            })}
          </nav>

          <div className="add-layer-dialog__grid-wrap">
            {filtered.length === 0 ? (
              <p className="add-layer-dialog__empty">
                {`No layer types match "${search.trim()}".`}
              </p>
            ) : (
              <div className="add-layer-dialog__grid">
                {filtered.map((option) => {
                  const Icon = option.icon
                  return (
                    <Button
                      key={option.id}
                      type="button"
                      variant="outline"
                      appButton={option.appButton}
                      className="layer-type-card"
                      onClick={option.onSelect}
                    >
                      <Icon className="layer-type-card__icon" aria-hidden />
                      <span className="layer-type-card__name">{option.label}</span>
                      <span className="layer-type-card__desc">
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
