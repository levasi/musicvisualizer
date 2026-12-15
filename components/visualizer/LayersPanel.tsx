'use client'

import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { VisualizerSettingsPatch } from '@/lib/hooks/useVisualizerSettings'
import type { VisualizerSettings } from '@/types/visualizer'
import { ProjectBpmContext } from '@/layers/shared/fields/projectBpmContext'
import {
  createImageLayer,
  createVideoLayer,
  createTextLayer,
  createTimerLayer,
  createCircularBarsLayer,
  createWaveformLayer,
  createStereoTraceLayer,
  createSnowLayer,
  createStarsLayer,
  createSpectrogramLayer,
  createMistLayer,
  createMist3DLayer,
  createCassetteLayer,
  createColorLayer,
  createShapeLayer,
  createShaderLayer,
  resetCircularBarsToFactory,
  resetWaveformToFactory,
  resetStereoTraceToFactory,
  resetSnowToFactory,
  resetStarsToFactory,
  resetSpectrogramToFactory,
  resetMistToFactory,
  resetMist3DToFactory,
  resetCassetteToFactory,
  resetImageToFactory,
  resetVideoToFactory,
  resetTextToFactory,
  resetTimerToFactory,
  resetColorToFactory,
  resetShapeToFactory,
  IMAGE_LAYER_DEFAULTS,
  VIDEO_LAYER_DEFAULTS,
  LAYER_TYPE_LABELS,
  SHADER_LAYER_DEFAULTS,
  OBJECT3D_LAYER_DEFAULTS,
  type ImageLayer,
  type VideoLayer,
  type LayerAudioAnimation,
  type TextLayer,
  type TimerLayer,
  type CircularBarsLayer,
  type WaveformLayer,
  type StereoTraceLayer,
  type SnowLayer,
  type StarsLayer,
  type SpectrogramLayer,
  type MistLayer,
  type Mist3DLayer,
  type CassetteLayer,
  type ColorLayer,
  type ShapeLayer,
  type Object3DLayer,
  type Text3DLayer,
  type ShaderLayer,
  type SpecificLayer,
  type VisualizerLayer,
  clampLayerName,
  limitLayerNameLength,
  LAYER_NAME_MAX_LENGTH,
} from '@/types/layers'
import { isSpecificLayer } from '@/types/specificLayer'
import type { ShaderPreset } from '@/types/shaderPreset'
import { defaultShaderUniformValues } from '@/types/shaderPreset'
import { useShaderPresets } from '@/lib/hooks/useShaderPresets'
import { useObject3DTemplates } from '@/lib/hooks/useObject3DTemplates'
import type { Object3DTemplate } from '@/types/object3dTemplate'
import { createObject3DLayerFromTemplate, migrateText3DLayerToObject3D } from '@/utils/object3dResolve'
import type { LayerParamModulations } from '@/types/layerParamModulation'
import { duplicateLayer, insertLayerAfter, moveLayerToIndex, removeLayer, updateLayer } from '@/layers/shared/layers'
import { resolveSelectedLayerIds, selectOnlyLayer, toggleLayerInSelection } from '@/layers/shared/layerSelection'
import { registerImageBlobSource } from '@/layers/shared/layerImageBlobStore'
import {
  resetLayerParamModulations,
} from '@/layers/shared/layerParamModulation'
import {
  buildLayerBaselineMap,
  isLayerAtResetBaseline,
  layerResetValue,
} from '@/layers/shared/layerResetBaseline'
import { AddLayerDialog } from '@/components/visualizer/AddLayerDialog/AddLayerDialog'
import { SpecificLayerSettings } from '@/layers/specific/Settings'
import { CircularBarsLayerSettings } from '@/layers/circularBars/Settings'
import { WaveformLayerSettings } from '@/layers/waveform/Settings'
import { StereoTraceLayerSettings } from '@/layers/stereoTrace/Settings'
import { SnowLayerSettings } from '@/layers/snow/Settings'
import { StarsLayerSettings } from '@/layers/stars/Settings'
import { SpectrogramLayerSettings } from '@/layers/spectrogram/Settings'
import { MistLayerSettings } from '@/layers/mist/Settings'
import { Mist3DLayerSettings } from '@/layers/mist3d/Settings'
import { CassetteLayerSettings } from '@/layers/cassette/Settings'
import { ColorLayerSettings } from '@/layers/color/Settings'
import { ShapeLayerSettings } from '@/layers/shape/Settings'
import { Object3DLayerSettings } from '@/layers/object3d/Settings'
import { ShaderLayerSettings } from '@/layers/shader/Settings'
import { ImageLayerSettings } from '@/layers/image/Settings'
import { VideoLayerSettings } from '@/layers/video/Settings'
import { TextLayerSettings } from '@/layers/text/Settings'
import { TimerLayerSettings } from '@/layers/timer/Settings'
import { ShaderPresetPickerDialog } from '@/components/visualizer/ShaderPresetPickerDialog'
import { Object3DPresetPickerDialog } from '@/components/visualizer/Object3DPresetPickerDialog'
import { studioLayerOptionsSurfaceClassName } from '@/layers/shared/fields/layerOptionsLayout'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { Card, CardHeader, CardTitle } from '@/components/ui/card'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Activity,
  AudioLines,
  AudioWaveform,
  CircleDot,
  Box,
  Film,
  FlaskConical,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  MoreVertical,
  Shapes,
  CassetteTape,
  CloudFog,
  Cloudy,
  Snowflake,
  Sparkles,
  Trash2,
  Lock,
  LockOpen,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { appBtn } from '@/utils/appButton'

const layerFieldResetBtnClass = cn(appBtn('layer-field-reset'), 'layer-field-reset')

const BEFORE_FIRST_LAYER_INDEX = -1

// The header thumbnail is both a click target (expand / shift-select, handled by the header)
// and the drag handle: a press only becomes a reorder drag once it travels this far.
const REORDER_DRAG_THRESHOLD_PX = 4

/** Layer types with a dedicated header thumbnail; anything else gets the dashed "?" placeholder. */
const THUMB_LAYER_TYPES = new Set<string>([
  'image', 'video', 'text', 'timer', 'specific', 'circularBars', 'waveform', 'stereoTrace',
  'snow', 'mist', 'mist3d', 'stars', 'spectrogram', 'cassette', 'color', 'shape', 'text3d', 'object3d', 'shader',
])

const EMPTY_LAYER_AUDIO_ANIMATION: LayerAudioAnimation = {
  scale: [],
  position: [],
  rotation: [],
  opacity: [],
}

export interface LayersPanelProps {
  settings: VisualizerSettings
  onUpdateSettings: (partial: VisualizerSettingsPatch) => void
  onLayerImage: (payload: { layerId: string; url: string }) => void
  className?: string
  variant?: 'default' | 'studio'
  /** Loaded project snapshot — reset icons compare against this instead of factory defaults. */
  baselineLayers?: VisualizerLayer[]
}

function asImage(layer: VisualizerLayer): ImageLayer {
  return layer as ImageLayer
}

function asVideo(layer: VisualizerLayer): VideoLayer {
  return layer as VideoLayer
}

function asText(layer: VisualizerLayer): TextLayer {
  return layer as TextLayer
}

function asTimer(layer: VisualizerLayer): TimerLayer {
  return layer as TimerLayer
}

function asSpecific(layer: VisualizerLayer): SpecificLayer | null {
  return isSpecificLayer(layer) ? layer : null
}

function asCircularBars(layer: VisualizerLayer): CircularBarsLayer {
  return layer as CircularBarsLayer
}

function asWaveform(layer: VisualizerLayer): WaveformLayer {
  return layer as WaveformLayer
}

function asStereoTrace(layer: VisualizerLayer): StereoTraceLayer {
  return layer as StereoTraceLayer
}

function asSnow(layer: VisualizerLayer): SnowLayer {
  return layer as SnowLayer
}

function asMist(layer: VisualizerLayer): MistLayer {
  return layer as MistLayer
}

function asMist3D(layer: VisualizerLayer): Mist3DLayer {
  return layer as Mist3DLayer
}

function asStars(layer: VisualizerLayer): StarsLayer {
  return layer as StarsLayer
}

function asSpectrogram(layer: VisualizerLayer): SpectrogramLayer {
  return layer as SpectrogramLayer
}

function asCassette(layer: VisualizerLayer): CassetteLayer {
  return layer as CassetteLayer
}

function asColor(layer: VisualizerLayer): ColorLayer {
  return layer as ColorLayer
}

function asShape(layer: VisualizerLayer): ShapeLayer {
  return layer as ShapeLayer
}

function asText3D(layer: VisualizerLayer): Text3DLayer {
  return layer as Text3DLayer
}

function asObject3D(layer: VisualizerLayer): Object3DLayer {
  if (layer.type === 'object3d') return layer as Object3DLayer
  return migrateText3DLayerToObject3D(layer as Text3DLayer)
}

function asShader(layer: VisualizerLayer): ShaderLayer {
  return layer as ShaderLayer
}

function layerLabel(layer: VisualizerLayer) {
  return LAYER_TYPE_LABELS[layer.type] ?? layer.type
}

function layerHasContent(layer: VisualizerLayer) {
  if (layer.type === 'image') return !!asImage(layer).imageUrl
  if (layer.type === 'video') return !!asVideo(layer).videoUrl
  if (layer.type === 'text') return !!asText(layer).text.trim()
  if (layer.type === 'timer') return true
  if (layer.type === 'specific') return true
  if (layer.type === 'circularBars') return true
  if (layer.type === 'waveform') return true
  if (layer.type === 'stereoTrace') return true
  if (layer.type === 'snow') return true
  if (layer.type === 'stars') return true
  if (layer.type === 'spectrogram') return true
  if (layer.type === 'mist') return true
  if (layer.type === 'mist3d') return true
  if (layer.type === 'cassette') return true
  if (layer.type === 'color') return true
  if (layer.type === 'shape') return true
  if (layer.type === 'text3d') return !!asText3D(layer).text.trim()
  if (layer.type === 'object3d') return true
  if (layer.type === 'shader') return !!asShader(layer).presetId
  return false
}

const layerNameInputClassName = 'layer-name-input'

function LayerNameInput({
  layerId,
  value,
  onCommit,
}: {
  layerId: string
  value: string
  onCommit: (name: string) => void
}) {
  const [draft, setDraft] = useState(() => clampLayerName(value))
  const [isFocused, setIsFocused] = useState(false)
  const [tooltipOpen, setTooltipOpen] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const storedName = clampLayerName(value)
  const fullName = storedName || draft.trim()
  // Size to the text; CSS caps it at the space the header has left and adds an ellipsis.
  const visibleChars = Math.min(Math.max(draft.length || 1, 1), LAYER_NAME_MAX_LENGTH)

  useEffect(() => {
    setDraft(clampLayerName(value))
    setIsFocused(false)
  }, [layerId])

  useEffect(() => {
    if (!isFocused) setDraft(clampLayerName(value))
  }, [isFocused, value])

  // Same element tree whether focused or not, so focusing never remounts the input.
  return (
    <Tooltip
      open={tooltipOpen && !isFocused}
      onOpenChange={(open) => {
        // Only offer the full name when the title is actually cut off.
        const el = inputRef.current
        setTooltipOpen(open && !!el && el.scrollWidth > el.clientWidth)
      }}
    >
      <TooltipTrigger asChild>
        <span className="layer-name-input-label">
          <Input
            ref={inputRef}
            type="text"
            className={cn(layerNameInputClassName, !isFocused && 'layer-name-input-truncated')}
            style={{ width: `${visibleChars}ch` }}
            value={draft}
            maxLength={LAYER_NAME_MAX_LENGTH}
            onClick={(e) => e.stopPropagation()}
            onFocus={() => {
              setTooltipOpen(false)
              setDraft(clampLayerName(value))
              setIsFocused(true)
            }}
            onBlur={() => {
              setIsFocused(false)
              const next = clampLayerName(draft)
              setDraft(next)
              if (next !== clampLayerName(value)) onCommit(next)
            }}
            onKeyDown={(e) => {
              e.stopPropagation()
              if (e.key === 'Enter') {
                e.currentTarget.blur()
              }
            }}
            onChange={(e) => setDraft(limitLayerNameLength(e.target.value))}
          />
        </span>
      </TooltipTrigger>
      <TooltipContent side="top" className="layer-tooltip">
        {fullName}
      </TooltipContent>
    </Tooltip>
  )
}

function LayersPanelInner({
  settings,
  onUpdateSettings,
  onLayerImage,
  className,
  variant = 'default',
  baselineLayers,
}: LayersPanelProps) {
  const isStudio = variant === 'studio'
  const baselineById = useMemo(() => buildLayerBaselineMap(baselineLayers), [baselineLayers])
  const imageInputRef = useRef<HTMLInputElement>(null)
  const videoInputRef = useRef<HTMLInputElement>(null)
  const scrollContainerRef = useRef<HTMLDivElement>(null)
  const [isImageDragging, setIsImageDragging] = useState(false)
  const [isVideoDragging, setIsVideoDragging] = useState(false)
  const [reorderDrag, setReorderDrag] = useState<{
    id: string
    fromIndex: number
    rows: { top: number; height: number }[]
    /** Pointer Y at drag start, in scroll-content coordinates. */
    startY: number
    /** Layer ids in list order at drag start; the drag is void if this changes. */
    orderKey: string
  } | null>(null)
  /** Index the dragged layer would land at if dropped now. */
  const [reorderTargetIndex, setReorderTargetIndex] = useState<number | null>(null)
  // The pointer position lives in refs and the dragged row is moved imperatively, so a
  // pointermove only re-renders the panel when the landing slot actually changes.
  const reorderDragRef = useRef<typeof reorderDrag>(null)
  const reorderTargetIndexRef = useRef<number | null>(null)
  const reorderDraggedRowRef = useRef<HTMLElement | null>(null)
  const reorderClientYRef = useRef<number | null>(null)
  /** Pointer pressed on a thumbnail that has not yet moved far enough to start a drag. */
  const reorderPressRef = useRef<{
    layerId: string
    fromIndex: number
    x: number
    y: number
  } | null>(null)
  const reorderSuppressClickRef = useRef(false)
  const [uploadTargetLayerId, setUploadTargetLayerId] = useState<string | null>(null)
  const [videoUploadTargetLayerId, setVideoUploadTargetLayerId] = useState<string | null>(null)
  const [expandedLayers, setExpandedLayers] = useState<Record<string, boolean>>({})
  const [addLayerAfterIndex, setAddLayerAfterIndex] = useState<number | null>(null)
  const [shaderPickerAfterIndex, setShaderPickerAfterIndex] = useState<number | null>(null)
  const [object3dPickerAfterIndex, setObject3dPickerAfterIndex] = useState<number | null>(null)
  const { presets: shaderPresets } = useShaderPresets()
  const { templates: object3dTemplates } = useObject3DTemplates()
  const prevSelectedLayerIdRef = useRef<string | null>(settings.selectedLayerId)

  const layers = settings.layers ?? []
  const frequencyBands = settings.frequencyBands ?? []
  const projectBpm = settings.projectBpm ?? 0
  const projectBpmContext = useMemo(
    () => ({ value: projectBpm, onChange: (value: number) => onUpdateSettings({ projectBpm: value }) }),
    [projectBpm, onUpdateSettings],
  )
  const selectedId = settings.selectedLayerId
  const selectedIds = resolveSelectedLayerIds(settings)
  const selectedIdSet = useMemo(() => new Set(selectedIds), [selectedIds])

  const patch = useCallback(
    (partial: VisualizerSettingsPatch) => {
      onUpdateSettings(partial)
    },
    [onUpdateSettings],
  )

  const setLayers = useCallback(
    (next: VisualizerLayer[], selected?: string | null) => {
      onUpdateSettings((prev) => ({
        layers: next,
        ...(selected !== undefined
          ? selectOnlyLayer(selected)
          : {
              selectedLayerId: prev.selectedLayerId,
              selectedLayerIds: prev.selectedLayerIds,
            }),
      }))
    },
    [onUpdateSettings],
  )

  const isExpanded = useCallback(
    (layerId: string) => expandedLayers[layerId] === true,
    [expandedLayers],
  )

  const setExpanded = useCallback((layerId: string, open: boolean) => {
    setExpandedLayers((prev) => ({ ...prev, [layerId]: open }))
  }, [])

  const patchLayer = useCallback(
    (layerId: string, partial: Partial<VisualizerLayer>) => {
      onUpdateSettings((prev) => ({
        layers: updateLayer(prev.layers ?? [], layerId, partial) as VisualizerLayer[],
      }))
    },
    [onUpdateSettings],
  )

  const patchLayerModulations = useCallback(
    (layerId: string, paramModulations: LayerParamModulations) => {
      patchLayer(layerId, {
        paramModulations,
        audioAnimation: { ...EMPTY_LAYER_AUDIO_ANIMATION },
      })
    },
    [patchLayer],
  )

  const applyImageToLayer = useCallback(
    (layerId: string, file: File) => {
      const url = URL.createObjectURL(file)
      registerImageBlobSource(url, file)
      onUpdateSettings((prev) => {
        const currentLayers = prev.layers ?? []
        const existing = currentLayers.find((l) => l.id === layerId)
        const imagePatch: Partial<ImageLayer> = { imageUrl: url }
        if (existing?.type === 'image' && !layerHasContent(existing)) {
          imagePatch.name = clampLayerName(file.name.replace(/\.[^.]+$/, '') || existing.name)
          imagePatch.fit = IMAGE_LAYER_DEFAULTS.fit
          imagePatch.scale = IMAGE_LAYER_DEFAULTS.scale
        }
        return {
          layers: updateLayer(currentLayers, layerId, imagePatch) as VisualizerLayer[],
          ...selectOnlyLayer(layerId),
        }
      })
      onLayerImage({ layerId, url })
    },
    [onLayerImage, onUpdateSettings],
  )

  const applyImageUrlToLayer = useCallback(
    (layerId: string, url: string) => {
      onUpdateSettings((prev) => {
        const currentLayers = prev.layers ?? []
        const existing = currentLayers.find((l) => l.id === layerId)
        const imagePatch: Partial<ImageLayer> = { imageUrl: url }
        if (existing?.type === 'image' && !layerHasContent(existing)) {
          const pathName = url.split('/').pop()?.split('?')[0]
          let base = ''
          if (pathName) {
            try {
              base = decodeURIComponent(pathName).replace(/\.[^.]+$/, '')
            } catch {
              base = pathName.replace(/\.[^.]+$/, '')
            }
          }
          imagePatch.name = clampLayerName(base || existing.name)
          imagePatch.fit = IMAGE_LAYER_DEFAULTS.fit
          imagePatch.scale = IMAGE_LAYER_DEFAULTS.scale
        }
        return {
          layers: updateLayer(currentLayers, layerId, imagePatch) as VisualizerLayer[],
          ...selectOnlyLayer(layerId),
        }
      })
      onLayerImage({ layerId, url })
    },
    [onLayerImage, onUpdateSettings],
  )

  const applyVideoToLayer = useCallback(
    (layerId: string, file: File) => {
      const url = URL.createObjectURL(file)
      registerImageBlobSource(url, file)
      onUpdateSettings((prev) => {
        const currentLayers = prev.layers ?? []
        const existing = currentLayers.find((l) => l.id === layerId)
        const videoPatch: Partial<VideoLayer> = { videoUrl: url }
        if (existing?.type === 'video' && !layerHasContent(existing)) {
          videoPatch.name = clampLayerName(file.name.replace(/\.[^.]+$/, '') || existing.name)
          videoPatch.fit = VIDEO_LAYER_DEFAULTS.fit
          videoPatch.scale = VIDEO_LAYER_DEFAULTS.scale
        }
        return {
          layers: updateLayer(currentLayers, layerId, videoPatch) as VisualizerLayer[],
          ...selectOnlyLayer(layerId),
        }
      })
      onLayerImage({ layerId, url })
    },
    [onLayerImage, onUpdateSettings],
  )

  const toggleAccordion = useCallback(
    (layerId: string) => {
      const willExpand = !isExpanded(layerId)
      setExpanded(layerId, willExpand)
      if (willExpand) {
        patch(selectOnlyLayer(layerId))
      }
    },
    [isExpanded, patch, setExpanded],
  )

  const toggleVisibility = useCallback(
    (layer: VisualizerLayer, e: React.MouseEvent) => {
      e.stopPropagation()
      setLayers(updateLayer(layers, layer.id, { visible: !layer.visible }))
    },
    [layers, setLayers],
  )

  const toggleLock = useCallback(
    (layer: VisualizerLayer, e: React.MouseEvent) => {
      e.stopPropagation()
      patchLayer(layer.id, { locked: !layer.locked })
    },
    [patchLayer],
  )

  const deleteLayer = useCallback(
    (id: string) => {
      const next = removeLayer(layers, id)
      setExpandedLayers((prev) => {
        const nextExpanded = { ...prev }
        delete nextExpanded[id]
        return nextExpanded
      })
      const remainingSelected = selectedIds.filter((selected) => selected !== id)
      if (remainingSelected.length > 0) {
        patch({
          layers: next,
          selectedLayerIds: remainingSelected,
          selectedLayerId: remainingSelected[remainingSelected.length - 1]!,
        })
        return
      }
      patch({
        layers: next,
        ...selectOnlyLayer(next.length ? next[next.length - 1]!.id : null),
      })
    },
    [layers, patch, selectedIds],
  )

  const deleteSelectedLayers = useCallback(() => {
    if (selectedIds.length === 0) return
    if (selectedIds.length === 1) {
      deleteLayer(selectedIds[0]!)
      return
    }
    const removeSet = new Set(selectedIds)
    const next = layers.filter((layer) => !removeSet.has(layer.id))
    setExpandedLayers((prev) => {
      const nextExpanded = { ...prev }
      for (const id of removeSet) delete nextExpanded[id]
      return nextExpanded
    })
    patch({
      layers: next,
      ...selectOnlyLayer(next.length ? next[next.length - 1]!.id : null),
    })
  }, [deleteLayer, layers, patch, selectedIds])

  const duplicateSelectedLayers = useCallback(() => {
    if (selectedIds.length === 0) return

    const selectedSet = new Set(selectedIds)
    const ordered = layers.filter((layer) => selectedSet.has(layer.id))
    if (ordered.length === 0) return

    let next = [...layers]
    const newIds: string[] = []

    // Insert each copy immediately after its source (process bottom-up so indices stay stable).
    for (let i = ordered.length - 1; i >= 0; i -= 1) {
      const source = ordered[i]!
      const sourceIndex = next.findIndex((layer) => layer.id === source.id)
      if (sourceIndex < 0) continue
      const copy = duplicateLayer(source)
      next = insertLayerAfter(next, sourceIndex, copy)
      newIds.unshift(copy.id)
    }

    if (newIds.length === 0) return

    setExpandedLayers((prev) => {
      const nextExpanded = { ...prev }
      for (const id of newIds) nextExpanded[id] = true
      return nextExpanded
    })

    patch({
      layers: next,
      selectedLayerIds: newIds,
      selectedLayerId: newIds[newIds.length - 1]!,
    })
  }, [layers, patch, selectedIds])

  const nudgeSelectedLayers = useCallback(
    (deltaX: number, deltaY: number) => {
      if (selectedIds.length === 0) return
      if (deltaX === 0 && deltaY === 0) return

      const selectedSet = new Set(selectedIds)
      let changed = false
      const next = layers.map((layer) => {
        if (!selectedSet.has(layer.id) || layer.locked) return layer
        if (!('offsetX' in layer) || !('offsetY' in layer)) return layer
        const offsetX = Math.min(1, Math.max(-1, (layer.offsetX ?? 0) + deltaX))
        const offsetY = Math.min(1, Math.max(-1, (layer.offsetY ?? 0) + deltaY))
        if (offsetX === layer.offsetX && offsetY === layer.offsetY) return layer
        changed = true
        return { ...layer, offsetX, offsetY } as VisualizerLayer
      })
      if (changed) setLayers(next)
    },
    [layers, selectedIds, setLayers],
  )

  const moveSelectedLayersInList = useCallback(
    (direction: -1 | 1) => {
      if (selectedIds.length === 0 || layers.length < 2) return

      const selectedSet = new Set(selectedIds)
      const indices = layers
        .map((layer, index) => (selectedSet.has(layer.id) ? index : -1))
        .filter((index) => index >= 0)

      if (indices.length === 0) return
      if (direction < 0 && indices[0] === 0) return
      if (direction > 0 && indices[indices.length - 1] === layers.length - 1) return

      const next = [...layers]
      if (direction < 0) {
        for (const index of indices) {
          const current = next[index]!
          next[index] = next[index - 1]!
          next[index - 1] = current
        }
      } else {
        for (let i = indices.length - 1; i >= 0; i -= 1) {
          const index = indices[i]!
          const current = next[index]!
          next[index] = next[index + 1]!
          next[index + 1] = current
        }
      }

      setLayers(next)
    },
    [layers, selectedIds, setLayers],
  )

  useEffect(() => {
    const isEditableTarget = (target: EventTarget | null) => {
      if (!(target instanceof HTMLElement)) return false
      if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) return true
      if (target instanceof HTMLSelectElement) return true
      if (target.isContentEditable) return true
      return !!target.closest('[contenteditable="true"], [role="dialog"], [data-confirm-dialog]')
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return
      if (isEditableTarget(event.target)) return
      if (selectedIds.length === 0) return
      // A reorder drag works from a snapshot of the list: don't change the list under it.
      if (reorderDragRef.current) return

      const mod = event.metaKey || event.ctrlKey
      const key = event.key.toLowerCase()

      if (mod && key === 'd') {
        event.preventDefault()
        duplicateSelectedLayers()
        return
      }

      if (mod && (event.key === 'ArrowUp' || event.key === 'ArrowDown')) {
        event.preventDefault()
        moveSelectedLayersInList(event.key === 'ArrowUp' ? -1 : 1)
        return
      }

      if (
        event.key === 'ArrowUp' ||
        event.key === 'ArrowDown' ||
        event.key === 'ArrowLeft' ||
        event.key === 'ArrowRight'
      ) {
        event.preventDefault()
        const step = event.shiftKey ? 0.1 : 0.01
        const deltaX =
          event.key === 'ArrowLeft' ? -step : event.key === 'ArrowRight' ? step : 0
        const deltaY =
          event.key === 'ArrowDown' ? -step : event.key === 'ArrowUp' ? step : 0
        nudgeSelectedLayers(deltaX, deltaY)
        return
      }

      if (event.key === 'Backspace' || event.key === 'Delete') {
        event.preventDefault()
        deleteSelectedLayers()
      }
    }

    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [
    deleteSelectedLayers,
    duplicateSelectedLayers,
    moveSelectedLayersInList,
    nudgeSelectedLayers,
    selectedIds.length,
  ])

  const cancelReorderDrag = useCallback(() => {
    // React never styles the dragged row (see reorderOffsetFor), so reset it by hand.
    if (reorderDraggedRowRef.current) reorderDraggedRowRef.current.style.transform = ''
    reorderDraggedRowRef.current = null
    reorderDragRef.current = null
    reorderTargetIndexRef.current = null
    reorderClientYRef.current = null
    setReorderDrag(null)
    setReorderTargetIndex(null)
  }, [])

  /** Move the dragged row to the pointer and update the landing slot if it changed. */
  const updateReorderPointer = useCallback((pointerY: number) => {
    const drag = reorderDragRef.current
    if (!drag) return
    const { fromIndex, rows, startY } = drag
    const dragged = rows[fromIndex]
    if (!dragged) return
    const delta = pointerY - startY
    if (reorderDraggedRowRef.current) {
      reorderDraggedRowRef.current.style.transform = `translateY(${delta}px)`
    }
    const center = dragged.top + dragged.height / 2 + delta
    let target = 0
    rows.forEach((row, i) => {
      if (i !== fromIndex && row.top + row.height / 2 < center) target++
    })
    if (target !== reorderTargetIndexRef.current) {
      reorderTargetIndexRef.current = target
      setReorderTargetIndex(target)
    }
  }, [])

  // Undo, toolbar actions or remote edits can add, remove or reorder layers mid-drag; the
  // snapshot (indices and row geometry) would then be wrong, so drop the drag instead.
  // Compared by id order, so ordinary setting edits don't cancel it.
  const layerOrderKey = layers.map((layer) => layer.id).join('\n')
  useEffect(() => {
    const drag = reorderDragRef.current
    if (drag && drag.orderKey !== layerOrderKey) cancelReorderDrag()
  }, [layerOrderKey, cancelReorderDrag])

  /** Start a reorder drag of `layerId`, measured from where the press began. */
  const startReorderDrag = useCallback(
    (handle: HTMLElement, layerId: string, fromIndex: number, pressClientY: number) => {
      const container = scrollContainerRef.current
      if (!container) return false

      // Snapshot row geometry (scroll-content coordinates) before anything moves, so the
      // landing slot is computed against the original layout, not the live preview.
      const containerTop = container.getBoundingClientRect().top - container.scrollTop
      const rowElements = Array.from(
        container.querySelectorAll<HTMLElement>(':scope > [data-layer-id]'),
      )
      const rows = rowElements.map((row) => {
        const rect = row.getBoundingClientRect()
        return { top: rect.top - containerTop, height: rect.height }
      })
      const orderKey = rowElements.map((row) => row.dataset.layerId ?? '').join('\n')
      const startY = pressClientY - containerTop
      const drag = { id: layerId, fromIndex, rows, startY, orderKey }
      reorderDragRef.current = drag
      reorderTargetIndexRef.current = fromIndex
      reorderDraggedRowRef.current = handle.closest<HTMLElement>('[data-layer-id]')
      reorderClientYRef.current = pressClientY
      setReorderDrag(drag)
      setReorderTargetIndex(fromIndex)
      return true
    },
    [],
  )

  const handleReorderPointerDown = useCallback(
    (e: React.PointerEvent<HTMLElement>, layerId: string, fromIndex: number) => {
      if (e.button !== 0) return
      // No preventDefault: the click that follows a still press must reach the header.
      e.currentTarget.setPointerCapture(e.pointerId)
      reorderPressRef.current = { layerId, fromIndex, x: e.clientX, y: e.clientY }
      reorderSuppressClickRef.current = false
    },
    [],
  )

  const handleReorderPointerMove = useCallback(
    (e: React.PointerEvent<HTMLElement>) => {
      if (!reorderDragRef.current) {
        const press = reorderPressRef.current
        if (!press) return
        const moved = Math.hypot(e.clientX - press.x, e.clientY - press.y)
        if (moved < REORDER_DRAG_THRESHOLD_PX) return
        if (!startReorderDrag(e.currentTarget, press.layerId, press.fromIndex, press.y)) return
      }
      const container = scrollContainerRef.current
      if (!container) return
      reorderClientYRef.current = e.clientY
      updateReorderPointer(
        e.clientY - container.getBoundingClientRect().top + container.scrollTop,
      )
    },
    [startReorderDrag, updateReorderPointer],
  )

  const handleReorderPointerUp = useCallback(
    (e: React.PointerEvent<HTMLElement>) => {
      reorderPressRef.current = null
      const drag = reorderDragRef.current
      if (!drag) return
      // A drag ended here: swallow the click the browser fires next.
      reorderSuppressClickRef.current = true
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId)
      }
      const target = reorderTargetIndexRef.current
      // Clear the drag first so the list change below doesn't trip the mid-drag guard.
      cancelReorderDrag()
      if (target !== null && target !== drag.fromIndex) {
        setLayers(moveLayerToIndex(layers, drag.id, target))
      }
    },
    [cancelReorderDrag, layers, setLayers],
  )

  // While reordering: Escape cancels, and the list auto-scrolls when the cursor nears an edge.
  const isReordering = reorderDrag !== null
  useEffect(() => {
    if (!isReordering) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') cancelReorderDrag()
    }
    window.addEventListener('keydown', onKeyDown)

    let frame = 0
    const EDGE = 48
    const MAX_SPEED = 14
    const tick = () => {
      const container = scrollContainerRef.current
      const clientY = reorderClientYRef.current
      if (container && clientY !== null) {
        const rect = container.getBoundingClientRect()
        let speed = 0
        if (clientY < rect.top + EDGE) speed = -MAX_SPEED * Math.min(1, (rect.top + EDGE - clientY) / EDGE)
        else if (clientY > rect.bottom - EDGE)
          speed = MAX_SPEED * Math.min(1, (clientY - (rect.bottom - EDGE)) / EDGE)
        if (speed !== 0) {
          const before = container.scrollTop
          container.scrollTop += speed
          if (container.scrollTop !== before) {
            updateReorderPointer(clientY - rect.top + container.scrollTop)
          }
        }
      }
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      cancelAnimationFrame(frame)
    }
  }, [cancelReorderDrag, isReordering, updateReorderPointer])

  /**
   * Vertical preview offset for a row while a reorder drag is in progress. `null` for the
   * dragged row itself: updateReorderPointer moves it directly, and React must not touch it.
   */
  const reorderOffsetFor = (index: number): number | null => {
    if (!reorderDrag || reorderTargetIndex === null) return 0
    const { fromIndex, rows } = reorderDrag
    if (index === fromIndex) return null
    const height = rows[fromIndex]?.height ?? 0
    const to = reorderTargetIndex
    if (to > fromIndex && index > fromIndex && index <= to) return -height
    if (to < fromIndex && index >= to && index < fromIndex) return height
    return 0
  }

  /** Where the dropped row will sit: shown as a placeholder in the gap the other rows open. */
  const reorderPlaceholder = (() => {
    if (!reorderDrag || reorderTargetIndex === null) return null
    const { fromIndex, rows } = reorderDrag
    const others = rows.filter((_, i) => i !== fromIndex)
    let top = rows[0]?.top ?? 0
    for (let i = 0; i < reorderTargetIndex; i++) top += others[i]?.height ?? 0
    return { top, height: rows[fromIndex]?.height ?? 0 }
  })()

  const clearAllLayerSettings = useCallback(
    (layer: VisualizerLayer, e: React.MouseEvent) => {
      e.stopPropagation()
      if (layer.type === 'image') {
        const reset = resetImageToFactory(asImage(layer))
        patchLayer(layer.id, {
          ...reset,
          id: layer.id,
          name: layer.name,
          imageUrl: layer.imageUrl,
          paramModulations: resetLayerParamModulations(layer),
        })
        return
      }
      if (layer.type === 'video') {
        const reset = resetVideoToFactory(asVideo(layer))
        patchLayer(layer.id, {
          ...reset,
          id: layer.id,
          name: layer.name,
          videoUrl: layer.videoUrl,
          paramModulations: resetLayerParamModulations(layer),
        })
        return
      }
      if (layer.type === 'text') {
        const reset = resetTextToFactory(asText(layer))
        patchLayer(layer.id, {
          ...reset,
          id: layer.id,
          name: layer.name,
          paramModulations: resetLayerParamModulations(layer),
        })
        return
      }
      if (layer.type === 'timer') {
        const reset = resetTimerToFactory(asTimer(layer))
        patchLayer(layer.id, {
          ...reset,
          id: layer.id,
          name: layer.name,
          paramModulations: resetLayerParamModulations(layer),
        })
        return
      }
      if (layer.type === 'circularBars') {
        const reset = resetCircularBarsToFactory(asCircularBars(layer))
        patchLayer(layer.id, {
          ...reset,
          id: layer.id,
          name: layer.name,
          paramModulations: resetLayerParamModulations(layer),
        })
        return
      }
      if (layer.type === 'waveform') {
        const reset = resetWaveformToFactory(asWaveform(layer))
        patchLayer(layer.id, {
          ...reset,
          id: layer.id,
          name: layer.name,
          paramModulations: resetLayerParamModulations(layer),
        })
        return
      }
      if (layer.type === 'stereoTrace') {
        const reset = resetStereoTraceToFactory(asStereoTrace(layer))
        patchLayer(layer.id, {
          ...reset,
          id: layer.id,
          name: layer.name,
          paramModulations: resetLayerParamModulations(layer),
        })
        return
      }
      if (layer.type === 'snow') {
        const reset = resetSnowToFactory(asSnow(layer))
        patchLayer(layer.id, {
          ...reset,
          id: layer.id,
          name: layer.name,
          paramModulations: resetLayerParamModulations(layer),
        })
        return
      }
      if (layer.type === 'mist') {
        const reset = resetMistToFactory(asMist(layer))
        patchLayer(layer.id, {
          ...reset,
          id: layer.id,
          name: layer.name,
          paramModulations: resetLayerParamModulations(layer),
        })
        return
      }
      if (layer.type === 'spectrogram') {
        const reset = resetSpectrogramToFactory(asSpectrogram(layer))
        patchLayer(layer.id, {
          ...reset,
          id: layer.id,
          name: layer.name,
          paramModulations: resetLayerParamModulations(layer),
        })
        return
      }
      if (layer.type === 'mist3d') {
        const reset = resetMist3DToFactory(asMist3D(layer))
        patchLayer(layer.id, {
          ...reset,
          id: layer.id,
          name: layer.name,
          paramModulations: resetLayerParamModulations(layer),
        })
        return
      }
      if (layer.type === 'stars') {
        const reset = resetStarsToFactory(asStars(layer))
        patchLayer(layer.id, {
          ...reset,
          id: layer.id,
          name: layer.name,
          paramModulations: resetLayerParamModulations(layer),
        })
        return
      }
      if (layer.type === 'cassette') {
        const reset = resetCassetteToFactory(asCassette(layer))
        patchLayer(layer.id, {
          ...reset,
          id: layer.id,
          name: layer.name,
          paramModulations: resetLayerParamModulations(layer),
        })
        return
      }
      if (layer.type === 'color') {
        const reset = resetColorToFactory(asColor(layer))
        patchLayer(layer.id, {
          ...reset,
          id: layer.id,
          name: layer.name,
          paramModulations: resetLayerParamModulations(layer),
        })
        return
      }
      if (layer.type === 'shape') {
        const reset = resetShapeToFactory(asShape(layer))
        patchLayer(layer.id, {
          ...reset,
          id: layer.id,
          name: layer.name,
          paramModulations: resetLayerParamModulations(layer),
        })
        return
      }
      if (layer.type === 'text3d' || layer.type === 'object3d') {
        const object3d = asObject3D(layer)
        const template = object3dTemplates.find((t) => t.id === object3d.templateId)
        patchLayer(layer.id, {
          type: 'object3d',
          templateId: object3d.templateId,
          visible: OBJECT3D_LAYER_DEFAULTS.visible,
          opacity: OBJECT3D_LAYER_DEFAULTS.opacity,
          locked: OBJECT3D_LAYER_DEFAULTS.locked,
          optionValues: template
            ? { ...template.data.defaultOptionValues }
            : { ...object3d.optionValues },
          text: template?.data.previewText ?? object3d.text,
          offsetX: template?.data.defaultTransform?.offsetX ?? OBJECT3D_LAYER_DEFAULTS.offsetX,
          offsetY: template?.data.defaultTransform?.offsetY ?? OBJECT3D_LAYER_DEFAULTS.offsetY,
          scale: template?.data.defaultTransform?.scale ?? OBJECT3D_LAYER_DEFAULTS.scale,
          rotationX: template?.data.defaultTransform?.rotationX ?? OBJECT3D_LAYER_DEFAULTS.rotationX,
          rotationY: template?.data.defaultTransform?.rotationY ?? OBJECT3D_LAYER_DEFAULTS.rotationY,
          rotationZ: template?.data.defaultTransform?.rotationZ ?? OBJECT3D_LAYER_DEFAULTS.rotationZ,
          paramModulations: resetLayerParamModulations(layer),
          audioAnimation: { ...EMPTY_LAYER_AUDIO_ANIMATION },
        } as Partial<VisualizerLayer>)
        return
      }
      if (layer.type === 'shader') {
        const preset = shaderPresets.find((p) => p.id === (layer as ShaderLayer).presetId)
        patchLayer(layer.id, {
          visible: SHADER_LAYER_DEFAULTS.visible,
          opacity: SHADER_LAYER_DEFAULTS.opacity,
          locked: SHADER_LAYER_DEFAULTS.locked,
          scale: SHADER_LAYER_DEFAULTS.scale,
          offsetX: SHADER_LAYER_DEFAULTS.offsetX,
          offsetY: SHADER_LAYER_DEFAULTS.offsetY,
          rotation: SHADER_LAYER_DEFAULTS.rotation,
          uniformValues: preset ? defaultShaderUniformValues(preset.data.uniformDefs) : {},
          uniformModulations: undefined,
          paramModulations: resetLayerParamModulations(layer),
          audioAnimation: { ...EMPTY_LAYER_AUDIO_ANIMATION },
        })
      }
    },
    [patchLayer, shaderPresets, object3dTemplates],
  )

  const closeAddLayerDialog = useCallback(() => {
    setAddLayerAfterIndex(null)
  }, [])

  const openAddLayerDialog = useCallback((afterIndex: number) => {
    setAddLayerAfterIndex(afterIndex)
  }, [])

  const toggleAddMenu = useCallback((afterIndex: number, e: React.MouseEvent) => {
    e.stopPropagation()
    openAddLayerDialog(afterIndex)
  }, [openAddLayerDialog])

  const insertImageLayerAfter = useCallback(
    (afterIndex: number) => {
      const layer = createImageLayer({
        name: clampLayerName(`Image ${layers.length + 1}`),
      })
      setLayers(insertLayerAfter(layers, afterIndex, layer), layer.id)
      setExpanded(layer.id, true)
      closeAddLayerDialog()
    },
    [closeAddLayerDialog, layers, setExpanded, setLayers],
  )

  const insertVideoLayerAfter = useCallback(
    (afterIndex: number) => {
      const layer = createVideoLayer({
        name: clampLayerName(`Video ${layers.length + 1}`),
      })
      setLayers(insertLayerAfter(layers, afterIndex, layer), layer.id)
      setExpanded(layer.id, true)
      closeAddLayerDialog()
    },
    [closeAddLayerDialog, layers, setExpanded, setLayers],
  )

  const insertTextLayerAfter = useCallback(
    (afterIndex: number) => {
      const layer = createTextLayer({
        name: clampLayerName(`Text ${layers.length + 1}`),
      })
      setLayers(insertLayerAfter(layers, afterIndex, layer), layer.id)
      setExpanded(layer.id, true)
      closeAddLayerDialog()
    },
    [closeAddLayerDialog, layers, setExpanded, setLayers],
  )

  const insertTimerLayerAfter = useCallback(
    (afterIndex: number) => {
      const layer = createTimerLayer({
        name: clampLayerName(`Timer ${layers.length + 1}`),
      })
      setLayers(insertLayerAfter(layers, afterIndex, layer), layer.id)
      setExpanded(layer.id, true)
      closeAddLayerDialog()
    },
    [closeAddLayerDialog, layers, setExpanded, setLayers],
  )

  const insertCircularBarsLayerAfter = useCallback(
    (afterIndex: number) => {
      const layer = createCircularBarsLayer({
        name: clampLayerName(`Bars ${layers.length + 1}`),
      })
      setLayers(insertLayerAfter(layers, afterIndex, layer), layer.id)
      setExpanded(layer.id, true)
      closeAddLayerDialog()
    },
    [closeAddLayerDialog, layers, setExpanded, setLayers],
  )

  const insertWaveformLayerAfter = useCallback(
    (afterIndex: number) => {
      const layer = createWaveformLayer({
        name: clampLayerName(`Waveform ${layers.length + 1}`),
      })
      setLayers(insertLayerAfter(layers, afterIndex, layer), layer.id)
      setExpanded(layer.id, true)
      closeAddLayerDialog()
    },
    [closeAddLayerDialog, layers, setExpanded, setLayers],
  )

  const insertStereoTraceLayerAfter = useCallback(
    (afterIndex: number) => {
      const layer = createStereoTraceLayer({
        name: clampLayerName(`Stereo ${layers.length + 1}`),
      })
      setLayers(insertLayerAfter(layers, afterIndex, layer), layer.id)
      setExpanded(layer.id, true)
      closeAddLayerDialog()
    },
    [closeAddLayerDialog, layers, setExpanded, setLayers],
  )

  const insertSnowLayerAfter = useCallback(
    (afterIndex: number) => {
      const layer = createSnowLayer({
        name: clampLayerName(`Snow ${layers.length + 1}`),
      })
      setLayers(insertLayerAfter(layers, afterIndex, layer), layer.id)
      setExpanded(layer.id, true)
      closeAddLayerDialog()
    },
    [closeAddLayerDialog, layers, setExpanded, setLayers],
  )

  const insertMistLayerAfter = useCallback(
    (afterIndex: number) => {
      const layer = createMistLayer({
        name: clampLayerName(`Mist ${layers.length + 1}`),
      })
      setLayers(insertLayerAfter(layers, afterIndex, layer), layer.id)
      setExpanded(layer.id, true)
      closeAddLayerDialog()
    },
    [closeAddLayerDialog, layers, setExpanded, setLayers],
  )

  const insertSpectrogramLayerAfter = useCallback(
    (afterIndex: number) => {
      const layer = createSpectrogramLayer({
        name: clampLayerName(`Spectrogram ${layers.length + 1}`),
      })
      setLayers(insertLayerAfter(layers, afterIndex, layer), layer.id)
      setExpanded(layer.id, true)
      closeAddLayerDialog()
    },
    [closeAddLayerDialog, layers, setExpanded, setLayers],
  )

  const insertMist3DLayerAfter = useCallback(
    (afterIndex: number) => {
      const layer = createMist3DLayer({
        name: clampLayerName(`Mist 3D ${layers.length + 1}`),
      })
      setLayers(insertLayerAfter(layers, afterIndex, layer), layer.id)
      setExpanded(layer.id, true)
      closeAddLayerDialog()
    },
    [closeAddLayerDialog, layers, setExpanded, setLayers],
  )

  const insertStarsLayerAfter = useCallback(
    (afterIndex: number) => {
      const layer = createStarsLayer({
        name: clampLayerName(`Stars ${layers.length + 1}`),
      })
      setLayers(insertLayerAfter(layers, afterIndex, layer), layer.id)
      setExpanded(layer.id, true)
      closeAddLayerDialog()
    },
    [closeAddLayerDialog, layers, setExpanded, setLayers],
  )

  const insertCassetteLayerAfter = useCallback(
    (afterIndex: number) => {
      const layer = createCassetteLayer({
        name: clampLayerName(`Cassette ${layers.length + 1}`),
      })
      setLayers(insertLayerAfter(layers, afterIndex, layer), layer.id)
      setExpanded(layer.id, true)
      closeAddLayerDialog()
    },
    [closeAddLayerDialog, layers, setExpanded, setLayers],
  )

  const insertColorLayerAfter = useCallback(
    (afterIndex: number) => {
      const layer = createColorLayer({
        name: clampLayerName(`Color ${layers.length + 1}`),
      })
      setLayers(insertLayerAfter(layers, afterIndex, layer), layer.id)
      setExpanded(layer.id, true)
      closeAddLayerDialog()
    },
    [closeAddLayerDialog, layers, setExpanded, setLayers],
  )

  const insertShapeLayerAfter = useCallback(
    (afterIndex: number) => {
      const layer = createShapeLayer({
        name: clampLayerName(`Shape ${layers.length + 1}`),
      })
      setLayers(insertLayerAfter(layers, afterIndex, layer), layer.id)
      setExpanded(layer.id, true)
      closeAddLayerDialog()
    },
    [closeAddLayerDialog, layers, setExpanded, setLayers],
  )

  const insertObject3DLayerAfter = useCallback(
    (afterIndex: number, template: Object3DTemplate) => {
      const layer = createObject3DLayerFromTemplate(template, {
        name: clampLayerName(template.name),
      })
      setLayers(insertLayerAfter(layers, afterIndex, layer), layer.id)
      setExpanded(layer.id, true)
      setObject3dPickerAfterIndex(null)
    },
    [layers, setExpanded, setLayers],
  )

  const insertShaderLayerAfter = useCallback(
    (afterIndex: number, preset: ShaderPreset) => {
      const layer = createShaderLayer({
        name: clampLayerName(preset.name),
        presetId: preset.id,
        uniformValues: defaultShaderUniformValues(preset.data.uniformDefs),
      })
      setLayers(insertLayerAfter(layers, afterIndex, layer), layer.id)
      setExpanded(layer.id, true)
      setShaderPickerAfterIndex(null)
    },
    [layers, setExpanded, setLayers],
  )

  const handleAddImageLayer = useCallback(() => {
    if (addLayerAfterIndex === null) return
    insertImageLayerAfter(addLayerAfterIndex)
  }, [addLayerAfterIndex, insertImageLayerAfter])

  const handleAddVideoLayer = useCallback(() => {
    if (addLayerAfterIndex === null) return
    insertVideoLayerAfter(addLayerAfterIndex)
  }, [addLayerAfterIndex, insertVideoLayerAfter])

  const handleAddTextLayer = useCallback(() => {
    if (addLayerAfterIndex === null) return
    insertTextLayerAfter(addLayerAfterIndex)
  }, [addLayerAfterIndex, insertTextLayerAfter])

  const handleAddTimerLayer = useCallback(() => {
    if (addLayerAfterIndex === null) return
    insertTimerLayerAfter(addLayerAfterIndex)
  }, [addLayerAfterIndex, insertTimerLayerAfter])

  const handleAddCircularBarsLayer = useCallback(() => {
    if (addLayerAfterIndex === null) return
    insertCircularBarsLayerAfter(addLayerAfterIndex)
  }, [addLayerAfterIndex, insertCircularBarsLayerAfter])

  const handleAddWaveformLayer = useCallback(() => {
    if (addLayerAfterIndex === null) return
    insertWaveformLayerAfter(addLayerAfterIndex)
  }, [addLayerAfterIndex, insertWaveformLayerAfter])

  const handleAddStereoTraceLayer = useCallback(() => {
    if (addLayerAfterIndex === null) return
    insertStereoTraceLayerAfter(addLayerAfterIndex)
  }, [addLayerAfterIndex, insertStereoTraceLayerAfter])

  const handleAddSnowLayer = useCallback(() => {
    if (addLayerAfterIndex === null) return
    insertSnowLayerAfter(addLayerAfterIndex)
  }, [addLayerAfterIndex, insertSnowLayerAfter])

  const handleAddMistLayer = useCallback(() => {
    if (addLayerAfterIndex === null) return
    insertMistLayerAfter(addLayerAfterIndex)
  }, [addLayerAfterIndex, insertMistLayerAfter])

  const handleAddSpectrogramLayer = useCallback(() => {
    if (addLayerAfterIndex === null) return
    insertSpectrogramLayerAfter(addLayerAfterIndex)
  }, [addLayerAfterIndex, insertSpectrogramLayerAfter])

  const handleAddMist3DLayer = useCallback(() => {
    if (addLayerAfterIndex === null) return
    insertMist3DLayerAfter(addLayerAfterIndex)
  }, [addLayerAfterIndex, insertMist3DLayerAfter])

  const handleAddStarsLayer = useCallback(() => {
    if (addLayerAfterIndex === null) return
    insertStarsLayerAfter(addLayerAfterIndex)
  }, [addLayerAfterIndex, insertStarsLayerAfter])

  const handleAddCassetteLayer = useCallback(() => {
    if (addLayerAfterIndex === null) return
    insertCassetteLayerAfter(addLayerAfterIndex)
  }, [addLayerAfterIndex, insertCassetteLayerAfter])

  const handleAddColorLayer = useCallback(() => {
    if (addLayerAfterIndex === null) return
    insertColorLayerAfter(addLayerAfterIndex)
  }, [addLayerAfterIndex, insertColorLayerAfter])

  const handleAddShapeLayer = useCallback(() => {
    if (addLayerAfterIndex === null) return
    insertShapeLayerAfter(addLayerAfterIndex)
  }, [addLayerAfterIndex, insertShapeLayerAfter])

  const handleAddText3DLayer = useCallback(() => {
    if (addLayerAfterIndex === null) return
    setObject3dPickerAfterIndex(addLayerAfterIndex)
    closeAddLayerDialog()
  }, [addLayerAfterIndex, closeAddLayerDialog])

  const handleAddShaderLayer = useCallback(() => {
    if (addLayerAfterIndex === null) return
    setShaderPickerAfterIndex(addLayerAfterIndex)
    closeAddLayerDialog()
  }, [addLayerAfterIndex, closeAddLayerDialog])

  const closeShaderPresetPicker = useCallback(() => {
    setShaderPickerAfterIndex(null)
  }, [])

  const handleSelectShaderPreset = useCallback(
    (preset: ShaderPreset) => {
      if (shaderPickerAfterIndex === null) return
      insertShaderLayerAfter(shaderPickerAfterIndex, preset)
    },
    [insertShaderLayerAfter, shaderPickerAfterIndex],
  )

  const closeObject3DPresetPicker = useCallback(() => {
    setObject3dPickerAfterIndex(null)
  }, [])

  const handleSelectObject3DTemplate = useCallback(
    (template: Object3DTemplate) => {
      if (object3dPickerAfterIndex === null) return
      insertObject3DLayerAfter(object3dPickerAfterIndex, template)
    },
    [insertObject3DLayerAfter, object3dPickerAfterIndex],
  )

  const triggerUpload = useCallback((layerId: string) => {
    setUploadTargetLayerId(layerId)
    imageInputRef.current?.click()
  }, [])

  const triggerVideoUpload = useCallback((layerId: string) => {
    setVideoUploadTargetLayerId(layerId)
    videoInputRef.current?.click()
  }, [])

  const onImageSelect = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0]
      e.target.value = ''
      const layerId = uploadTargetLayerId
      if (!file || !layerId) return
      applyImageToLayer(layerId, file)
      setUploadTargetLayerId(null)
    },
    [applyImageToLayer, uploadTargetLayerId],
  )

  const onVideoSelect = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0]
      e.target.value = ''
      const layerId = videoUploadTargetLayerId
      if (!file || !layerId) return
      applyVideoToLayer(layerId, file)
      setVideoUploadTargetLayerId(null)
    },
    [applyVideoToLayer, videoUploadTargetLayerId],
  )

  const onDrop = useCallback(
    (e: React.DragEvent, layerId?: string) => {
      e.preventDefault()
      setIsImageDragging(false)
      setIsVideoDragging(false)
      const file = e.dataTransfer?.files?.[0]
      if (!file) return

      const targetId = layerId ?? uploadTargetLayerId ?? videoUploadTargetLayerId ?? selectedId
      if (!targetId) return

      const targetLayer = layers.find((l) => l.id === targetId)
      if (file.type.startsWith('video/')) {
        if (targetLayer && targetLayer.type !== 'video') return
        patch(selectOnlyLayer(targetId))
        if (!isExpanded(targetId)) setExpanded(targetId, true)
        applyVideoToLayer(targetId, file)
        return
      }
      if (!file.type.startsWith('image/')) return
      if (targetLayer && targetLayer.type !== 'image') return

      patch(selectOnlyLayer(targetId))
      if (!isExpanded(targetId)) setExpanded(targetId, true)
      applyImageToLayer(targetId, file)
    },
    [
      applyImageToLayer,
      applyVideoToLayer,
      isExpanded,
      layers,
      patch,
      selectedId,
      setExpanded,
      uploadTargetLayerId,
      videoUploadTargetLayerId,
    ],
  )

  useEffect(() => {
    const id = settings.selectedLayerId
    const prevId = prevSelectedLayerIdRef.current
    if (id && id !== prevId) {
      const container = scrollContainerRef.current
      const row = container?.querySelector<HTMLElement>(`[data-layer-id="${CSS.escape(id)}"]`)
      if (row && container) {
        const rowRect = row.getBoundingClientRect()
        const containerRect = container.getBoundingClientRect()
        const inView =
          rowRect.top >= containerRect.top && rowRect.bottom <= containerRect.bottom
        if (!inView) {
          row.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
        }
      }
    }
    prevSelectedLayerIdRef.current = id
  }, [settings.selectedLayerId])

  const layerIdSignature = layers.map((l) => l.id).join('|')

  useEffect(() => {
    if (layers.length === 0) {
      setExpandedLayers((prev) => (Object.keys(prev).length === 0 ? prev : {}))
      return
    }

    const ids = new Set(layerIdSignature.split('|').filter(Boolean))
    setExpandedLayers((prev) => {
      const next: Record<string, boolean> = {}
      for (const [id, open] of Object.entries(prev)) {
        if (ids.has(id)) next[id] = open
      }
      if (layers.length === 1 && layerIdSignature) next[layerIdSignature] = true

      const prevKeys = Object.keys(prev)
      const nextKeys = Object.keys(next)
      if (
        prevKeys.length === nextKeys.length &&
        prevKeys.every((key) => prev[key] === next[key])
      ) {
        return prev
      }
      return next
    })
  }, [layerIdSignature, layers.length])

  const sectionHeaderClass = 'layer-accordion-header'

  return (
    <ProjectBpmContext.Provider value={projectBpmContext}>
    <Card
      data-tour={isStudio ? 'layers-panel' : undefined}
      className={cn(
        'studio-panel',
        isStudio ? 'studio-panel-studio' : 'studio-panel-card',
        className,
      )}
    >
      <CardHeader className="studio-panel-header">
        <CardTitle className="studio-panel-title">Layers</CardTitle>
        <div className="studio-panel-add-fab-wrap">
          <Button
            type="button"
            variant="outline"
            size="icon-xs"
            appButton="layers-add"
            className="studio-panel-add-fab"
            title="Add layer"
            onClick={(e) => toggleAddMenu(BEFORE_FIRST_LAYER_INDEX, e)}
          >
            +
          </Button>
        </div>
      </CardHeader>

      <AddLayerDialog
        open={addLayerAfterIndex !== null}
        onOpenChange={(open) => {
          if (!open) closeAddLayerDialog()
        }}
        onSelectImage={handleAddImageLayer}
        onSelectVideo={handleAddVideoLayer}
        onSelectText={handleAddTextLayer}
        onSelectTimer={handleAddTimerLayer}
        onSelectCircularBars={handleAddCircularBarsLayer}
        onSelectWaveform={handleAddWaveformLayer}
        onSelectStereoTrace={handleAddStereoTraceLayer}
        onSelectSnow={handleAddSnowLayer}
        onSelectStars={handleAddStarsLayer}
        onSelectSpectrogram={handleAddSpectrogramLayer}
        onSelectMist={handleAddMistLayer}
        onSelectMist3D={handleAddMist3DLayer}
        onSelectCassette={handleAddCassetteLayer}
        onSelectColor={handleAddColorLayer}
        onSelectShape={handleAddShapeLayer}
        onSelectText3D={handleAddText3DLayer}
        onSelectShader={handleAddShaderLayer}
      />

      <ShaderPresetPickerDialog
        open={shaderPickerAfterIndex !== null}
        onOpenChange={(open) => {
          if (!open) closeShaderPresetPicker()
        }}
        presets={shaderPresets}
        onSelect={handleSelectShaderPreset}
      />
      <Object3DPresetPickerDialog
        open={object3dPickerAfterIndex !== null}
        onOpenChange={(open) => {
          if (!open) closeObject3DPresetPicker()
        }}
        templates={object3dTemplates}
        onSelect={handleSelectObject3DTemplate}
      />

      <input
        ref={imageInputRef}
        type="file"
        accept="image/*"
        hidden
        aria-label="Upload layer image"
        onChange={onImageSelect}
      />
      <input
        ref={videoInputRef}
        type="file"
        accept="video/*"
        hidden
        aria-label="Upload layer video"
        onChange={onVideoSelect}
      />

      <div
        ref={scrollContainerRef}
        className={cn(
          'layers-panel-list studio-sidebar-scroll',
          reorderDrag && 'layers-panel-list-reordering',
        )}
      >
        {reorderPlaceholder && (
          <div
            className="layer-reorder-placeholder"
            style={{ top: reorderPlaceholder.top, height: reorderPlaceholder.height }}
            aria-hidden
          />
        )}
        {layers.map((layer, index) => {
          const img = layer.type === 'image' ? asImage(layer) : null
          const video = layer.type === 'video' ? asVideo(layer) : null
          const text = layer.type === 'text' ? asText(layer) : null
          const timer = layer.type === 'timer' ? asTimer(layer) : null
          const specific = layer.type === 'specific' ? asSpecific(layer) : null
          const circularBars = layer.type === 'circularBars' ? asCircularBars(layer) : null
          const waveform = layer.type === 'waveform' ? asWaveform(layer) : null
          const stereoTrace = layer.type === 'stereoTrace' ? asStereoTrace(layer) : null
          const snow = layer.type === 'snow' ? asSnow(layer) : null
          const stars = layer.type === 'stars' ? asStars(layer) : null
          const spectrogram = layer.type === 'spectrogram' ? asSpectrogram(layer) : null
          const mist = layer.type === 'mist' ? asMist(layer) : null
          const mist3d = layer.type === 'mist3d' ? asMist3D(layer) : null
          const cassette = layer.type === 'cassette' ? asCassette(layer) : null
          const color = layer.type === 'color' ? asColor(layer) : null
          const shape = layer.type === 'shape' ? asShape(layer) : null
          const text3d = layer.type === 'text3d' ? asText3D(layer) : null
          const object3d =
            layer.type === 'object3d' || layer.type === 'text3d' ? asObject3D(layer) : null
          const shader = layer.type === 'shader' ? asShader(layer) : null
          const expanded = isExpanded(layer.id)
          const layerBaseline = baselineById?.[layer.id]
          const resetValue = <T,>(read: (entry: VisualizerLayer) => T, factoryDefault: T) =>
            layerResetValue(layer, layerBaseline, read, factoryDefault)

          return (
            <section
              key={layer.id}
              data-layer-id={layer.id}
              className={cn(
                'layer-accordion',
                selectedIdSet.has(layer.id) && 'layer-accordion-active',
                selectedId === layer.id && 'layer-accordion-primary',
                reorderDrag?.id === layer.id && 'layer-accordion-dragging',
              )}
              style={(() => {
                const offset = reorderDrag ? reorderOffsetFor(index) : null
                return offset === null ? undefined : { transform: `translateY(${offset}px)` }
              })()}
            >
              <div
                role="button"
                tabIndex={0}
                className={cn(
                  sectionHeaderClass,
                  selectedIdSet.has(layer.id) && 'layer-accordion-header-selected',
                )}
                onClick={(e) => {
                  if (e.shiftKey) {
                    e.preventDefault()
                    patch((prev) => toggleLayerInSelection(prev, layer.id))
                    return
                  }
                  toggleAccordion(layer.id)
                }}
                onKeyDown={(e) => {
                  // Enter/Space on a nested button (move, visibility…) belongs to that button.
                  if (e.target !== e.currentTarget) return
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    toggleAccordion(layer.id)
                  }
                }}
              >
                <span className="layer-accordion-meta">
                  <span className="layer-reorder-controls">
                    <button
                      type="button"
                      className={cn(appBtn('layer-move-up'), 'layer-reorder-step')}
                      title="Move up"
                      aria-label="Move layer up"
                      disabled={index === 0}
                      onClick={(e) => {
                        e.stopPropagation()
                        setLayers(moveLayerToIndex(layers, layer.id, index - 1))
                      }}
                    >
                      <ChevronUp aria-hidden />
                    </button>
                    <button
                      type="button"
                      className={cn(appBtn('layer-move-down'), 'layer-reorder-step')}
                      title="Move down"
                      aria-label="Move layer down"
                      disabled={index === layers.length - 1}
                      onClick={(e) => {
                        e.stopPropagation()
                        setLayers(moveLayerToIndex(layers, layer.id, index + 1))
                      }}
                    >
                      <ChevronDown aria-hidden />
                    </button>
                  </span>
                  <span className="layer-toggle-controls">
                    <button
                      type="button"
                      className={cn(appBtn('layer-toggle-visibility'), 'layer-icon-btn')}
                      title={layer.visible ? 'Hide layer' : 'Show layer'}
                      aria-label={layer.visible ? 'Hide layer' : 'Show layer'}
                      onClick={(e) => toggleVisibility(layer, e)}
                    >
                      {layer.visible ? (
                        <Eye className="icon-xs" aria-hidden />
                      ) : (
                        <EyeOff className="icon-xs" aria-hidden />
                      )}
                    </button>
                    <button
                      type="button"
                      className={cn(
                        appBtn('layer-toggle-lock'),
                        'layer-icon-btn',
                        layer.locked && 'layer-icon-btn-primary-active',
                      )}
                      title={
                        layer.locked
                          ? 'Unlock layer (allow canvas select and drag)'
                          : 'Lock layer (clicks pass through to layers below)'
                      }
                      aria-label={layer.locked ? 'Unlock layer' : 'Lock layer'}
                      aria-pressed={layer.locked}
                      onClick={(e) => toggleLock(layer, e)}
                    >
                      {layer.locked ? (
                        <Lock className="icon-xs" aria-hidden />
                      ) : (
                        <LockOpen className="icon-xs" aria-hidden />
                      )}
                    </button>
                  </span>
                  <span
                    className={cn(
                      'layer-accordion-thumb',
                      'layer-accordion-thumb-draggable',
                      !THUMB_LAYER_TYPES.has(layer.type) && 'layer-accordion-thumb-dashed',
                    )}
                    style={
                      layer.type === 'timer'
                        ? { fontFamily: 'ui-monospace, monospace' }
                        : layer.type === 'color'
                          ? {
                              background:
                                color?.fillType === 'solid'
                                  ? color.solidColor
                                  : `linear-gradient(135deg, ${color?.gradientStartColor ?? '#6366f1'}, ${color?.gradientEndColor ?? '#ec4899'})`,
                            }
                          : layer.type === 'shape'
                            ? { background: shape?.fillColor ?? '#8dba13' }
                            : undefined
                    }
                    title="Click to open, drag to reorder"
                    onClick={(e) => {
                      // A still press bubbles to the header (expand / shift-select);
                      // the click after a drag does not.
                      if (!reorderSuppressClickRef.current) return
                      reorderSuppressClickRef.current = false
                      e.stopPropagation()
                    }}
                    onPointerDown={(e) => handleReorderPointerDown(e, layer.id, index)}
                    onPointerMove={handleReorderPointerMove}
                    onPointerUp={handleReorderPointerUp}
                    onPointerCancel={() => {
                      reorderPressRef.current = null
                      cancelReorderDrag()
                    }}
                    onLostPointerCapture={() => {
                      reorderPressRef.current = null
                      if (reorderDrag) cancelReorderDrag()
                    }}
                  >
                    {layer.type === 'image' && img?.imageUrl ? (
                      <img src={img.imageUrl} alt="" draggable={false} />
                    ) : layer.type === 'video' && video?.videoUrl ? (
                      <>
                        <video src={video.videoUrl} muted playsInline preload="metadata" />
                        <span className="layer-accordion-thumb-overlay">
                          <Film aria-hidden />
                        </span>
                      </>
                    ) : layer.type === 'video' ? (
                      <Film className="layer-accordion-thumb-dim" aria-hidden />
                    ) : layer.type === 'text' ? (
                      'Aa'
                    ) : layer.type === 'timer' ? (
                      '0:00'
                    ) : layer.type === 'specific' ? (
                      '◎'
                    ) : layer.type === 'circularBars' ? (
                      <CircleDot aria-hidden />
                    ) : layer.type === 'waveform' ? (
                      <AudioWaveform aria-hidden />
                    ) : layer.type === 'stereoTrace' ? (
                      <Activity aria-hidden />
                    ) : layer.type === 'snow' ? (
                      <Snowflake aria-hidden />
                    ) : layer.type === 'stars' ? (
                      <Sparkles aria-hidden />
                    ) : layer.type === 'spectrogram' ? (
                      <AudioLines aria-hidden />
                    ) : layer.type === 'mist' ? (
                      <CloudFog aria-hidden />
                    ) : layer.type === 'mist3d' ? (
                      <Cloudy aria-hidden />
                    ) : layer.type === 'cassette' ? (
                      <CassetteTape aria-hidden />
                    ) : layer.type === 'color' ? null : layer.type === 'shape' ? (
                      <Shapes aria-hidden />
                    ) : layer.type === 'text3d' || layer.type === 'object3d' ? (
                      <Box aria-hidden />
                    ) : layer.type === 'shader' ? (
                      <FlaskConical aria-hidden />
                    ) : (
                      '?'
                    )}
                  </span>
                  <span className="layer-accordion-name">
                    <LayerNameInput
                      layerId={layer.id}
                      value={layer.name}
                      onCommit={(name) => patchLayer(layer.id, { name })}
                    />
                    <span className="layer-accordion-type">
                      {layerHasContent(layer)
                        ? layerLabel(layer)
                        : layer.type === 'text'
                          ? 'Empty text'
                          : layer.type === 'timer'
                            ? 'Track timer'
                            : layer.type === 'specific'
                              ? 'Template controls'
                              : layer.type === 'circularBars'
                                ? 'Radial spectrum'
                                : layer.type === 'waveform'
                                  ? 'Pulse ribbon'
                                : layer.type === 'stereoTrace'
                                  ? 'Stereo XY scope'
                                : layer.type === 'snow'
                                  ? 'Snowfall'
                                : layer.type === 'stars'
                                  ? 'Starfield'
                                : layer.type === 'spectrogram'
                                  ? 'Spectrogram'
                                : layer.type === 'mist'
                                  ? 'Drifting fog'
                                : layer.type === 'mist3d'
                                  ? 'Volumetric fog'
                                : layer.type === 'cassette'
                                  ? 'Cassette tape'
                                : layer.type === 'color'
                                  ? 'Color fill'
                                  : layer.type === 'shape'
                                    ? 'Shape'
                                    : layer.type === 'text3d' || layer.type === 'object3d'
                                    ? 'Empty 3D text'
                                    : layer.type === 'video'
                                      ? 'No video'
                                      : 'No image'}
                    </span>
                  </span>
                </span>
                <span className="layer-accordion-actions">
                  <button
                    type="button"
                    className={cn(appBtn('layer-clear-settings'), layerFieldResetBtnClass)}
                    title="Clear all settings"
                    disabled={isLayerAtResetBaseline(layer, baselineById?.[layer.id])}
                    onClick={(e) => clearAllLayerSettings(layer, e)}
                  >
                    ↺
                  </button>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        appButton="layer-actions-menu"
                        className="layer-icon-btn"
                        title="Layer actions"
                        aria-label="Layer actions"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <MoreVertical className="icon-sm" aria-hidden />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="layer-menu">
                      <DropdownMenuItem
                        variant="destructive"
                        className="layer-menu-item"
                        onClick={(e) => {
                          e.stopPropagation()
                          deleteLayer(layer.id)
                        }}
                      >
                        <Trash2 aria-hidden />
                        Delete layer
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </span>
              </div>

              {expanded && layer.type === 'image' && img && (
                <ImageLayerSettings
                  layer={img}
                  baselineLayer={
                    layerBaseline?.type === 'image'
                      ? (layerBaseline as ImageLayer)
                      : undefined
                  }
                  frequencyBands={frequencyBands}
                  layerFieldResetBtnClass={layerFieldResetBtnClass}
                  studio={isStudio}
                  isDragging={isImageDragging}
                  onDragStateChange={setIsImageDragging}
                  onDrop={(e) => onDrop(e, layer.id)}
                  onUploadClick={() => triggerUpload(layer.id)}
                  onApplyImageUrl={(url) => applyImageUrlToLayer(layer.id, url)}
                  onPatch={(partial) => patchLayer(layer.id, partial)}
                  onPatchModulations={(mod) => patchLayerModulations(layer.id, mod)}
                />
              )}

              {expanded && layer.type === 'video' && video && (
                <VideoLayerSettings
                  layer={video}
                  baselineLayer={
                    layerBaseline?.type === 'video'
                      ? (layerBaseline as VideoLayer)
                      : undefined
                  }
                  frequencyBands={frequencyBands}
                  layerFieldResetBtnClass={layerFieldResetBtnClass}
                  studio={isStudio}
                  isDragging={isVideoDragging}
                  onDragStateChange={setIsVideoDragging}
                  onDrop={(e) => onDrop(e, layer.id)}
                  onUploadClick={() => triggerVideoUpload(layer.id)}
                  onPatch={(partial) => patchLayer(layer.id, partial)}
                  onPatchModulations={(mod) => patchLayerModulations(layer.id, mod)}
                />
              )}

              {expanded && layer.type === 'text' && text && (
                <div
                  className={cn(
                    'layer-accordion-body',
                    studioLayerOptionsSurfaceClassName,
                  )}
                >
                  <TextLayerSettings
                    layer={text}
                    baselineLayer={
                      layerBaseline?.type === 'text'
                        ? (layerBaseline as TextLayer)
                        : undefined
                    }
                    frequencyBands={frequencyBands}
                    layerFieldResetBtnClass={layerFieldResetBtnClass}
                    studio={isStudio}
                    onPatch={(partial) => patchLayer(layer.id, partial)}
                    onPatchModulations={(mod) => patchLayerModulations(layer.id, mod)}
                  />
                </div>
              )}

              {expanded && layer.type === 'timer' && timer && (
                <div
                  className={cn(
                    'layer-accordion-body',
                    studioLayerOptionsSurfaceClassName,
                  )}
                >
                  <TimerLayerSettings
                    layer={timer}
                    baselineLayer={
                      layerBaseline?.type === 'timer'
                        ? (layerBaseline as TimerLayer)
                        : undefined
                    }
                    frequencyBands={frequencyBands}
                    layerFieldResetBtnClass={layerFieldResetBtnClass}
                    studio={isStudio}
                    onPatch={(partial) => patchLayer(layer.id, partial)}
                    onPatchModulations={(mod) => patchLayerModulations(layer.id, mod)}
                  />
                </div>
              )}

              {expanded && layer.type === 'specific' && specific && (
                <div
                  className={cn(
                    'layer-accordion-body',
                    studioLayerOptionsSurfaceClassName,
                  )}
                >
                  <SpecificLayerSettings
                    layer={specific}
                    settings={settings}
                    onUpdateSettings={onUpdateSettings}
                  />
                </div>
              )}

              {expanded && layer.type === 'circularBars' && circularBars && (
                <div
                  className={cn(
                    'layer-accordion-body',
                    studioLayerOptionsSurfaceClassName,
                  )}
                >
                  <CircularBarsLayerSettings
                    layer={circularBars}
                    baselineLayer={
                      layerBaseline?.type === 'circularBars'
                        ? (layerBaseline as CircularBarsLayer)
                        : undefined
                    }
                    frequencyBands={frequencyBands}
                    layerFieldResetBtnClass={layerFieldResetBtnClass}
                    studio={isStudio}
                    onPatch={(partial) => patchLayer(layer.id, partial)}
                    onPatchModulations={(mod) => patchLayerModulations(layer.id, mod)}
                  />
                </div>
              )}

              {expanded && layer.type === 'waveform' && waveform && (
                <div
                  className={cn(
                    'layer-accordion-body',
                    studioLayerOptionsSurfaceClassName,
                  )}
                >
                  <WaveformLayerSettings
                    layer={waveform}
                    baselineLayer={
                      layerBaseline?.type === 'waveform'
                        ? (layerBaseline as WaveformLayer)
                        : undefined
                    }
                    frequencyBands={frequencyBands}
                    layerFieldResetBtnClass={layerFieldResetBtnClass}
                    studio={isStudio}
                    onPatch={(partial) => patchLayer(layer.id, partial)}
                    onPatchModulations={(mod) => patchLayerModulations(layer.id, mod)}
                  />
                </div>
              )}

              {expanded && layer.type === 'stereoTrace' && stereoTrace && (
                <div
                  className={cn(
                    'layer-accordion-body',
                    studioLayerOptionsSurfaceClassName,
                  )}
                >
                  <StereoTraceLayerSettings
                    layer={stereoTrace}
                    baselineLayer={
                      layerBaseline?.type === 'stereoTrace'
                        ? (layerBaseline as StereoTraceLayer)
                        : undefined
                    }
                    frequencyBands={frequencyBands}
                    layerFieldResetBtnClass={layerFieldResetBtnClass}
                    studio={isStudio}
                    onPatch={(partial) => patchLayer(layer.id, partial)}
                    onPatchModulations={(mod) => patchLayerModulations(layer.id, mod)}
                  />
                </div>
              )}

              {expanded && layer.type === 'snow' && snow && (
                <div
                  className={cn(
                    'layer-accordion-body',
                    studioLayerOptionsSurfaceClassName,
                  )}
                >
                  <SnowLayerSettings
                    layer={snow}
                    baselineLayer={
                      layerBaseline?.type === 'snow'
                        ? (layerBaseline as SnowLayer)
                        : undefined
                    }
                    frequencyBands={frequencyBands}
                    layerFieldResetBtnClass={layerFieldResetBtnClass}
                    studio={isStudio}
                    onPatch={(partial) => patchLayer(layer.id, partial)}
                    onPatchModulations={(mod) => patchLayerModulations(layer.id, mod)}
                  />
                </div>
              )}

              {expanded && layer.type === 'mist' && mist && (
                <div
                  className={cn(
                    'layer-accordion-body',
                    studioLayerOptionsSurfaceClassName,
                  )}
                >
                  <MistLayerSettings
                    layer={mist}
                    baselineLayer={
                      layerBaseline?.type === 'mist'
                        ? (layerBaseline as MistLayer)
                        : undefined
                    }
                    frequencyBands={frequencyBands}
                    layerFieldResetBtnClass={layerFieldResetBtnClass}
                    studio={isStudio}
                    onPatch={(partial) => patchLayer(layer.id, partial)}
                    onPatchModulations={(mod) => patchLayerModulations(layer.id, mod)}
                  />
                </div>
              )}

              {expanded && layer.type === 'spectrogram' && spectrogram && (
                <div
                  className={cn(
                    'layer-accordion-body',
                    studioLayerOptionsSurfaceClassName,
                  )}
                >
                  <SpectrogramLayerSettings
                    layer={spectrogram}
                    baselineLayer={
                      layerBaseline?.type === 'spectrogram'
                        ? (layerBaseline as SpectrogramLayer)
                        : undefined
                    }
                    frequencyBands={frequencyBands}
                    layerFieldResetBtnClass={layerFieldResetBtnClass}
                    studio={isStudio}
                    onPatch={(partial) => patchLayer(layer.id, partial)}
                    onPatchModulations={(mod) => patchLayerModulations(layer.id, mod)}
                  />
                </div>
              )}

              {expanded && layer.type === 'mist3d' && mist3d && (
                <div
                  className={cn(
                    'layer-accordion-body',
                    studioLayerOptionsSurfaceClassName,
                  )}
                >
                  <Mist3DLayerSettings
                    layer={mist3d}
                    baselineLayer={
                      layerBaseline?.type === 'mist3d'
                        ? (layerBaseline as Mist3DLayer)
                        : undefined
                    }
                    frequencyBands={frequencyBands}
                    layerFieldResetBtnClass={layerFieldResetBtnClass}
                    studio={isStudio}
                    onPatch={(partial) => patchLayer(layer.id, partial)}
                    onPatchModulations={(mod) => patchLayerModulations(layer.id, mod)}
                  />
                </div>
              )}

              {expanded && layer.type === 'stars' && stars && (
                <div
                  className={cn(
                    'layer-accordion-body',
                    studioLayerOptionsSurfaceClassName,
                  )}
                >
                  <StarsLayerSettings
                    layer={stars}
                    baselineLayer={
                      layerBaseline?.type === 'stars'
                        ? (layerBaseline as StarsLayer)
                        : undefined
                    }
                    frequencyBands={frequencyBands}
                    layerFieldResetBtnClass={layerFieldResetBtnClass}
                    studio={isStudio}
                    onPatch={(partial) => patchLayer(layer.id, partial)}
                    onPatchModulations={(mod) => patchLayerModulations(layer.id, mod)}
                  />
                </div>
              )}

              {expanded && layer.type === 'cassette' && cassette && (
                <div
                  className={cn(
                    'layer-accordion-body',
                    studioLayerOptionsSurfaceClassName,
                  )}
                >
                  <CassetteLayerSettings
                    layer={cassette}
                    baselineLayer={
                      layerBaseline?.type === 'cassette'
                        ? (layerBaseline as CassetteLayer)
                        : undefined
                    }
                    frequencyBands={frequencyBands}
                    layerFieldResetBtnClass={layerFieldResetBtnClass}
                    studio={isStudio}
                    onPatch={(partial) => patchLayer(layer.id, partial)}
                    onPatchModulations={(mod) => patchLayerModulations(layer.id, mod)}
                  />
                </div>
              )}

              {expanded && layer.type === 'color' && color && (
                <div
                  className={cn(
                    'layer-accordion-body',
                    studioLayerOptionsSurfaceClassName,
                  )}
                >
                  <ColorLayerSettings
                    layer={color}
                    baselineLayer={
                      layerBaseline?.type === 'color'
                        ? (layerBaseline as ColorLayer)
                        : undefined
                    }
                    frequencyBands={frequencyBands}
                    layerFieldResetBtnClass={layerFieldResetBtnClass}
                    studio={isStudio}
                    onPatch={(partial) => patchLayer(layer.id, partial)}
                    onPatchModulations={(mod) => patchLayerModulations(layer.id, mod)}
                  />
                </div>
              )}

              {expanded && layer.type === 'shape' && shape && (
                <div
                  className={cn(
                    'layer-accordion-body',
                    studioLayerOptionsSurfaceClassName,
                  )}
                >
                  <ShapeLayerSettings
                    layer={shape}
                    baselineLayer={
                      layerBaseline?.type === 'shape'
                        ? (layerBaseline as ShapeLayer)
                        : undefined
                    }
                    frequencyBands={frequencyBands}
                    layerFieldResetBtnClass={layerFieldResetBtnClass}
                    studio={isStudio}
                    onPatch={(partial) => patchLayer(layer.id, partial)}
                    onPatchModulations={(mod) => patchLayerModulations(layer.id, mod)}
                  />
                </div>
              )}

              {expanded && object3d && (layer.type === 'object3d' || layer.type === 'text3d') && (
                <div
                  className={cn(
                    'layer-accordion-body',
                    studioLayerOptionsSurfaceClassName,
                  )}
                >
                  <Object3DLayerSettings
                    layer={object3d}
                    baselineLayer={
                      layerBaseline?.type === 'object3d'
                        ? (layerBaseline as Object3DLayer)
                        : layerBaseline?.type === 'text3d'
                          ? migrateText3DLayerToObject3D(layerBaseline as Text3DLayer)
                          : undefined
                    }
                    templates={object3dTemplates}
                    frequencyBands={frequencyBands}
                    layerFieldResetBtnClass={layerFieldResetBtnClass}
                    studio={isStudio}
                    onPatch={(partial) => {
                      if (layer.type === 'text3d') {
                        patchLayer(layer.id, {
                          ...asObject3D(layer),
                          ...partial,
                          type: 'object3d',
                        })
                        return
                      }
                      patchLayer(layer.id, partial)
                    }}
                    onPatchModulations={(mod) => patchLayerModulations(layer.id, mod)}
                  />
                </div>
              )}

              {expanded && layer.type === 'shader' && shader && (
                <div
                  className={cn(
                    'layer-accordion-body',
                    studioLayerOptionsSurfaceClassName,
                  )}
                >
                  <ShaderLayerSettings
                    layer={shader}
                    baselineLayer={
                      layerBaseline?.type === 'shader'
                        ? (layerBaseline as ShaderLayer)
                        : undefined
                    }
                    presets={shaderPresets}
                    frequencyBands={frequencyBands}
                    layerFieldResetBtnClass={layerFieldResetBtnClass}
                    studio={isStudio}
                    onPatch={(partial) => patchLayer(layer.id, partial)}
                    onPatchModulations={(mod) => patchLayerModulations(layer.id, mod)}
                  />
                </div>
              )}

              <div className="studio-panel-add-fab-wrap">
                <Button
                  type="button"
                  variant="outline"
                  size="icon-xs"
                  appButton="layer-insert-below"
                  className="studio-panel-add-fab"
                  title="Add layer below"
                  onClick={(e) => toggleAddMenu(index, e)}
                >
                  +
                </Button>
              </div>
            </section>
          )
        })}
      </div>
    </Card>
    </ProjectBpmContext.Provider>
  )
}

export const LayersPanel = memo(LayersPanelInner)
