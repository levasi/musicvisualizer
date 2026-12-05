'use client'

import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { toColorInputValue } from '@/utils/colorInput'
import type { VisualizerSettingsPatch } from '@/lib/hooks/useVisualizerSettings'
import type { VisualizerSettings } from '@/types/visualizer'
import {
  createImageLayer,
  createVideoLayer,
  createTextLayer,
  createTimerLayer,
  createCircularBarsLayer,
  createWaveformLayer,
  createStereoTraceLayer,
  createSnowLayer,
  createColorLayer,
  createShapeLayer,
  createShaderLayer,
  resetCircularBarsToFactory,
  resetWaveformToFactory,
  resetStereoTraceToFactory,
  resetSnowToFactory,
  resetImageToFactory,
  resetVideoToFactory,
  resetTextToFactory,
  resetTimerToFactory,
  resetColorToFactory,
  resetShapeToFactory,
  COLOR_LAYER_DEFAULTS,
  SHAPE_LAYER_DEFAULTS,
  SHAPE_KIND_LABELS,
  IMAGE_FIT_LABELS,
  IMAGE_LAYER_DEFAULTS,
  VIDEO_LAYER_DEFAULTS,
  imageLayerFit,
  videoLayerFit,
  LAYER_TYPE_LABELS,
  TEXT_LAYER_DEFAULTS,
  TEXT_TRANSFORM_LABELS,
  TIMER_LAYER_DEFAULTS,
  SHADER_LAYER_DEFAULTS,
  OBJECT3D_LAYER_DEFAULTS,
  type ImageFitMode,
  type ImageLayer,
  type VideoLayer,
  type LayerAudioAnimation,
  type TextAlign,
  type TextFontStyle,
  type TextLayer,
  type TextTransform,
  type TimerLayer,
  type CircularBarsLayer,
  type WaveformLayer,
  type StereoTraceLayer,
  type SnowLayer,
  type ColorLayer,
  type ShapeKind,
  type ShapeLayer,
  type Object3DLayer,
  type Text3DLayer,
  type ShaderLayer,
  type SpecificLayer,
  type VisualizerLayer,
  clampLayerName,
  limitLayerNameLength,
  LAYER_NAME_DISPLAY_MAX_LENGTH,
  LAYER_NAME_MAX_LENGTH,
} from '@/types/layers'
import { isSpecificLayer } from '@/types/specificLayer'
import type { ShaderPreset } from '@/types/shaderPreset'
import { defaultShaderUniformValues } from '@/types/shaderPreset'
import { useShaderPresets } from '@/lib/hooks/useShaderPresets'
import { useObject3DTemplates } from '@/lib/hooks/useObject3DTemplates'
import type { Object3DTemplate } from '@/types/object3dTemplate'
import { createObject3DLayerFromTemplate, migrateText3DLayerToObject3D } from '@/utils/object3dResolve'
import { TEXT_LAYER_FONT_WEIGHT_OPTIONS } from '@/utils/textLayerFonts'
import type { LayerParamModulations } from '@/types/layerParamModulation'
import { duplicateLayer, insertLayerAfter, moveLayerToIndex, removeLayer, updateLayer } from '@/utils/layers'
import { resolveSelectedLayerIds, selectOnlyLayer, toggleLayerInSelection } from '@/utils/layerSelection'
import { registerImageBlobSource } from '@/utils/layerImageBlobStore'
import {
  formatOffsetValue,
  formatOpacityValue,
  formatRotationValue,
  formatScaleValue,
} from '@/utils/layerParamFormatters'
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
import { SpecificLayerSettings } from '@/layers/specific/Settings'
import { CircularBarsLayerSettings } from '@/layers/circularBars/Settings'
import { WaveformLayerSettings } from '@/layers/waveform/Settings'
import { StereoTraceLayerSettings } from '@/layers/stereoTrace/Settings'
import { SnowLayerSettings } from '@/layers/snow/Settings'
import { ColorLayerSettings } from '@/layers/color/Settings'
import { ShapeLayerSettings } from '@/layers/shape/Settings'
import { Object3DLayerSettings } from '@/layers/object3d/Settings'
import { ShaderLayerSettings } from '@/layers/shader/Settings'
import { ShaderPresetPickerDialog } from '@/components/visualizer/ShaderPresetPickerDialog'
import { Object3DPresetPickerDialog } from '@/components/visualizer/Object3DPresetPickerDialog'
import { LayerParamWithAnimation } from '@/components/visualizer/LayerParamWithAnimation'
import { LayerMediaDropzone } from '@/components/visualizer/LayerMediaDropzone'
import {
  TextStyleColorField,
  TextStyleFontFamilyField,
  TextStyleRangeField,
} from '@/components/visualizer/layerTextStyleFields'
import {
  LayerOptionsSeparator,
  layerOptionsDivideStackClassName,
  layerOptionsSectionClassName,
  layerParamGroupClassName,
  studioLayerOptionsSurfaceClassName,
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
import {
  Activity,
  AudioWaveform,
  CircleDot,
  Box,
  Film,
  FlaskConical,
  GripVertical,
  MoreVertical,
  Shapes,
  Snowflake,
  Trash2,
  Lock,
  LockOpen,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { appBtn } from '@/utils/appButton'

const layerFieldResetBtnClass = cn(appBtn('layer-field-reset'), 'layer-field__reset')

const BEFORE_FIRST_LAYER_INDEX = -1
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

function formatEffectAmountValue(value: number) {
  return `${(value * 100).toFixed(2)}%`
}

function formatFontSizeValue(value: number) {
  return String(Math.round(value))
}

function formatSignedValue(value: number) {
  const rounded = Math.round(value)
  return rounded > 0 ? `+${rounded}` : String(rounded)
}

function formatMultiplierValue(value: number) {
  return value.toFixed(2)
}

function formatPxValue(value: number) {
  return `${Math.round(value)}px`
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
          className="layer-name-input__label"
          style={{ maxWidth: `${LAYER_NAME_DISPLAY_MAX_LENGTH}ch` }}
        >
          {input}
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
  const [reorderDragId, setReorderDragId] = useState<string | null>(null)
  const [reorderDropIndex, setReorderDropIndex] = useState<number | null>(null)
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
    (afterIndex: number, shape: ShapeKind = SHAPE_LAYER_DEFAULTS.shape) => {
      const label = SHAPE_KIND_LABELS[shape]
      const layer = createShapeLayer({
        name: clampLayerName(`${label} ${layers.length + 1}`),
        shape,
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

  const handleAddColorLayer = useCallback(() => {
    if (addLayerAfterIndex === null) return
    insertColorLayerAfter(addLayerAfterIndex)
  }, [addLayerAfterIndex, insertColorLayerAfter])

  const handleAddShapeLayer = useCallback((shape: ShapeKind) => {
    if (addLayerAfterIndex === null) return
    insertShapeLayerAfter(addLayerAfterIndex, shape)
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

  const sectionHeaderClass = 'layer-accordion__header'

  return (
    <Card
      data-tour={isStudio ? 'layers-panel' : undefined}
      className={cn(
        'studio-panel',
        isStudio ? 'studio-panel--studio' : 'studio-panel--card',
        className,
      )}
    >
      <CardHeader className="studio-panel__header">
        <CardTitle className="studio-panel__title">Layers</CardTitle>
        <div className="studio-panel__add-fab-wrap">
          <Button
            type="button"
            variant="outline"
            size="icon-xs"
            appButton="layers-add"
            className="studio-panel__add-fab"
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
        className="hidden"
        onChange={onImageSelect}
      />
      <input
        ref={videoInputRef}
        type="file"
        accept="video/*"
        className="hidden"
        onChange={onVideoSelect}
      />

      <div ref={scrollContainerRef} className="layers-panel__list studio-sidebar-scroll">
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
                selectedIdSet.has(layer.id) && 'layer-accordion--active',
                selectedId === layer.id && 'layer-accordion--primary',
                reorderDragId === layer.id && 'layer-accordion--dragging',
                reorderDropIndex === index &&
                reorderDragId !== layer.id &&
                'layer-accordion--drop-target',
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
                  selectedIdSet.has(layer.id) && 'layer-accordion__header--selected',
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
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    toggleAccordion(layer.id)
                  }
                }}
              >
                <span className="layer-accordion__meta">
                  <button
                    type="button"
                    draggable
                    className={cn(appBtn('layer-reorder-handle'), 'layer-drag-handle')}
                    title="Drag to reorder"
                    aria-label="Drag to reorder layer"
                    onClick={(e) => e.stopPropagation()}
                    onDragStart={(e) => handleReorderDragStart(e, layer.id)}
                    onDragEnd={clearReorderDrag}
                  >
                    <GripVertical className="icon-xs" aria-hidden />
                  </button>
                  <button
                    type="button"
                    className={cn(appBtn('layer-toggle-visibility'), 'layer-icon-btn')}
                    title={layer.visible ? 'Hide layer' : 'Show layer'}
                    onClick={(e) => toggleVisibility(layer, e)}
                  >
                    {layer.visible ? (
                      <span className="layer-icon-label">👁</span>
                    ) : (
                      <span className="layer-icon-label layer-icon-label--muted">👁‍🗨</span>
                    )}
                  </button>
                  <button
                    type="button"
                    className={cn(
                      appBtn('layer-toggle-lock'),
                      'layer-icon-btn',
                      layer.locked && 'layer-icon-btn--primary-active',
                    )}
                    title={layer.locked ? 'Unlock layer (allow canvas drag)' : 'Lock layer (block canvas drag)'}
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
                  {layer.type === 'image' && img?.imageUrl ? (
                    <span className="layer-accordion__thumb">
                      <img src={img.imageUrl} alt="" />
                    </span>
                  ) : layer.type === 'video' && video?.videoUrl ? (
                    <span className="layer-accordion__thumb">
                      <video
                        src={video.videoUrl}
                        muted
                        playsInline
                        preload="metadata"
                      />
                      <span className="layer-accordion__thumb-overlay">
                        <Film aria-hidden />
                      </span>
                    </span>
                  ) : layer.type === 'video' ? (
                    <span className="layer-accordion__thumb">
                      <Film className="opacity-70" aria-hidden />
                    </span>
                  ) : layer.type === 'text' ? (
                    <span className="layer-accordion__thumb">Aa</span>
                  ) : layer.type === 'timer' ? (
                    <span className="layer-accordion__thumb" style={{ fontFamily: 'ui-monospace, monospace' }}>
                      0:00
                    </span>
                  ) : layer.type === 'specific' ? (
                    <span className="layer-accordion__thumb">◎</span>
                  ) : layer.type === 'circularBars' ? (
                    <span className="layer-accordion__thumb">
                      <CircleDot aria-hidden />
                    </span>
                  ) : layer.type === 'waveform' ? (
                    <span className="layer-accordion__thumb">
                      <AudioWaveform aria-hidden />
                    </span>
                  ) : layer.type === 'stereoTrace' ? (
                    <span className="layer-accordion__thumb">
                      <Activity aria-hidden />
                    </span>
                  ) : layer.type === 'snow' ? (
                    <span className="layer-accordion__thumb">
                      <Snowflake aria-hidden />
                    </span>
                  ) : layer.type === 'color' ? (
                    <span
                      className="layer-accordion__thumb"
                      style={{
                        background:
                          color?.fillType === 'solid'
                            ? color.solidColor
                            : `linear-gradient(135deg, ${color?.gradientStartColor ?? '#6366f1'}, ${color?.gradientEndColor ?? '#ec4899'})`,
                      }}
                    />
                  ) : layer.type === 'shape' ? (
                    <span
                      className="layer-accordion__thumb"
                      style={{ background: shape?.fillColor ?? '#8dba13' }}
                    >
                      <Shapes className="opacity-90" aria-hidden />
                    </span>
                  ) : layer.type === 'text3d' || layer.type === 'object3d' ? (
                    <span className="layer-accordion__thumb">
                      <Box aria-hidden />
                    </span>
                  ) : layer.type === 'shader' ? (
                    <span className="layer-accordion__thumb">
                      <FlaskConical aria-hidden />
                    </span>
                  ) : (
                    <span className="layer-accordion__thumb layer-accordion__thumb--dashed">?</span>
                  )}
                  <span className="layer-accordion__name">
                    <LayerNameInput
                      layerId={layer.id}
                      value={layer.name}
                      onCommit={(name) => patchLayer(layer.id, { name })}
                    />
                    <span className="layer-accordion__type">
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
                <span className="layer-accordion__actions">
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
                  <span className="layer-accordion__toggle">{expanded ? '−' : '+'}</span>
                </span>
              </div>

              {expanded && layer.type === 'image' && img && (
                <div
                  className={cn(
                    'layer-accordion__body',
                    studioLayerOptionsSurfaceClassName,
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
                  <LayerMediaDropzone
                    label="Image"
                    emptyText="Upload an image to show it on the canvas"
                    hasMedia={!!img.imageUrl}
                    isDragging={isImageDragging}
                    studio={isStudio}
                    uploadLabel="Upload image"
                    replaceLabel="Replace image"
                    removeLabel="Remove"
                    uploadAppButton="layer-image-upload"
                    removeAppButton="layer-image-remove"
                    onUploadClick={() => triggerUpload(layer.id)}
                    onRemoveClick={() => patchLayer(layer.id, { imageUrl: null })}
                    preview={
                      img.imageUrl ? (
                        <img
                          src={img.imageUrl}
                          alt="Layer preview"
                          className="layer-dropzone__media"
                        />
                      ) : null
                    }
                  />

                  {img.imageUrl && (
                    <>
                      <LayerOptionsSeparator studio={isStudio} />

                      <div className={layerOptionsSectionClassName}>
                        <div className="layer-field studio-section-label">
                          <span className="layer-field__row">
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
                            <SelectTrigger className="layer-select">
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
                        <p className="layer-hint">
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
                        <div className="layer-mod__stack">
                          {(['flipH', 'flipV'] as const).map((flipKey) => (
                            <div key={flipKey} className="layer-field__row">
                              <Label className="layer-check-row layer-check-row--lg">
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

                        <div className="layer-field studio-section-label">
                          <span className="layer-field__row">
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
                          <div className="layer-inline-row">
                            <input
                              type="color"
                              className="layer-color-field__swatch"
                              value={toColorInputValue(img.tint, '#ffffff')}
                              onChange={(e) => patchLayer(layer.id, { tint: e.target.value })}
                            />
                            <Input
                              type="text"
                              className="layer-color-field__hex"
                              value={img.tint}
                              onChange={(e) => patchLayer(layer.id, { tint: e.target.value })}
                            />
                          </div>
                        </div>

                        <LayerOptionsSeparator studio={isStudio} />

                        <div className={layerOptionsDivideStackClassName(isStudio)}>
                          {(['filmGrain', 'glitch'] as const).map((effectKey) => (
                            <div key={effectKey} className={layerParamGroupClassName}>
                              <div className="layer-field studio-section-label">
                                <span className="layer-field__row">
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

              {expanded && layer.type === 'video' && video && (
                <div
                  className={cn(
                    'layer-accordion__body',
                    studioLayerOptionsSurfaceClassName,
                  )}
                  onDragOver={(e) => {
                    if (!e.dataTransfer.types.includes('Files')) return
                    e.preventDefault()
                    setIsVideoDragging(true)
                  }}
                  onDragLeave={(e) => {
                    if (!e.dataTransfer.types.includes('Files')) return
                    e.preventDefault()
                    setIsVideoDragging(false)
                  }}
                  onDrop={(e) => onDrop(e, layer.id)}
                >
                  <LayerMediaDropzone
                    label="Video"
                    emptyText="Upload a video to show it on the canvas"
                    hasMedia={!!video.videoUrl}
                    isDragging={isVideoDragging}
                    studio={isStudio}
                    uploadLabel="Upload video"
                    replaceLabel="Replace video"
                    removeLabel="Remove"
                    uploadAppButton="layer-video-upload"
                    removeAppButton="layer-video-remove"
                    onUploadClick={() => triggerVideoUpload(layer.id)}
                    onRemoveClick={() => patchLayer(layer.id, { videoUrl: null })}
                    preview={
                      video.videoUrl ? (
                        <video
                          src={video.videoUrl}
                          muted
                          playsInline
                          preload="metadata"
                          className="layer-dropzone__media"
                        />
                      ) : null
                    }
                  />

                  {video.videoUrl && (
                    <>
                      <LayerOptionsSeparator studio={isStudio} />

                      <div className={layerOptionsSectionClassName}>
                        <div className="layer-mod__stack">
                          {([
                            ['muted', 'Mute video audio'] as const,
                            ['loop', 'Loop'] as const,
                            ['syncToAudio', 'Sync to track time'] as const,
                          ]).map(([key, label]) => (
                            <div key={key} className="layer-field__row">
                              <Label className="layer-check-row layer-check-row--lg">
                                <Checkbox
                                  checked={video[key]}
                                  onCheckedChange={(checked) =>
                                    patchLayer(layer.id, { [key]: checked === true })
                                  }
                                />
                                {label}
                              </Label>
                              <button
                                type="button"
                                className={layerFieldResetBtnClass}
                                title="Reset to default"
                                disabled={video[key] === resetValue((entry) => asVideo(entry)[key], VIDEO_LAYER_DEFAULTS[key])}
                                onClick={(e) => {
                                  e.stopPropagation()
                                  patchLayer(layer.id, {
                                    [key]: resetValue(
                                      (entry) => asVideo(entry)[key],
                                      VIDEO_LAYER_DEFAULTS[key],
                                    ),
                                  })
                                }}
                              >
                                ↺
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>

                      <LayerOptionsSeparator studio={isStudio} />

                      <div className={layerOptionsSectionClassName}>
                        <div className="layer-field studio-section-label">
                          <span className="layer-field__row">
                            <span>Fit</span>
                            <button
                              type="button"
                              className={layerFieldResetBtnClass}
                              title="Reset to default"
                              disabled={videoLayerFit(video) === resetValue((entry) => videoLayerFit(asVideo(entry)), VIDEO_LAYER_DEFAULTS.fit)}
                              onClick={(e) => {
                                e.stopPropagation()
                                patchLayer(layer.id, { fit: resetValue((entry) => videoLayerFit(asVideo(entry)), VIDEO_LAYER_DEFAULTS.fit) })
                              }}
                            >
                              ↺
                            </button>
                          </span>
                          <Select
                            value={videoLayerFit(video)}
                            onValueChange={(fit) =>
                              patchLayer(layer.id, { fit: fit as ImageFitMode })
                            }
                          >
                            <SelectTrigger className="layer-select">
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
                        <p className="layer-hint">
                          {videoLayerFit(video) === 'cover'
                            ? 'Fills the preview edge to edge (may crop edges)'
                            : 'Shows the full video with correct aspect ratio'}
                        </p>
                      </div>

                      <LayerOptionsSeparator studio={isStudio} />

                      <div className={layerOptionsDivideStackClassName(isStudio)}>
                        <LayerParamWithAnimation
                          label={videoLayerFit(video) === 'cover' ? 'Zoom' : 'Scale'}
                          layer={layer}
                          layerType="video"
                          paramKey="scale"
                          frequencyBands={frequencyBands}
                          value={video.scale}
                          defaultValue={resetValue((entry) => asVideo(entry).scale, VIDEO_LAYER_DEFAULTS.scale)}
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
                            layerType="video"
                            paramKey={paramKey}
                            frequencyBands={frequencyBands}
                            value={video[paramKey]}
                            defaultValue={resetValue((entry) => asVideo(entry)[paramKey], VIDEO_LAYER_DEFAULTS[paramKey])}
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
                          layerType="video"
                          paramKey="rotation"
                          frequencyBands={frequencyBands}
                          value={video.rotation}
                          defaultValue={resetValue((entry) => asVideo(entry).rotation, VIDEO_LAYER_DEFAULTS.rotation)}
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
                        <div className="layer-mod__stack">
                          {(['flipH', 'flipV'] as const).map((flipKey) => (
                            <div key={flipKey} className="layer-field__row">
                              <Label className="layer-check-row layer-check-row--lg">
                                <Checkbox
                                  checked={video[flipKey]}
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
                                disabled={video[flipKey] === resetValue((entry) => asVideo(entry)[flipKey], VIDEO_LAYER_DEFAULTS[flipKey])}
                                onClick={(e) => {
                                  e.stopPropagation()
                                  patchLayer(layer.id, {
                                    [flipKey]: resetValue(
                                      (entry) => asVideo(entry)[flipKey],
                                      VIDEO_LAYER_DEFAULTS[flipKey],
                                    ),
                                  })
                                }}
                              >
                                ↺
                              </button>
                            </div>
                          ))}
                        </div>

                        <div className="layer-field studio-section-label">
                          <span className="layer-field__row">
                            <span>Tint</span>
                            <button
                              type="button"
                              className={layerFieldResetBtnClass}
                              title="Reset to default"
                              disabled={video.tint === resetValue((entry) => asVideo(entry).tint, VIDEO_LAYER_DEFAULTS.tint)}
                              onClick={(e) => {
                                e.stopPropagation()
                                patchLayer(layer.id, {
                                  tint: resetValue((entry) => asVideo(entry).tint, VIDEO_LAYER_DEFAULTS.tint),
                                })
                              }}
                            >
                              ↺
                            </button>
                          </span>
                          <div className="layer-inline-row">
                            <input
                              type="color"
                              className="layer-color-field__swatch"
                              value={toColorInputValue(video.tint, '#ffffff')}
                              onChange={(e) => patchLayer(layer.id, { tint: e.target.value })}
                            />
                            <Input
                              type="text"
                              className="layer-color-field__hex"
                              value={video.tint}
                              onChange={(e) => patchLayer(layer.id, { tint: e.target.value })}
                            />
                          </div>
                        </div>
                      </div>
                    </>
                  )}

                  <LayerOptionsSeparator studio={isStudio} />

                  <div className={layerOptionsSectionClassName}>
                    <LayerParamWithAnimation
                      label="Opacity"
                      layer={layer}
                      layerType="video"
                      paramKey="opacity"
                      frequencyBands={frequencyBands}
                      value={layer.opacity}
                      defaultValue={resetValue((entry) => asVideo(entry).opacity, VIDEO_LAYER_DEFAULTS.opacity)}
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
                    'layer-accordion__body',
                    studioLayerOptionsSurfaceClassName,
                  )}
                >
                  <div className={layerOptionsSectionClassName}>
                    <div className="layer-field studio-section-label">
                      <span className="layer-field__row">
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
                        className="layer-textarea"
                        value={text.text}
                        onChange={(e) => patchLayer(layer.id, { text: e.target.value })}
                      />
                    </div>
                  </div>

                  <LayerOptionsSeparator studio={isStudio} />

                  <div className={layerOptionsSectionClassName}>
                    <div className="layer-field studio-section-label">
                      <span className="layer-field__row">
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
                      <div className="layer-inline-row">
                        <input
                          type="color"
                          className="layer-color-field__swatch"
                          value={toColorInputValue(text.color, '#ffffff')}
                          onChange={(e) => patchLayer(layer.id, { color: e.target.value })}
                        />
                        <Input
                          type="text"
                          className="layer-color-field__hex"
                          value={text.color}
                          onChange={(e) => patchLayer(layer.id, { color: e.target.value })}
                        />
                      </div>
                    </div>
                  </div>

                  <LayerOptionsSeparator studio={isStudio} />

                  <div className={layerOptionsSectionClassName}>
                    <div className="layer-field studio-section-label">
                      <span className="layer-field__row">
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
                        <SelectTrigger className="layer-select">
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

                  <div className={cn(layerOptionsSectionClassName)}>
                    <TextStyleFontFamilyField
                      label="Font family"
                      value={text.fontFamily}
                      defaultValue={resetValue((entry) => asText(entry).fontFamily, TEXT_LAYER_DEFAULTS.fontFamily)}
                      resetBtnClass={layerFieldResetBtnClass}
                      onChange={(fontFamily) => patchLayer(layer.id, { fontFamily })}
                    />

                    <div className="layer-field studio-section-label">
                      <span className="layer-field__row">
                        <span>Weight</span>
                        <button
                          type="button"
                          className={layerFieldResetBtnClass}
                          title="Reset to default"
                          disabled={text.fontWeight === resetValue((entry) => asText(entry).fontWeight, TEXT_LAYER_DEFAULTS.fontWeight)}
                          onClick={(e) => {
                            e.stopPropagation()
                            patchLayer(layer.id, {
                              fontWeight: resetValue((entry) => asText(entry).fontWeight, TEXT_LAYER_DEFAULTS.fontWeight),
                            })
                          }}
                        >
                          ↺
                        </button>
                      </span>
                      <Select
                        value={text.fontWeight}
                        onValueChange={(fontWeight) => patchLayer(layer.id, { fontWeight })}
                      >
                        <SelectTrigger className="layer-select">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {TEXT_LAYER_FONT_WEIGHT_OPTIONS.map((option) => (
                            <SelectItem key={option.value} value={option.value}>
                              {option.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <Label className="layer-check-row layer-check-row--lg">
                      <Checkbox
                        checked={text.fontStyle === 'italic'}
                        onCheckedChange={(checked) =>
                          patchLayer(layer.id, { fontStyle: (checked === true ? 'italic' : 'normal') as TextFontStyle })
                        }
                      />
                      Italic
                    </Label>
                  </div>

                  <LayerOptionsSeparator studio={isStudio} />

                  <div className={cn(layerOptionsSectionClassName)}>
                    <TextStyleRangeField
                      label="Letter spacing"
                      value={text.letterSpacing}
                      defaultValue={resetValue((entry) => asText(entry).letterSpacing, TEXT_LAYER_DEFAULTS.letterSpacing)}
                      min={-10}
                      max={40}
                      step={1}
                      format={formatSignedValue}
                      resetBtnClass={layerFieldResetBtnClass}
                      onChange={(letterSpacing) => patchLayer(layer.id, { letterSpacing })}
                    />
                    <TextStyleRangeField
                      label="Line height"
                      value={text.lineHeight}
                      defaultValue={resetValue((entry) => asText(entry).lineHeight, TEXT_LAYER_DEFAULTS.lineHeight)}
                      min={0.8}
                      max={2.5}
                      step={0.05}
                      format={formatMultiplierValue}
                      resetBtnClass={layerFieldResetBtnClass}
                      onChange={(lineHeight) => patchLayer(layer.id, { lineHeight })}
                    />
                    <div className="layer-field studio-section-label">
                      <span className="layer-field__row">
                        <span>Transform</span>
                        <button
                          type="button"
                          className={layerFieldResetBtnClass}
                          title="Reset to default"
                          disabled={text.textTransform === resetValue((entry) => asText(entry).textTransform, TEXT_LAYER_DEFAULTS.textTransform)}
                          onClick={(e) => {
                            e.stopPropagation()
                            patchLayer(layer.id, {
                              textTransform: resetValue((entry) => asText(entry).textTransform, TEXT_LAYER_DEFAULTS.textTransform),
                            })
                          }}
                        >
                          ↺
                        </button>
                      </span>
                      <Select
                        value={text.textTransform}
                        onValueChange={(textTransform) =>
                          patchLayer(layer.id, { textTransform: textTransform as TextTransform })
                        }
                      >
                        <SelectTrigger className="layer-select">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {Object.entries(TEXT_TRANSFORM_LABELS).map(([value, label]) => (
                            <SelectItem key={value} value={value}>
                              {label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <LayerOptionsSeparator studio={isStudio} />

                  <div className={cn(layerOptionsSectionClassName)}>
                    <p className="studio-section-label">Outline</p>
                    <TextStyleRangeField
                      label="Outline width"
                      value={text.strokeWidth}
                      defaultValue={resetValue((entry) => asText(entry).strokeWidth, TEXT_LAYER_DEFAULTS.strokeWidth)}
                      min={0}
                      max={16}
                      step={1}
                      format={formatPxValue}
                      resetBtnClass={layerFieldResetBtnClass}
                      onChange={(strokeWidth) => patchLayer(layer.id, { strokeWidth })}
                    />
                    {text.strokeWidth > 0 && (
                      <TextStyleColorField
                        label="Outline color"
                        value={text.strokeColor}
                        defaultValue={resetValue((entry) => asText(entry).strokeColor, TEXT_LAYER_DEFAULTS.strokeColor)}
                        resetBtnClass={layerFieldResetBtnClass}
                        onChange={(strokeColor) => patchLayer(layer.id, { strokeColor })}
                      />
                    )}
                  </div>

                  <LayerOptionsSeparator studio={isStudio} />

                  <div className={cn(layerOptionsSectionClassName)}>
                    <div className="layer-field__row">
                      <Label className="layer-check-row layer-check-row--lg">
                        <Checkbox
                          checked={text.shadowEnabled}
                          onCheckedChange={(checked) => patchLayer(layer.id, { shadowEnabled: checked === true })}
                        />
                        Drop shadow
                      </Label>
                      <button
                        type="button"
                        className={layerFieldResetBtnClass}
                        title="Reset to default"
                        disabled={text.shadowEnabled === resetValue((entry) => asText(entry).shadowEnabled, TEXT_LAYER_DEFAULTS.shadowEnabled)}
                        onClick={(e) => {
                          e.stopPropagation()
                          patchLayer(layer.id, {
                            shadowEnabled: resetValue((entry) => asText(entry).shadowEnabled, TEXT_LAYER_DEFAULTS.shadowEnabled),
                          })
                        }}
                      >
                        ↺
                      </button>
                    </div>
                    {text.shadowEnabled && (
                      <>
                        <TextStyleRangeField
                          label="Shadow blur"
                          value={text.shadowBlur}
                          defaultValue={resetValue((entry) => asText(entry).shadowBlur, TEXT_LAYER_DEFAULTS.shadowBlur)}
                          min={0}
                          max={48}
                          step={1}
                          format={formatPxValue}
                          resetBtnClass={layerFieldResetBtnClass}
                          onChange={(shadowBlur) => patchLayer(layer.id, { shadowBlur })}
                        />
                        <TextStyleColorField
                          label="Shadow color"
                          value={text.shadowColor}
                          defaultValue={resetValue((entry) => asText(entry).shadowColor, TEXT_LAYER_DEFAULTS.shadowColor)}
                          resetBtnClass={layerFieldResetBtnClass}
                          onChange={(shadowColor) => patchLayer(layer.id, { shadowColor })}
                        />
                        <TextStyleRangeField
                          label="Shadow offset X"
                          value={text.shadowOffsetX}
                          defaultValue={resetValue((entry) => asText(entry).shadowOffsetX, TEXT_LAYER_DEFAULTS.shadowOffsetX)}
                          min={-48}
                          max={48}
                          step={1}
                          format={formatPxValue}
                          resetBtnClass={layerFieldResetBtnClass}
                          onChange={(shadowOffsetX) => patchLayer(layer.id, { shadowOffsetX })}
                        />
                        <TextStyleRangeField
                          label="Shadow offset Y"
                          value={text.shadowOffsetY}
                          defaultValue={resetValue((entry) => asText(entry).shadowOffsetY, TEXT_LAYER_DEFAULTS.shadowOffsetY)}
                          min={-48}
                          max={48}
                          step={1}
                          format={formatPxValue}
                          resetBtnClass={layerFieldResetBtnClass}
                          onChange={(shadowOffsetY) => patchLayer(layer.id, { shadowOffsetY })}
                        />
                      </>
                    )}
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
                    'layer-accordion__body',
                    studioLayerOptionsSurfaceClassName,
                  )}
                >
                  <div className={layerOptionsSectionClassName}>
                    <div className="layer-field studio-section-label">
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
                    <div className="layer-field studio-section-label">
                      <span>Color</span>
                      <div className="layer-inline-row">
                        <input
                          type="color"
                          className="layer-color-field__swatch"
                          value={toColorInputValue(timer.color, '#ffffff')}
                          onChange={(e) => patchLayer(layer.id, { color: e.target.value })}
                        />
                        <Input
                          type="text"
                          className="layer-color-field__hex"
                          value={timer.color}
                          onChange={(e) => patchLayer(layer.id, { color: e.target.value })}
                        />
                      </div>
                    </div>
                  </div>

                  <LayerOptionsSeparator studio={isStudio} />

                  <div className={layerOptionsSectionClassName}>
                    <div className="layer-field studio-section-label">
                      <span>Align</span>
                      <Select
                        value={timer.textAlign}
                        onValueChange={(align) =>
                          patchLayer(layer.id, { textAlign: align as TextAlign })
                        }
                      >
                        <SelectTrigger className="layer-select">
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

                  <div className={cn(layerOptionsSectionClassName)}>
                    <TextStyleFontFamilyField
                      label="Font family"
                      value={timer.fontFamily}
                      defaultValue={resetValue((entry) => asTimer(entry).fontFamily, TIMER_LAYER_DEFAULTS.fontFamily)}
                      resetBtnClass={layerFieldResetBtnClass}
                      onChange={(fontFamily) => patchLayer(layer.id, { fontFamily })}
                    />

                    <div className="layer-field studio-section-label">
                      <span className="layer-field__row">
                        <span>Weight</span>
                        <button
                          type="button"
                          className={layerFieldResetBtnClass}
                          title="Reset to default"
                          disabled={timer.fontWeight === resetValue((entry) => asTimer(entry).fontWeight, TIMER_LAYER_DEFAULTS.fontWeight)}
                          onClick={(e) => {
                            e.stopPropagation()
                            patchLayer(layer.id, {
                              fontWeight: resetValue((entry) => asTimer(entry).fontWeight, TIMER_LAYER_DEFAULTS.fontWeight),
                            })
                          }}
                        >
                          ↺
                        </button>
                      </span>
                      <Select
                        value={timer.fontWeight}
                        onValueChange={(fontWeight) => patchLayer(layer.id, { fontWeight })}
                      >
                        <SelectTrigger className="layer-select">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {TEXT_LAYER_FONT_WEIGHT_OPTIONS.map((option) => (
                            <SelectItem key={option.value} value={option.value}>
                              {option.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <Label className="layer-check-row layer-check-row--lg">
                      <Checkbox
                        checked={timer.fontStyle === 'italic'}
                        onCheckedChange={(checked) =>
                          patchLayer(layer.id, { fontStyle: (checked === true ? 'italic' : 'normal') as TextFontStyle })
                        }
                      />
                      Italic
                    </Label>
                  </div>

                  <LayerOptionsSeparator studio={isStudio} />

                  <div className={cn(layerOptionsSectionClassName)}>
                    <TextStyleRangeField
                      label="Letter spacing"
                      value={timer.letterSpacing}
                      defaultValue={resetValue((entry) => asTimer(entry).letterSpacing, TIMER_LAYER_DEFAULTS.letterSpacing)}
                      min={-10}
                      max={40}
                      step={1}
                      format={formatSignedValue}
                      resetBtnClass={layerFieldResetBtnClass}
                      onChange={(letterSpacing) => patchLayer(layer.id, { letterSpacing })}
                    />
                    <TextStyleRangeField
                      label="Line height"
                      value={timer.lineHeight}
                      defaultValue={resetValue((entry) => asTimer(entry).lineHeight, TIMER_LAYER_DEFAULTS.lineHeight)}
                      min={0.8}
                      max={2.5}
                      step={0.05}
                      format={formatMultiplierValue}
                      resetBtnClass={layerFieldResetBtnClass}
                      onChange={(lineHeight) => patchLayer(layer.id, { lineHeight })}
                    />
                    <div className="layer-field studio-section-label">
                      <span className="layer-field__row">
                        <span>Transform</span>
                        <button
                          type="button"
                          className={layerFieldResetBtnClass}
                          title="Reset to default"
                          disabled={timer.textTransform === resetValue((entry) => asTimer(entry).textTransform, TIMER_LAYER_DEFAULTS.textTransform)}
                          onClick={(e) => {
                            e.stopPropagation()
                            patchLayer(layer.id, {
                              textTransform: resetValue((entry) => asTimer(entry).textTransform, TIMER_LAYER_DEFAULTS.textTransform),
                            })
                          }}
                        >
                          ↺
                        </button>
                      </span>
                      <Select
                        value={timer.textTransform}
                        onValueChange={(textTransform) =>
                          patchLayer(layer.id, { textTransform: textTransform as TextTransform })
                        }
                      >
                        <SelectTrigger className="layer-select">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {Object.entries(TEXT_TRANSFORM_LABELS).map(([value, label]) => (
                            <SelectItem key={value} value={value}>
                              {label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <LayerOptionsSeparator studio={isStudio} />

                  <div className={cn(layerOptionsSectionClassName)}>
                    <p className="studio-section-label">Outline</p>
                    <TextStyleRangeField
                      label="Outline width"
                      value={timer.strokeWidth}
                      defaultValue={resetValue((entry) => asTimer(entry).strokeWidth, TIMER_LAYER_DEFAULTS.strokeWidth)}
                      min={0}
                      max={16}
                      step={1}
                      format={formatPxValue}
                      resetBtnClass={layerFieldResetBtnClass}
                      onChange={(strokeWidth) => patchLayer(layer.id, { strokeWidth })}
                    />
                    {timer.strokeWidth > 0 && (
                      <TextStyleColorField
                        label="Outline color"
                        value={timer.strokeColor}
                        defaultValue={resetValue((entry) => asTimer(entry).strokeColor, TIMER_LAYER_DEFAULTS.strokeColor)}
                        resetBtnClass={layerFieldResetBtnClass}
                        onChange={(strokeColor) => patchLayer(layer.id, { strokeColor })}
                      />
                    )}
                  </div>

                  <LayerOptionsSeparator studio={isStudio} />

                  <div className={cn(layerOptionsSectionClassName)}>
                    <div className="layer-field__row">
                      <Label className="layer-check-row layer-check-row--lg">
                        <Checkbox
                          checked={timer.shadowEnabled}
                          onCheckedChange={(checked) => patchLayer(layer.id, { shadowEnabled: checked === true })}
                        />
                        Drop shadow
                      </Label>
                      <button
                        type="button"
                        className={layerFieldResetBtnClass}
                        title="Reset to default"
                        disabled={timer.shadowEnabled === resetValue((entry) => asTimer(entry).shadowEnabled, TIMER_LAYER_DEFAULTS.shadowEnabled)}
                        onClick={(e) => {
                          e.stopPropagation()
                          patchLayer(layer.id, {
                            shadowEnabled: resetValue((entry) => asTimer(entry).shadowEnabled, TIMER_LAYER_DEFAULTS.shadowEnabled),
                          })
                        }}
                      >
                        ↺
                      </button>
                    </div>
                    {timer.shadowEnabled && (
                      <>
                        <TextStyleRangeField
                          label="Shadow blur"
                          value={timer.shadowBlur}
                          defaultValue={resetValue((entry) => asTimer(entry).shadowBlur, TIMER_LAYER_DEFAULTS.shadowBlur)}
                          min={0}
                          max={48}
                          step={1}
                          format={formatPxValue}
                          resetBtnClass={layerFieldResetBtnClass}
                          onChange={(shadowBlur) => patchLayer(layer.id, { shadowBlur })}
                        />
                        <TextStyleColorField
                          label="Shadow color"
                          value={timer.shadowColor}
                          defaultValue={resetValue((entry) => asTimer(entry).shadowColor, TIMER_LAYER_DEFAULTS.shadowColor)}
                          resetBtnClass={layerFieldResetBtnClass}
                          onChange={(shadowColor) => patchLayer(layer.id, { shadowColor })}
                        />
                        <TextStyleRangeField
                          label="Shadow offset X"
                          value={timer.shadowOffsetX}
                          defaultValue={resetValue((entry) => asTimer(entry).shadowOffsetX, TIMER_LAYER_DEFAULTS.shadowOffsetX)}
                          min={-48}
                          max={48}
                          step={1}
                          format={formatPxValue}
                          resetBtnClass={layerFieldResetBtnClass}
                          onChange={(shadowOffsetX) => patchLayer(layer.id, { shadowOffsetX })}
                        />
                        <TextStyleRangeField
                          label="Shadow offset Y"
                          value={timer.shadowOffsetY}
                          defaultValue={resetValue((entry) => asTimer(entry).shadowOffsetY, TIMER_LAYER_DEFAULTS.shadowOffsetY)}
                          min={-48}
                          max={48}
                          step={1}
                          format={formatPxValue}
                          resetBtnClass={layerFieldResetBtnClass}
                          onChange={(shadowOffsetY) => patchLayer(layer.id, { shadowOffsetY })}
                        />
                      </>
                    )}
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
                    'layer-accordion__body',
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
                    'layer-accordion__body',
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
                    'layer-accordion__body',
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
                    'layer-accordion__body',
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
                    'layer-accordion__body',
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

              {expanded && layer.type === 'color' && color && (
                <div
                  className={cn(
                    'layer-accordion__body',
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
                    'layer-accordion__body',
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
                    'layer-accordion__body',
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
                    'layer-accordion__body',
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

              <div className="studio-panel__add-fab-wrap">
                <Button
                  type="button"
                  variant="outline"
                  size="icon-xs"
                  appButton="layer-insert-below"
                  className="studio-panel__add-fab"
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
