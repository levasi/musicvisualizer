'use client'

import { useEffect, useMemo, useState, type ComponentType } from 'react'
import {
  Activity,
  AudioLines,
  AudioWaveform,
  Box,
  CassetteTape,
  CircleDot,
  CloudFog,
  Cloudy,
  Lightbulb,
  Disc3,
  Film,
  FlaskConical,
  ImageIcon,
  LayoutGrid,
  Palette,
  Search,
  Shapes,
  Snowflake,
  Sparkles,
  Timer,
  Type,
} from 'lucide-react'
import { LayerTypeCard } from '@/components/visualizer/LayerTypeCard/LayerTypeCard'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'
import { listAddableLayerCatalog } from '@/layers/registry'
import type { LayerType } from '@/layers/shared/base'
import styles from './AddLayerDialog.module.scss'

type LayerCategoryId = 'all' | 'media' | 'shapes' | 'text' | '3d' | 'spectrum' | 'effects'

interface AddLayerDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Called with the catalog type the user picked. */
  onSelect: (type: LayerType) => void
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

const CATALOG_ICONS: Record<
  string,
  ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' | 'false' }>
> = {
  image: ImageIcon,
  video: Film,
  color: Palette,
  shape: Shapes,
  text: Type,
  timer: Timer,
  text3d: Box,
  circularBars: CircleDot,
  waveform: AudioWaveform,
  stereoTrace: Activity,
  shader: FlaskConical,
  snow: Snowflake,
  discoLights: Disc3,
  stars: Sparkles,
  spectrogram: AudioLines,
  mist: CloudFog,
  mist3d: Cloudy,
  lights3d: Lightbulb,
  cassette: CassetteTape,
}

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
  onSelect,
}: AddLayerDialogProps) {
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState<LayerCategoryId>('all')

  useEffect(() => {
    if (!open) return
    setSearch('')
    setCategory('all')
  }, [open])

  const options = useMemo<LayerOption[]>(() => {
    const fromRegistry: LayerOption[] = listAddableLayerCatalog().flatMap((entry) => {
      const icon = CATALOG_ICONS[entry.catalog.icon] ?? LayoutGrid
      return [
        {
          id: entry.type,
          category: entry.catalog.category,
          label: entry.label,
          description: entry.catalog.description,
          keywords: entry.catalog.keywords,
          icon,
          appButton: entry.catalog.appButton,
          onSelect: () => onSelect(entry.type),
        },
      ]
    })

    // Stable UX order: media → shapes → text → 3d → spectrum → effects
    const order: LayerCategoryId[] = ['media', 'shapes', 'text', '3d', 'spectrum', 'effects']
    fromRegistry.sort((a, b) => {
      const ai = order.indexOf(a.category)
      const bi = order.indexOf(b.category)
      if (ai !== bi) return ai - bi
      return a.label.localeCompare(b.label)
    })
    return fromRegistry
  }, [onSelect])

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
      <DialogContent className={styles.dialog}>
        <DialogHeader className={styles.header}>
          <DialogTitle>Add layer</DialogTitle>
          <DialogDescription>Choose a layer type to add to your project.</DialogDescription>
          <div className={styles.search}>
            <Search
              className={styles.searchIcon}
              aria-hidden
            />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search layer types…"
              className={styles.searchInput}
              aria-label="Search layer types"
              autoFocus
            />
          </div>
        </DialogHeader>

        <div className={styles.body}>
          <nav
            aria-label="Layer categories"
            className={cn(styles.nav, 'ui-scrollbar')}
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
                    styles.navBtn,
                    active && styles.navBtnActive,
                  )}
                  aria-pressed={active}
                  onClick={() => setCategory(item.id)}
                >
                  <Icon className={styles.navIcon} aria-hidden />
                  <span className={styles.navLabel}>{item.label}</span>
                  <span className={styles.navCount}>
                    {count}
                  </span>
                </button>
              )
            })}
          </nav>

          <div className={cn(styles.gridWrap, 'ui-scrollbar')}>
            {filtered.length === 0 ? (
              <p className={styles.empty}>
                {`No layer types match "${search.trim()}".`}
              </p>
            ) : (
              <div className={styles.grid}>
                {filtered.map((option) => (
                  <LayerTypeCard
                    key={option.id}
                    icon={option.icon}
                    name={option.label}
                    description={option.description}
                    appButton={option.appButton}
                    onClick={option.onSelect}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
