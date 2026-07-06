'use client'

import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { toColorInputValue } from '@/utils/colorInput'
import type { VisualizerSettingsPatch } from '@/lib/hooks/useVisualizerSettings'
import type { VisualizerSettings } from '@/types/visualizer'
import {
  createImageLayer,
  createTextLayer,
  createTimerLayer,
  createCircularBarsLayer,
  createColorLayer,
  CIRCULAR_BARS_LAYER_DEFAULTS,
  COLOR_LAYER_DEFAULTS,
  IMAGE_FIT_LABELS,
  IMAGE_LAYER_DEFAULTS,
  imageLayerFit,
  LAYER_TYPE_LABELS,
  TEXT_LAYER_DEFAULTS,
  TIMER_LAYER_DEFAULTS,
  type ImageFitMode,
  type ImageLayer,
  type LayerAudioAnimation,
  type TextAlign,
  type TextLayer,
  type TimerLayer,
  type CircularBarsLayer,
  type ColorLayer,
  type SpecificLayer,
  type VisualizerLayer,
  clampLayerName,
  limitLayerNameLength,
  LAYER_NAME_DISPLAY_MAX_LENGTH,
  LAYER_NAME_MAX_LENGTH,
} from '@/types/layers'
import { isSpecificLayer } from '@/types/specificLayer'
import type { LayerParamModulations } from '@/types/layerParamModulation'
import { insertLayerAfter, moveLayerToIndex, removeLayer, updateLayer } from '@/utils/layers'
import { registerImageBlobSource } from '@/utils/layerImageBlobStore'
import {
  resetLayerParamModulations,
} from '@/utils/layerParamModulation'
import {
  buildLayerBaselineMap,
  isLayerAtResetBaseline,
  layerResetValue,
} from '@/utils/layerResetBaseline'
import { RangeWithTooltip } from '@/components/visualizer/RangeWithTooltip'
import { AddLayerDialog } from '@/components/visualizer/AddLayerDialog'
import { SpecificLayerSettings } from '@/components/visualizer/SpecificLayerSettings'
import { CircularBarsLayerSettings } from '@/components/visualizer/CircularBarsLayerSettings'
import { ColorLayerSettings } from '@/components/visualizer/ColorLayerSettings'
import { LayerParamWithAnimation } from '@/components/visualizer/LayerParamWithAnimation'
import {
  LayerOptionsSeparator,
  layerOptionsDivideStackClassName,
  layerOptionsSectionClassName,
  layerParamGroupClassName,
} from '@/components/visualizer/layerOptionsLayout'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { Card, CardHeader, CardTitle } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Plus, CircleDot, GripVertical, MoreVertical, Trash2, Lock, LockOpen } from 'lucide-react'
import { cn } from '@/lib/utils'
import { appBtn } from '@/utils/appButton'

const layerFieldResetBtnClass = cn(
  appBtn('layer-field-reset'),
  'shrink-0 w-6 h-6 flex items-center justify-center rounded text-sm leading-none text-primary hover:text-primary hover:bg-primary/15 transition-colors disabled:opacity-25 disabled:pointer-events-none disabled:text-muted-foreground disabled:hover:bg-transparent disabled:hover:text-muted-foreground',
)

const HEADER_ADD_MENU_INDEX = -1
const LAYER_REORDER_MIME = 'application/x-mv-layer-id'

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

function formatScaleValue(value: number) {
  return value.toFixed(2)
}

function formatOffsetValue(value: number) {
  return value.toFixed(2)
}

function formatRotationValue(value: number) {
  return `${Math.round(value)}°`
}

function formatOpacityValue(value: number) {
  return `${Math.round(value * 100)}%`
}

function formatEffectAmountValue(value: number) {
  return `${(value * 100).toFixed(2)}%`
}

function formatFontSizeValue(value: number) {
  return String(Math.round(value))
}

function asImage(layer: VisualizerLayer): ImageLayer {
  return layer as ImageLayer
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

function asColor(layer: VisualizerLayer): ColorLayer {
  return layer as ColorLayer
}

function layerLabel(layer: VisualizerLayer) {
  return LAYER_TYPE_LABELS[layer.type] ?? layer.type
}

function layerHasContent(layer: VisualizerLayer) {
  if (layer.type === 'image') return !!asImage(layer).imageUrl
  if (layer.type === 'text') return !!asText(layer).text.trim()
  if (layer.type === 'timer') return true
  if (layer.type === 'specific') return true
  if (layer.type === 'circularBars') return true
  if (layer.type === 'color') return true
  return false
}

const layerNameInputClassName =
  'inline-block w-auto text-xs font-medium text-foreground bg-transparent border-0 p-0 h-auto shadow-none focus-visible:ring-1 focus-visible:ring-primary/40 rounded normal-case tracking-normal placeholder:text-muted-foreground'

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
  const storedName = clampLayerName(value)
  const fullName = storedName || draft.trim()
  const showFullNameTooltip = fullName.length > LAYER_NAME_DISPLAY_MAX_LENGTH
  const visibleChars = isFocused
    ? Math.min(Math.max(draft.length || 1, 1), LAYER_NAME_MAX_LENGTH)
    : Math.min(Math.max(draft.length || 1, 1), LAYER_NAME_DISPLAY_MAX_LENGTH)
  const visibleMaxCh = isFocused ? LAYER_NAME_MAX_LENGTH : LAYER_NAME_DISPLAY_MAX_LENGTH

  useEffect(() => {
    setDraft(clampLayerName(value))
    setIsFocused(false)
  }, [layerId])

  useEffect(() => {
    if (!isFocused) setDraft(clampLayerName(value))
  }, [isFocused, value])

  const input = (
    <Input
      type="text"
      className={cn(layerNameInputClassName, showFullNameTooltip && !isFocused && 'truncate')}
      style={{
        width: `${visibleChars}ch`,
        maxWidth: `${visibleMaxCh}ch`,
      }}
      value={draft}
      maxLength={LAYER_NAME_MAX_LENGTH}
      onClick={(e) => e.stopPropagation()}
      onFocus={() => {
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
  )

  if (!showFullNameTooltip || isFocused) return input

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          className="inline-block min-w-0 truncate"
          style={{ maxWidth: `${LAYER_NAME_DISPLAY_MAX_LENGTH}ch` }}
        >
          {input}
        </span>
      </TooltipTrigger>
      <TooltipContent side="top" className="text-xs max-w-xs">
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
  const scrollContainerRef = useRef<HTMLDivElement>(null)
  const [isImageDragging, setIsImageDragging] = useState(false)
  const [reorderDragId, setReorderDragId] = useState<string | null>(null)
  const [reorderDropIndex, setReorderDropIndex] = useState<number | null>(null)
  const [uploadTargetLayerId, setUploadTargetLayerId] = useState<string | null>(null)
  const [expandedLayers, setExpandedLayers] = useState<Record<string, boolean>>({})
  const [addLayerAfterIndex, setAddLayerAfterIndex] = useState<number | null>(null)
  const prevSelectedLayerIdRef = useRef<string | null>(settings.selectedLayerId)

  const layers = settings.layers ?? []
  const frequencyBands = settings.frequencyBands ?? []
  const selectedId = settings.selectedLayerId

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
        selectedLayerId: selected ?? prev.selectedLayerId,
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
          selectedLayerId: layerId,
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
        patch({ selectedLayerId: layerId })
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
      const nextSelected = next.length
        ? selectedId === id
          ? next[next.length - 1]!.id
          : selectedId
        : null
      patch({ layers: next, selectedLayerId: nextSelected })
    },
    [layers, patch, selectedId],
  )

  const clearReorderDrag = useCallback(() => {
    setReorderDragId(null)
    setReorderDropIndex(null)
  }, [])

  const handleReorderDragStart = useCallback((e: React.DragEvent, layerId: string) => {
    e.dataTransfer.effectAllowed = 'move'
    e.dataTransfer.setData(LAYER_REORDER_MIME, layerId)
    setReorderDragId(layerId)
  }, [])

  const handleReorderDragOver = useCallback((e: React.DragEvent, index: number) => {
    if (!e.dataTransfer.types.includes(LAYER_REORDER_MIME)) return
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'
    setReorderDropIndex(index)
  }, [])

  const handleReorderDrop = useCallback(
    (e: React.DragEvent, toIndex: number) => {
      const layerId = e.dataTransfer.getData(LAYER_REORDER_MIME)
      if (!layerId) return
      e.preventDefault()
      e.stopPropagation()
      setLayers(moveLayerToIndex(layers, layerId, toIndex))
      clearReorderDrag()
    },
    [clearReorderDrag, layers, setLayers],
  )

  const clearAllLayerSettings = useCallback(
    (layer: VisualizerLayer, e: React.MouseEvent) => {
      e.stopPropagation()
      if (layer.type === 'image') {
        patchLayer(layer.id, {
          visible: IMAGE_LAYER_DEFAULTS.visible,
          opacity: IMAGE_LAYER_DEFAULTS.opacity,
          locked: IMAGE_LAYER_DEFAULTS.locked,
          fit: IMAGE_LAYER_DEFAULTS.fit,
          scale: IMAGE_LAYER_DEFAULTS.scale,
          offsetX: IMAGE_LAYER_DEFAULTS.offsetX,
          offsetY: IMAGE_LAYER_DEFAULTS.offsetY,
          rotation: IMAGE_LAYER_DEFAULTS.rotation,
          flipH: IMAGE_LAYER_DEFAULTS.flipH,
          flipV: IMAGE_LAYER_DEFAULTS.flipV,
          tint: IMAGE_LAYER_DEFAULTS.tint,
          filmGrain: IMAGE_LAYER_DEFAULTS.filmGrain,
          glitch: IMAGE_LAYER_DEFAULTS.glitch,
          paramModulations: resetLayerParamModulations(layer),
          audioAnimation: { ...EMPTY_LAYER_AUDIO_ANIMATION },
        })
        return
      }
      if (layer.type === 'text') {
        patchLayer(layer.id, {
          visible: TEXT_LAYER_DEFAULTS.visible,
          opacity: TEXT_LAYER_DEFAULTS.opacity,
          locked: TEXT_LAYER_DEFAULTS.locked,
          text: TEXT_LAYER_DEFAULTS.text,
          color: TEXT_LAYER_DEFAULTS.color,
          fontSize: TEXT_LAYER_DEFAULTS.fontSize,
          fontFamily: TEXT_LAYER_DEFAULTS.fontFamily,
          fontWeight: TEXT_LAYER_DEFAULTS.fontWeight,
          textAlign: TEXT_LAYER_DEFAULTS.textAlign,
          scale: TEXT_LAYER_DEFAULTS.scale,
          offsetX: TEXT_LAYER_DEFAULTS.offsetX,
          offsetY: TEXT_LAYER_DEFAULTS.offsetY,
          rotation: TEXT_LAYER_DEFAULTS.rotation,
          paramModulations: resetLayerParamModulations(layer),
          audioAnimation: { ...EMPTY_LAYER_AUDIO_ANIMATION },
        })
        return
      }
      if (layer.type === 'timer') {
        patchLayer(layer.id, {
          visible: TIMER_LAYER_DEFAULTS.visible,
          opacity: TIMER_LAYER_DEFAULTS.opacity,
          locked: TIMER_LAYER_DEFAULTS.locked,
          placeholder: TIMER_LAYER_DEFAULTS.placeholder,
          color: TIMER_LAYER_DEFAULTS.color,
          fontSize: TIMER_LAYER_DEFAULTS.fontSize,
          fontFamily: TIMER_LAYER_DEFAULTS.fontFamily,
          fontWeight: TIMER_LAYER_DEFAULTS.fontWeight,
          textAlign: TIMER_LAYER_DEFAULTS.textAlign,
          scale: TIMER_LAYER_DEFAULTS.scale,
          offsetX: TIMER_LAYER_DEFAULTS.offsetX,
          offsetY: TIMER_LAYER_DEFAULTS.offsetY,
          rotation: TIMER_LAYER_DEFAULTS.rotation,
          paramModulations: resetLayerParamModulations(layer),
          audioAnimation: { ...EMPTY_LAYER_AUDIO_ANIMATION },
        })
        return
      }
      if (layer.type === 'circularBars') {
        patchLayer(layer.id, {
          visible: CIRCULAR_BARS_LAYER_DEFAULTS.visible,
          opacity: CIRCULAR_BARS_LAYER_DEFAULTS.opacity,
          locked: CIRCULAR_BARS_LAYER_DEFAULTS.locked,
          innerRadius: CIRCULAR_BARS_LAYER_DEFAULTS.innerRadius,
          maxBarLength: CIRCULAR_BARS_LAYER_DEFAULTS.maxBarLength,
          barCount: CIRCULAR_BARS_LAYER_DEFAULTS.barCount,
          ringCount: CIRCULAR_BARS_LAYER_DEFAULTS.ringCount,
          barWidth: CIRCULAR_BARS_LAYER_DEFAULTS.barWidth,
          rotationSpeed: CIRCULAR_BARS_LAYER_DEFAULTS.rotationSpeed,
          style: CIRCULAR_BARS_LAYER_DEFAULTS.style,
          scale: CIRCULAR_BARS_LAYER_DEFAULTS.scale,
          offsetX: CIRCULAR_BARS_LAYER_DEFAULTS.offsetX,
          offsetY: CIRCULAR_BARS_LAYER_DEFAULTS.offsetY,
          rotation: CIRCULAR_BARS_LAYER_DEFAULTS.rotation,
          highPassHz: CIRCULAR_BARS_LAYER_DEFAULTS.highPassHz,
          lowPassHz: CIRCULAR_BARS_LAYER_DEFAULTS.lowPassHz,
          primaryColor: CIRCULAR_BARS_LAYER_DEFAULTS.primaryColor,
          secondaryColor: CIRCULAR_BARS_LAYER_DEFAULTS.secondaryColor,
          paramModulations: resetLayerParamModulations(layer),
          audioAnimation: { ...EMPTY_LAYER_AUDIO_ANIMATION },
        })
        return
      }
      if (layer.type === 'color') {
        patchLayer(layer.id, {
          visible: COLOR_LAYER_DEFAULTS.visible,
          opacity: COLOR_LAYER_DEFAULTS.opacity,
          locked: COLOR_LAYER_DEFAULTS.locked,
          fillType: COLOR_LAYER_DEFAULTS.fillType,
          solidColor: COLOR_LAYER_DEFAULTS.solidColor,
          gradientStartColor: COLOR_LAYER_DEFAULTS.gradientStartColor,
          gradientEndColor: COLOR_LAYER_DEFAULTS.gradientEndColor,
          gradientAngle: COLOR_LAYER_DEFAULTS.gradientAngle,
          width: COLOR_LAYER_DEFAULTS.width,
          height: COLOR_LAYER_DEFAULTS.height,
          borderWidth: COLOR_LAYER_DEFAULTS.borderWidth,
          borderColor: COLOR_LAYER_DEFAULTS.borderColor,
          borderRadius: COLOR_LAYER_DEFAULTS.borderRadius,
          blur: COLOR_LAYER_DEFAULTS.blur,
          shadowEnabled: COLOR_LAYER_DEFAULTS.shadowEnabled,
          shadowBlur: COLOR_LAYER_DEFAULTS.shadowBlur,
          shadowColor: COLOR_LAYER_DEFAULTS.shadowColor,
          shadowOffsetX: COLOR_LAYER_DEFAULTS.shadowOffsetX,
          shadowOffsetY: COLOR_LAYER_DEFAULTS.shadowOffsetY,
          scale: COLOR_LAYER_DEFAULTS.scale,
          offsetX: COLOR_LAYER_DEFAULTS.offsetX,
          offsetY: COLOR_LAYER_DEFAULTS.offsetY,
          rotation: COLOR_LAYER_DEFAULTS.rotation,
          paramModulations: resetLayerParamModulations(layer),
          audioAnimation: { ...EMPTY_LAYER_AUDIO_ANIMATION },
        })
      }
    },
    [patchLayer],
  )

  const closeAddLayerDialog = useCallback(() => {
    setAddLayerAfterIndex(null)
  }, [])

  const openAddLayerDialog = useCallback((afterIndex: number) => {
    setAddLayerAfterIndex(afterIndex)
  }, [])

  const resolveInsertAfterIndex = useCallback(
    (afterIndex: number) => {
      if (afterIndex === HEADER_ADD_MENU_INDEX && layers.length > 0) {
        return layers.length - 1
      }
      return afterIndex
    },
    [layers.length],
  )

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

  const handleAddImageLayer = useCallback(() => {
    if (addLayerAfterIndex === null) return
    insertImageLayerAfter(resolveInsertAfterIndex(addLayerAfterIndex))
  }, [addLayerAfterIndex, insertImageLayerAfter, resolveInsertAfterIndex])

  const handleAddTextLayer = useCallback(() => {
    if (addLayerAfterIndex === null) return
    insertTextLayerAfter(resolveInsertAfterIndex(addLayerAfterIndex))
  }, [addLayerAfterIndex, insertTextLayerAfter, resolveInsertAfterIndex])

  const handleAddTimerLayer = useCallback(() => {
    if (addLayerAfterIndex === null) return
    insertTimerLayerAfter(resolveInsertAfterIndex(addLayerAfterIndex))
  }, [addLayerAfterIndex, insertTimerLayerAfter, resolveInsertAfterIndex])

  const handleAddCircularBarsLayer = useCallback(() => {
    if (addLayerAfterIndex === null) return
    insertCircularBarsLayerAfter(resolveInsertAfterIndex(addLayerAfterIndex))
  }, [addLayerAfterIndex, insertCircularBarsLayerAfter, resolveInsertAfterIndex])

  const handleAddColorLayer = useCallback(() => {
    if (addLayerAfterIndex === null) return
    insertColorLayerAfter(resolveInsertAfterIndex(addLayerAfterIndex))
  }, [addLayerAfterIndex, insertColorLayerAfter, resolveInsertAfterIndex])

  const triggerUpload = useCallback((layerId: string) => {
    setUploadTargetLayerId(layerId)
    imageInputRef.current?.click()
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

  const onDrop = useCallback(
    (e: React.DragEvent, layerId?: string) => {
      e.preventDefault()
      setIsImageDragging(false)
      const file = e.dataTransfer?.files?.[0]
      if (!file || !file.type.startsWith('image/')) return

      const targetId = layerId ?? uploadTargetLayerId ?? selectedId
      if (!targetId) return

      patch({ selectedLayerId: targetId })
      if (!isExpanded(targetId)) setExpanded(targetId, true)
      applyImageToLayer(targetId, file)
    },
    [applyImageToLayer, isExpanded, patch, selectedId, setExpanded, uploadTargetLayerId],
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

  useEffect(() => {
    if (layers.length === 0) {
      const layer = createImageLayer()
      setLayers([layer], layer.id)
      setExpanded(layer.id, true)
    }
  }, [layers.length, setExpanded, setLayers])

  const layerIdSignature = layers.map((l) => l.id).join('|')

  useEffect(() => {
    if (layers.length === 0) return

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

  const sectionHeaderClass = cn(
    'w-full flex items-center justify-between p-4 text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer gap-2',
    isStudio
      ? 'text-white/45 hover:bg-white/[0.04]'
      : 'text-muted-foreground hover:bg-accent',
  )

  return (
    <Card
      className={cn(
        'studio-panel flex flex-col gap-0 py-0 min-h-0',
        isStudio
          ? 'min-h-0 flex-1 overflow-hidden bg-transparent border-0 shadow-none rounded-none text-white'
          : 'min-h-0 flex-1 bg-card border-border',
        className,
      )}
    >
      <CardHeader
        className={cn(
          'px-4 py-3 shrink-0 flex flex-row items-center justify-between space-y-0',
          isStudio ? 'border-b border-white/[0.08]' : 'border-b border-border',
        )}
      >
        <CardTitle className={cn('text-sm font-semibold tracking-wide', isStudio && 'text-white')}>
          Layers
        </CardTitle>
        <Button
          type="button"
          variant={isStudio ? 'onDark' : 'ghost'}
          size="icon-xs"
          appButton="layers-add"
          className={cn(isStudio && 'hover:bg-white/10', !isStudio && 'text-muted-foreground')}
          title="Add layer"
          onClick={(e) => toggleAddMenu(HEADER_ADD_MENU_INDEX, e)}
        >
          <Plus className="size-3.5" />
        </Button>
      </CardHeader>

      <AddLayerDialog
        open={addLayerAfterIndex !== null}
        onOpenChange={(open) => {
          if (!open) closeAddLayerDialog()
        }}
        onSelectImage={handleAddImageLayer}
        onSelectText={handleAddTextLayer}
        onSelectTimer={handleAddTimerLayer}
        onSelectCircularBars={handleAddCircularBarsLayer}
        onSelectColor={handleAddColorLayer}
      />

      <input
        ref={imageInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={onImageSelect}
      />

      <div ref={scrollContainerRef} className="studio-sidebar-scroll min-h-0 flex-1 overflow-y-auto">
        {layers.map((layer, index) => {
          const img = layer.type === 'image' ? asImage(layer) : null
          const text = layer.type === 'text' ? asText(layer) : null
          const timer = layer.type === 'timer' ? asTimer(layer) : null
          const specific = layer.type === 'specific' ? asSpecific(layer) : null
          const circularBars = layer.type === 'circularBars' ? asCircularBars(layer) : null
          const color = layer.type === 'color' ? asColor(layer) : null
          const expanded = isExpanded(layer.id)
          const layerBaseline = baselineById?.[layer.id]
          const resetValue = <T,>(read: (entry: VisualizerLayer) => T, factoryDefault: T) =>
            layerResetValue(layer, layerBaseline, read, factoryDefault)

          return (
            <section
              key={layer.id}
              data-layer-id={layer.id}
              className={cn(
                'relative overflow-visible transition-opacity',
                isStudio ? 'border-b border-white/[0.06]' : 'border-b border-border',
                selectedId === layer.id && 'layer-accordion--active',
                reorderDragId === layer.id && 'opacity-45',
                reorderDropIndex === index &&
                reorderDragId !== layer.id &&
                'ring-1 ring-inset ring-primary/60',
              )}
              onDragOver={(e) => handleReorderDragOver(e, index)}
              onDrop={(e) => handleReorderDrop(e, index)}
              onDragLeave={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                  setReorderDropIndex((prev) => (prev === index ? null : prev))
                }
              }}
            >
              <div
                role="button"
                tabIndex={0}
                className={cn(
                  sectionHeaderClass,
                  selectedId === layer.id
                    ? isStudio
                      ? 'bg-primary/15 text-white'
                      : 'bg-primary/10 text-foreground'
                    : '',
                )}
                onClick={() => toggleAccordion(layer.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    toggleAccordion(layer.id)
                  }
                }}
              >
                <span className="flex items-center gap-2 min-w-0 flex-1 normal-case tracking-normal">
                  <button
                    type="button"
                    draggable
                    className={cn(
                      appBtn('layer-reorder-handle'),
                      'shrink-0 cursor-grab touch-none p-0.5 text-muted-foreground hover:text-foreground active:cursor-grabbing',
                    )}
                    title="Drag to reorder"
                    aria-label="Drag to reorder layer"
                    onClick={(e) => e.stopPropagation()}
                    onDragStart={(e) => handleReorderDragStart(e, layer.id)}
                    onDragEnd={clearReorderDrag}
                  >
                    <GripVertical className="size-3.5" aria-hidden />
                  </button>
                  <button
                    type="button"
                    className={cn(
                      appBtn('layer-toggle-visibility'),
                      'text-muted-foreground hover:text-foreground p-0.5 shrink-0',
                    )}
                    title={layer.visible ? 'Hide layer' : 'Show layer'}
                    onClick={(e) => toggleVisibility(layer, e)}
                  >
                    {layer.visible ? (
                      <span className="text-xs">👁</span>
                    ) : (
                      <span className="text-xs opacity-40">👁‍🗨</span>
                    )}
                  </button>
                  <button
                    type="button"
                    className={cn(
                      appBtn('layer-toggle-lock'),
                      'text-muted-foreground hover:text-foreground p-0.5 shrink-0',
                      layer.locked && 'text-primary',
                    )}
                    title={layer.locked ? 'Unlock layer (allow canvas drag)' : 'Lock layer (block canvas drag)'}
                    aria-label={layer.locked ? 'Unlock layer' : 'Lock layer'}
                    aria-pressed={layer.locked}
                    onClick={(e) => toggleLock(layer, e)}
                  >
                    {layer.locked ? (
                      <Lock className="size-3.5" aria-hidden />
                    ) : (
                      <LockOpen className="size-3.5 opacity-60" aria-hidden />
                    )}
                  </button>
                  {layer.type === 'image' && img?.imageUrl ? (
                    <span className="w-7 h-7 rounded overflow-hidden shrink-0 border border-border bg-muted">
                      <img src={img.imageUrl} alt="" className="w-full h-full object-cover" />
                    </span>
                  ) : layer.type === 'text' ? (
                    <span className="w-7 h-7 rounded shrink-0 border border-border bg-muted flex items-center justify-center text-[10px] font-semibold text-foreground">
                      Aa
                    </span>
                  ) : layer.type === 'timer' ? (
                    <span className="w-7 h-7 rounded shrink-0 border border-border bg-muted flex items-center justify-center text-[10px] font-mono font-semibold text-foreground">
                      0:00
                    </span>
                  ) : layer.type === 'specific' ? (
                    <span className="w-7 h-7 rounded shrink-0 border border-border bg-muted flex items-center justify-center text-[10px] font-semibold text-foreground">
                      ◎
                    </span>
                  ) : layer.type === 'circularBars' ? (
                    <span className="w-7 h-7 rounded shrink-0 border border-border bg-muted flex items-center justify-center text-foreground">
                      <CircleDot className="size-4" aria-hidden />
                    </span>
                  ) : layer.type === 'color' ? (
                    <span
                      className="w-7 h-7 rounded shrink-0 border border-border overflow-hidden"
                      style={{
                        background:
                          color?.fillType === 'solid'
                            ? color.solidColor
                            : `linear-gradient(135deg, ${color?.gradientStartColor ?? '#6366f1'}, ${color?.gradientEndColor ?? '#ec4899'})`,
                      }}
                    />
                  ) : (
                    <span className="w-7 h-7 rounded shrink-0 border border-dashed border-border flex items-center justify-center text-[10px] text-muted-foreground/80">
                      ?
                    </span>
                  )}
                  <span className="min-w-0 text-left flex-1">
                    <LayerNameInput
                      layerId={layer.id}
                      value={layer.name}
                      onCommit={(name) => patchLayer(layer.id, { name })}
                    />
                    <span className="block text-[10px] text-muted-foreground normal-case tracking-normal">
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
                                : layer.type === 'color'
                                  ? 'Color fill'
                                  : 'No image'}
                    </span>
                  </span>
                </span>
                <span className="flex items-center gap-1 shrink-0">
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
                        variant={isStudio ? 'onDark' : 'ghost'}
                        size="icon-sm"
                        appButton="layer-actions-menu"
                        className={cn(
                          'shrink-0 text-muted-foreground hover:text-foreground',
                          isStudio && 'hover:bg-white/10',
                        )}
                        title="Layer actions"
                        aria-label="Layer actions"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <MoreVertical className="size-4" aria-hidden />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="min-w-[10rem]">
                      <DropdownMenuItem
                        variant="destructive"
                        className="cursor-pointer"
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
                  <span className="text-muted-foreground">{expanded ? '−' : '+'}</span>
                </span>
              </div>

              {expanded && layer.type === 'image' && img && (
                <div
                  className={cn(
                    'p-3 border-t',
                    isStudio
                      ? 'bg-[#141418]/80 border-white/[0.06]'
                      : 'bg-muted/50 border-border',
                  )}
                  onDragOver={(e) => {
                    if (!e.dataTransfer.types.includes('Files')) return
                    e.preventDefault()
                    setIsImageDragging(true)
                  }}
                  onDragLeave={(e) => {
                    if (!e.dataTransfer.types.includes('Files')) return
                    e.preventDefault()
                    setIsImageDragging(false)
                  }}
                  onDrop={(e) => onDrop(e, layer.id)}
                >
                  <div className={layerOptionsSectionClassName}>
                    <p className="flex flex-col gap-1 text-[10px] uppercase tracking-wider text-muted-foreground">
                      Image
                    </p>
                    <div
                      className={[
                        'rounded-lg border border-dashed transition-colors overflow-hidden',
                        isImageDragging
                          ? 'border-primary/50 bg-primary/5'
                          : 'border-border bg-muted/30',
                      ].join(' ')}
                    >
                      {img.imageUrl ? (
                        <div className="relative max-h-36 bg-muted">
                          <img
                            src={img.imageUrl}
                            alt="Layer preview"
                            className="w-full max-h-36 object-contain"
                          />
                        </div>
                      ) : (
                        <div className="flex flex-col items-center justify-center gap-2 p-4 min-h-[5rem]">
                          <p className="text-sm text-muted-foreground text-center">
                            Upload an image to show it on the canvas
                          </p>
                        </div>
                      )}
                      <div className={cn('p-2 border-t flex gap-2', isStudio ? 'border-white/[0.06]' : 'border-border')}>
                        <Button
                          type="button"
                          variant={isStudio ? 'cta' : 'default'}
                          appButton="layer-image-upload"
                          className="flex-1 text-sm"
                          onClick={() => triggerUpload(layer.id)}
                        >
                          {img.imageUrl ? 'Replace image' : 'Upload image'}
                        </Button>
                        {img.imageUrl && (
                          <Button
                            type="button"
                            variant={isStudio ? 'onDark' : 'ghost'}
                            size="sm"
                            appButton="layer-image-remove"
                            className="px-3"
                            onClick={() => patchLayer(layer.id, { imageUrl: null })}
                          >
                            Remove
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>

                  {img.imageUrl && (
                    <>
                      <LayerOptionsSeparator studio={isStudio} />

                      <div className={layerOptionsSectionClassName}>
                        <div className="flex flex-col gap-1 text-[10px] uppercase tracking-wider text-muted-foreground">
                          <span className="flex items-center justify-between gap-2 w-full">
                            <span>Fit</span>
                            <button
                              type="button"
                              className={layerFieldResetBtnClass}
                              title="Reset to default"
                              disabled={imageLayerFit(img) === resetValue((entry) => imageLayerFit(asImage(entry)), IMAGE_LAYER_DEFAULTS.fit)}
                              onClick={(e) => {
                                e.stopPropagation()
                                patchLayer(layer.id, { fit: resetValue((entry) => imageLayerFit(asImage(entry)), IMAGE_LAYER_DEFAULTS.fit) })
                              }}
                            >
                              ↺
                            </button>
                          </span>
                          <Select
                            value={imageLayerFit(img)}
                            onValueChange={(fit) =>
                              patchLayer(layer.id, { fit: fit as ImageFitMode })
                            }
                          >
                            <SelectTrigger className="w-full normal-case tracking-normal">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {Object.entries(IMAGE_FIT_LABELS).map(([mode, label]) => (
                                <SelectItem key={mode} value={mode}>
                                  {label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <p className="text-[10px] text-muted-foreground -mt-2">
                          {imageLayerFit(img) === 'cover'
                            ? 'Fills the preview edge to edge (may crop edges)'
                            : 'Shows the full image with correct aspect ratio'}
                        </p>
                      </div>

                      <LayerOptionsSeparator studio={isStudio} />

                      <div className={layerOptionsDivideStackClassName(isStudio)}>
                        <LayerParamWithAnimation
                          label={imageLayerFit(img) === 'cover' ? 'Zoom' : 'Scale'}
                          layer={layer}
                          layerType="image"
                          paramKey="scale"
                          frequencyBands={frequencyBands}
                          value={img.scale}
                          defaultValue={resetValue((entry) => asImage(entry).scale, IMAGE_LAYER_DEFAULTS.scale)}
                          min={0.25}
                          max={2}
                          step={0.05}
                          format={formatScaleValue}
                          resetBtnClass={layerFieldResetBtnClass}
                          baselineLayer={layerBaseline}
                          onValueChange={(scale) => patchLayer(layer.id, { scale })}
                          onPatchModulations={(mod) => patchLayerModulations(layer.id, mod)}
                        />

                        {(['offsetX', 'offsetY'] as const).map((paramKey) => (
                          <LayerParamWithAnimation
                            key={paramKey}
                            label={paramKey === 'offsetX' ? 'Position X' : 'Position Y'}
                            layer={layer}
                            layerType="image"
                            paramKey={paramKey}
                            frequencyBands={frequencyBands}
                            value={img[paramKey]}
                            defaultValue={resetValue((entry) => asImage(entry)[paramKey], IMAGE_LAYER_DEFAULTS[paramKey])}
                            min={-1}
                            max={1}
                            step={0.01}
                            format={formatOffsetValue}
                            resetBtnClass={layerFieldResetBtnClass}
                            baselineLayer={layerBaseline}
                            onValueChange={(value) => patchLayer(layer.id, { [paramKey]: value })}
                            onPatchModulations={(mod) => patchLayerModulations(layer.id, mod)}
                          />
                        ))}

                        <LayerParamWithAnimation
                          label="Rotation"
                          layer={layer}
                          layerType="image"
                          paramKey="rotation"
                          frequencyBands={frequencyBands}
                          value={img.rotation}
                          defaultValue={resetValue((entry) => asImage(entry).rotation, IMAGE_LAYER_DEFAULTS.rotation)}
                          min={0}
                          max={360}
                          step={1}
                          format={formatRotationValue}
                          resetBtnClass={layerFieldResetBtnClass}
                          baselineLayer={layerBaseline}
                          onValueChange={(rotation) => patchLayer(layer.id, { rotation })}
                          onPatchModulations={(mod) => patchLayerModulations(layer.id, mod)}
                        />
                      </div>

                      <LayerOptionsSeparator studio={isStudio} />

                      <div className={layerOptionsSectionClassName}>
                        <div className="space-y-2">
                          {(['flipH', 'flipV'] as const).map((flipKey) => (
                            <div key={flipKey} className="flex items-center justify-between gap-2 w-full">
                              <Label className="flex items-center gap-2 text-sm text-foreground font-normal cursor-pointer">
                                <Checkbox
                                  checked={img[flipKey]}
                                  onCheckedChange={(checked) =>
                                    patchLayer(layer.id, { [flipKey]: checked === true })
                                  }
                                />
                                {flipKey === 'flipH' ? 'Flip horizontal' : 'Flip vertical'}
                              </Label>
                              <button
                                type="button"
                                className={layerFieldResetBtnClass}
                                title="Reset to default"
                                disabled={img[flipKey] === resetValue((entry) => asImage(entry)[flipKey], IMAGE_LAYER_DEFAULTS[flipKey])}
                                onClick={(e) => {
                                  e.stopPropagation()
                                  patchLayer(layer.id, {
                                    [flipKey]: resetValue(
                                      (entry) => asImage(entry)[flipKey],
                                      IMAGE_LAYER_DEFAULTS[flipKey],
                                    ),
                                  })
                                }}
                              >
                                ↺
                              </button>
                            </div>
                          ))}
                        </div>

                        <div className="flex flex-col gap-1 text-[10px] uppercase tracking-wider text-muted-foreground">
                          <span className="flex items-center justify-between gap-2 w-full">
                            <span>Tint</span>
                            <button
                              type="button"
                              className={layerFieldResetBtnClass}
                              title="Reset to default"
                              disabled={img.tint === resetValue((entry) => asImage(entry).tint, IMAGE_LAYER_DEFAULTS.tint)}
                              onClick={(e) => {
                                e.stopPropagation()
                                patchLayer(layer.id, {
                                  tint: resetValue((entry) => asImage(entry).tint, IMAGE_LAYER_DEFAULTS.tint),
                                })
                              }}
                            >
                              ↺
                            </button>
                          </span>
                          <div className="flex items-center gap-2">
                            <input
                              type="color"
                              className="h-9 rounded cursor-pointer bg-transparent border border-border p-0.5 w-12 shrink-0"
                              value={toColorInputValue(img.tint, '#ffffff')}
                              onChange={(e) => patchLayer(layer.id, { tint: e.target.value })}
                            />
                            <Input
                              type="text"
                              className="flex-1 font-mono text-xs normal-case tracking-normal"
                              value={img.tint}
                              onChange={(e) => patchLayer(layer.id, { tint: e.target.value })}
                            />
                          </div>
                        </div>

                        <LayerOptionsSeparator studio={isStudio} />

                        <div className={layerOptionsDivideStackClassName(isStudio)}>
                          {(['filmGrain', 'glitch'] as const).map((effectKey) => (
                            <div key={effectKey} className={layerParamGroupClassName}>
                              <div className="flex flex-col gap-1 text-[10px] uppercase tracking-wider text-muted-foreground">
                                <span className="flex items-center justify-between gap-2 w-full">
                                  <span>{effectKey === 'filmGrain' ? 'Film grain' : 'Glitch'}</span>
                                  <button
                                    type="button"
                                    className={layerFieldResetBtnClass}
                                    title="Reset to default"
                                    disabled={img[effectKey] === resetValue((entry) => asImage(entry)[effectKey], IMAGE_LAYER_DEFAULTS[effectKey])}
                                    onClick={(e) => {
                                      e.stopPropagation()
                                      patchLayer(layer.id, {
                                        [effectKey]: resetValue(
                                          (entry) => asImage(entry)[effectKey],
                                          IMAGE_LAYER_DEFAULTS[effectKey],
                                        ),
                                      })
                                    }}
                                  >
                                    ↺
                                  </button>
                                </span>
                                <RangeWithTooltip
                                  value={
                                    effectKey === 'filmGrain'
                                      ? (img.filmGrain <= 0 ? 0.01 : Math.min(img.filmGrain, 0.20))
                                      : Math.min(img.glitch, 0.01)
                                  }
                                  min={effectKey === 'glitch' ? 0 : 0.01}
                                  max={effectKey === 'glitch' ? 0.01 : 0.20}
                                  step={effectKey === 'glitch' ? 0.0001 : 0.001}
                                  format={formatEffectAmountValue}
                                  onChange={(value) => patchLayer(layer.id, { [effectKey]: value })}
                                />
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </>
                  )}

                  <LayerOptionsSeparator studio={isStudio} />

                  <div className={layerOptionsDivideStackClassName(isStudio)}>
                    <LayerParamWithAnimation
                      label="Opacity"
                      layer={layer}
                      layerType="image"
                      paramKey="opacity"
                      frequencyBands={frequencyBands}
                      value={layer.opacity}
                      defaultValue={resetValue((entry) => asImage(entry).opacity, IMAGE_LAYER_DEFAULTS.opacity)}
                      min={0}
                      max={1}
                      step={0.01}
                      format={formatOpacityValue}
                      resetBtnClass={layerFieldResetBtnClass}
                      baselineLayer={layerBaseline}
                      onValueChange={(opacity) => patchLayer(layer.id, { opacity })}
                      onPatchModulations={(mod) => patchLayerModulations(layer.id, mod)}
                    />
                  </div>

                </div>
              )}

              {expanded && layer.type === 'text' && text && (
                <div
                  className={cn(
                    'p-3 border-t',
                    isStudio
                      ? 'bg-[#141418]/80 border-white/[0.06]'
                      : 'bg-muted/50 border-border',
                  )}
                >
                  <div className={layerOptionsSectionClassName}>
                    <div className="flex flex-col gap-1 text-[10px] uppercase tracking-wider text-muted-foreground">
                      <span className="flex items-center justify-between gap-2 w-full">
                        <span>Text</span>
                        <button
                          type="button"
                          className={layerFieldResetBtnClass}
                          title="Reset to default"
                          disabled={text.text === resetValue((entry) => asText(entry).text, TEXT_LAYER_DEFAULTS.text)}
                          onClick={(e) => {
                            e.stopPropagation()
                            patchLayer(layer.id, {
                              text: resetValue((entry) => asText(entry).text, TEXT_LAYER_DEFAULTS.text),
                            })
                          }}
                        >
                          ↺
                        </button>
                      </span>
                      <Textarea
                        rows={3}
                        className="normal-case tracking-normal resize-y min-h-[72px]"
                        value={text.text}
                        onChange={(e) => patchLayer(layer.id, { text: e.target.value })}
                      />
                    </div>
                  </div>

                  <LayerOptionsSeparator studio={isStudio} />

                  <div className={layerOptionsSectionClassName}>
                    <div className="flex flex-col gap-1 text-[10px] uppercase tracking-wider text-muted-foreground">
                      <span className="flex items-center justify-between gap-2 w-full">
                        <span>Color</span>
                        <button
                          type="button"
                          className={layerFieldResetBtnClass}
                          title="Reset to default"
                          disabled={text.color === resetValue((entry) => asText(entry).color, TEXT_LAYER_DEFAULTS.color)}
                          onClick={(e) => {
                            e.stopPropagation()
                            patchLayer(layer.id, {
                              color: resetValue((entry) => asText(entry).color, TEXT_LAYER_DEFAULTS.color),
                            })
                          }}
                        >
                          ↺
                        </button>
                      </span>
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          className="h-9 rounded cursor-pointer bg-transparent border border-border p-0.5 w-12 shrink-0"
                          value={toColorInputValue(text.color, '#ffffff')}
                          onChange={(e) => patchLayer(layer.id, { color: e.target.value })}
                        />
                        <Input
                          type="text"
                          className="flex-1 font-mono text-xs normal-case tracking-normal"
                          value={text.color}
                          onChange={(e) => patchLayer(layer.id, { color: e.target.value })}
                        />
                      </div>
                    </div>
                  </div>

                  <LayerOptionsSeparator studio={isStudio} />

                  <div className={layerOptionsSectionClassName}>
                    <div className="flex flex-col gap-1 text-[10px] uppercase tracking-wider text-muted-foreground">
                      <span className="flex items-center justify-between gap-2 w-full">
                        <span>Align</span>
                        <button
                          type="button"
                          className={layerFieldResetBtnClass}
                          title="Reset to default"
                          disabled={text.textAlign === resetValue((entry) => asText(entry).textAlign, TEXT_LAYER_DEFAULTS.textAlign)}
                          onClick={(e) => {
                            e.stopPropagation()
                            patchLayer(layer.id, {
                              textAlign: resetValue((entry) => asText(entry).textAlign, TEXT_LAYER_DEFAULTS.textAlign),
                            })
                          }}
                        >
                          ↺
                        </button>
                      </span>
                      <Select
                        value={text.textAlign}
                        onValueChange={(align) =>
                          patchLayer(layer.id, { textAlign: align as TextAlign })
                        }
                      >
                        <SelectTrigger className="w-full normal-case tracking-normal">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="left">Left</SelectItem>
                          <SelectItem value="center">Center</SelectItem>
                          <SelectItem value="right">Right</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <LayerOptionsSeparator studio={isStudio} />

                  <div className={layerOptionsDivideStackClassName(isStudio)}>
                    <LayerParamWithAnimation
                      label="Font size"
                      layer={layer}
                      layerType="text"
                      paramKey="fontSize"
                      frequencyBands={frequencyBands}
                      value={text.fontSize}
                      defaultValue={resetValue((entry) => asText(entry).fontSize, TEXT_LAYER_DEFAULTS.fontSize)}
                      min={12}
                      max={160}
                      step={1}
                      format={formatFontSizeValue}
                      resetBtnClass={layerFieldResetBtnClass}
                      baselineLayer={layerBaseline}
                      onValueChange={(fontSize) => patchLayer(layer.id, { fontSize })}
                      onPatchModulations={(mod) => patchLayerModulations(layer.id, mod)}
                    />

                    {(['scale', 'offsetX', 'offsetY', 'rotation'] as const).map((paramKey) => {
                      const labels: Record<typeof paramKey, string> = {
                        scale: 'Scale',
                        offsetX: 'Position X',
                        offsetY: 'Position Y',
                        rotation: 'Rotation',
                      }
                      const rangeProps =
                        paramKey === 'scale'
                          ? { min: 0.25, max: 2, step: 0.05, format: formatScaleValue }
                          : paramKey === 'rotation'
                            ? { min: 0, max: 360, step: 1, format: formatRotationValue }
                            : { min: -1, max: 1, step: 0.01, format: formatOffsetValue }

                      return (
                        <LayerParamWithAnimation
                          key={paramKey}
                          label={labels[paramKey]}
                          layer={layer}
                          layerType="text"
                          paramKey={paramKey}
                          frequencyBands={frequencyBands}
                          value={text[paramKey]}
                          defaultValue={resetValue((entry) => asText(entry)[paramKey], TEXT_LAYER_DEFAULTS[paramKey])}
                          resetBtnClass={layerFieldResetBtnClass}
                          baselineLayer={layerBaseline}
                          onValueChange={(value) => patchLayer(layer.id, { [paramKey]: value })}
                          onPatchModulations={(mod) => patchLayerModulations(layer.id, mod)}
                          {...rangeProps}
                        />
                      )
                    })}

                    <LayerParamWithAnimation
                      label="Opacity"
                      layer={layer}
                      layerType="text"
                      paramKey="opacity"
                      frequencyBands={frequencyBands}
                      value={layer.opacity}
                      defaultValue={resetValue((entry) => asText(entry).opacity, TEXT_LAYER_DEFAULTS.opacity)}
                      min={0}
                      max={1}
                      step={0.01}
                      format={formatOpacityValue}
                      resetBtnClass={layerFieldResetBtnClass}
                      baselineLayer={layerBaseline}
                      onValueChange={(opacity) => patchLayer(layer.id, { opacity })}
                      onPatchModulations={(mod) => patchLayerModulations(layer.id, mod)}
                    />
                  </div>

                </div>
              )}

              {expanded && layer.type === 'timer' && timer && (
                <div
                  className={cn(
                    'p-3 border-t',
                    isStudio
                      ? 'bg-[#141418]/80 border-white/[0.06]'
                      : 'bg-muted/50 border-border',
                  )}
                >
                  <div className={layerOptionsSectionClassName}>
                    <p className="text-xs text-muted-foreground normal-case tracking-normal">
                      Displays live track time as minutes:seconds while audio plays.
                    </p>

                    <div className="flex flex-col gap-1 text-[10px] uppercase tracking-wider text-muted-foreground">
                      <span>Idle placeholder</span>
                      <Input
                        type="text"
                        className="normal-case tracking-normal font-mono"
                        value={timer.placeholder}
                        placeholder="0:00"
                        onChange={(e) => patchLayer(layer.id, { placeholder: e.target.value })}
                      />
                    </div>
                  </div>

                  <LayerOptionsSeparator studio={isStudio} />

                  <div className={layerOptionsSectionClassName}>
                    <div className="flex flex-col gap-1 text-[10px] uppercase tracking-wider text-muted-foreground">
                      <span>Color</span>
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          className="h-9 rounded cursor-pointer bg-transparent border border-border p-0.5 w-12 shrink-0"
                          value={toColorInputValue(timer.color, '#ffffff')}
                          onChange={(e) => patchLayer(layer.id, { color: e.target.value })}
                        />
                        <Input
                          type="text"
                          className="flex-1 font-mono text-xs normal-case tracking-normal"
                          value={timer.color}
                          onChange={(e) => patchLayer(layer.id, { color: e.target.value })}
                        />
                      </div>
                    </div>
                  </div>

                  <LayerOptionsSeparator studio={isStudio} />

                  <div className={layerOptionsSectionClassName}>
                    <div className="flex flex-col gap-1 text-[10px] uppercase tracking-wider text-muted-foreground">
                      <span>Align</span>
                      <Select
                        value={timer.textAlign}
                        onValueChange={(align) =>
                          patchLayer(layer.id, { textAlign: align as TextAlign })
                        }
                      >
                        <SelectTrigger className="w-full normal-case tracking-normal">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="left">Left</SelectItem>
                          <SelectItem value="center">Center</SelectItem>
                          <SelectItem value="right">Right</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <LayerOptionsSeparator studio={isStudio} />

                  <div className={layerOptionsDivideStackClassName(isStudio)}>
                    <LayerParamWithAnimation
                      label="Font size"
                      layer={layer}
                      layerType="timer"
                      paramKey="fontSize"
                      frequencyBands={frequencyBands}
                      value={timer.fontSize}
                      defaultValue={resetValue((entry) => asTimer(entry).fontSize, TIMER_LAYER_DEFAULTS.fontSize)}
                      min={12}
                      max={160}
                      step={1}
                      format={formatFontSizeValue}
                      resetBtnClass={layerFieldResetBtnClass}
                      baselineLayer={layerBaseline}
                      onValueChange={(fontSize) => patchLayer(layer.id, { fontSize })}
                      onPatchModulations={(mod) => patchLayerModulations(layer.id, mod)}
                    />

                    {(['scale', 'offsetX', 'offsetY', 'rotation'] as const).map((paramKey) => {
                      const labels: Record<typeof paramKey, string> = {
                        scale: 'Scale',
                        offsetX: 'Position X',
                        offsetY: 'Position Y',
                        rotation: 'Rotation',
                      }
                      const rangeProps =
                        paramKey === 'scale'
                          ? { min: 0.25, max: 2, step: 0.05, format: formatScaleValue }
                          : paramKey === 'rotation'
                            ? { min: 0, max: 360, step: 1, format: formatRotationValue }
                            : { min: -1, max: 1, step: 0.01, format: formatOffsetValue }

                      return (
                        <LayerParamWithAnimation
                          key={paramKey}
                          label={labels[paramKey]}
                          layer={layer}
                          layerType="timer"
                          paramKey={paramKey}
                          frequencyBands={frequencyBands}
                          value={timer[paramKey]}
                          defaultValue={resetValue((entry) => asTimer(entry)[paramKey], TIMER_LAYER_DEFAULTS[paramKey])}
                          resetBtnClass={layerFieldResetBtnClass}
                          baselineLayer={layerBaseline}
                          onValueChange={(value) => patchLayer(layer.id, { [paramKey]: value })}
                          onPatchModulations={(mod) => patchLayerModulations(layer.id, mod)}
                          {...rangeProps}
                        />
                      )
                    })}

                    <LayerParamWithAnimation
                      label="Opacity"
                      layer={layer}
                      layerType="timer"
                      paramKey="opacity"
                      frequencyBands={frequencyBands}
                      value={layer.opacity}
                      defaultValue={resetValue((entry) => asTimer(entry).opacity, TIMER_LAYER_DEFAULTS.opacity)}
                      min={0}
                      max={1}
                      step={0.01}
                      format={formatOpacityValue}
                      resetBtnClass={layerFieldResetBtnClass}
                      baselineLayer={layerBaseline}
                      onValueChange={(opacity) => patchLayer(layer.id, { opacity })}
                      onPatchModulations={(mod) => patchLayerModulations(layer.id, mod)}
                    />
                  </div>

                </div>
              )}

              {expanded && layer.type === 'specific' && specific && (
                <div
                  className={cn(
                    'p-3 border-t',
                    isStudio
                      ? 'bg-[#141418]/80 border-white/[0.06]'
                      : 'bg-muted/50 border-border',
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
                    'p-3 border-t',
                    isStudio
                      ? 'bg-[#141418]/80 border-white/[0.06]'
                      : 'bg-muted/50 border-border',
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

              {expanded && layer.type === 'color' && color && (
                <div
                  className={cn(
                    'p-3 border-t',
                    isStudio
                      ? 'bg-[#141418]/80 border-white/[0.06]'
                      : 'bg-muted/50 border-border',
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

              <div className="absolute inset-x-0 bottom-0 z-10 flex translate-y-1/2 justify-center pointer-events-none">
                <Button
                  type="button"
                  variant="outline"
                  size="icon-xs"
                  appButton="layer-insert-below"
                  className="pointer-events-auto bg-popover w-6 h-6 rounded-full text-sm leading-none text-muted-foreground border hover:text-foreground hover:border-primary/50 hover:bg-accent"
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
  )
}

export const LayersPanel = memo(LayersPanelInner)
