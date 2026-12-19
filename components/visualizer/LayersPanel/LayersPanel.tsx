'use client'

import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { VisualizerSettingsPatch } from '@/lib/hooks/useVisualizerSettings'
import type { VisualizerSettings } from '@/types/visualizer'
import { ProjectBpmContext } from '@/layers/shared/fields/projectBpmContext'
import {
  createShaderLayer,
  IMAGE_LAYER_DEFAULTS,
  VIDEO_LAYER_DEFAULTS,
  type ImageLayer,
  type VideoLayer,
  type VisualizerLayer,
  clampLayerName,
} from '@/types/layers'
import type { ShaderPreset } from '@/types/shaderPreset'
import { defaultShaderUniformValues } from '@/types/shaderPreset'
import { useShaderPresets } from '@/lib/hooks/useShaderPresets'
import { useObject3DTemplates } from '@/lib/hooks/useObject3DTemplates'
import type { Object3DTemplate } from '@/types/object3dTemplate'
import { createObject3DLayerFromTemplate } from '@/utils/object3dResolve'
import type { LayerParamModulations } from '@/types/layerParamModulation'
import { duplicateLayer, insertLayerAfter, moveLayerToIndex, removeLayer, updateLayer } from '@/layers/shared/layers'
import { resolveSelectedLayerIds, selectOnlyLayer, toggleLayerInSelection } from '@/layers/shared/layerSelection'
import { registerImageBlobSource } from '@/layers/shared/layerImageBlobStore'
import {
  buildLayerBaselineMap,
  isLayerAtResetBaseline,
} from '@/layers/shared/layerResetBaseline'
import { AddLayerDialog } from '@/components/visualizer/AddLayerDialog/AddLayerDialog'
import { renderLayerSettings, type LayerSettingsServices } from '@/layers/settingsRegistry'
import { getLayerDefinition } from '@/layers/registry'
import type { LayerType } from '@/layers/shared/base'
import { buildLayerFactoryReset } from '@/layers/shared/layerFactoryReset'
import { EMPTY_LAYER_AUDIO_ANIMATION } from '@/layers/shared/base'
import { LayerNameInput } from './LayerNameInput'
import { layerHasContent, LayerThumbContent, layerThumbStyle, layerTypeLine, THUMB_LAYER_TYPES } from './layerRowDisplay'
import { useLayerReorderDrag } from './useLayerReorderDrag'
import { ShaderPresetPickerDialog } from '@/components/visualizer/ShaderPresetPickerDialog'
import { Object3DPresetPickerDialog } from '@/components/visualizer/Object3DPresetPickerDialog'
import { studioLayerOptionsSurfaceClassName } from '@/layers/shared/fields/layerOptionsLayout'
import { Button } from '@/components/ui/button'
import { Card, CardHeader, CardTitle } from '@/components/ui/card'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  MoreVertical,
  Trash2,
  Lock,
  LockOpen,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { appBtn } from '@/utils/appButton'

const layerFieldResetBtnClass = cn(appBtn('layer-field-reset'), 'layer-field-reset')

const BEFORE_FIRST_LAYER_INDEX = -1

/** Header controls that keep their own pointer behaviour instead of starting a reorder drag. */
const REORDER_IGNORE_SELECTOR = 'button, input, textarea, select, a, [role="menuitem"]'

export interface LayersPanelProps {
  settings: VisualizerSettings
  onUpdateSettings: (partial: VisualizerSettingsPatch) => void
  onLayerImage: (payload: { layerId: string; url: string }) => void
  className?: string
  variant?: 'default' | 'studio'
  /** Loaded project snapshot — reset icons compare against this instead of factory defaults. */
  baselineLayers?: VisualizerLayer[]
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
  const [uploadTargetLayerId, setUploadTargetLayerId] = useState<string | null>(null)
  const [videoUploadTargetLayerId, setVideoUploadTargetLayerId] = useState<string | null>(null)
  const [expandedLayers, setExpandedLayers] = useState<Record<string, boolean>>({})
  const [addLayerAfterIndex, setAddLayerAfterIndex] = useState<number | null>(null)
  const [shaderPickerAfterIndex, setShaderPickerAfterIndex] = useState<number | null>(null)
  const [object3dPickerAfterIndex, setObject3dPickerAfterIndex] = useState<number | null>(null)
  const { presets: shaderPresets } = useShaderPresets()
  const { templates: object3dTemplates } = useObject3DTemplates()
  const prevSelectedLayerIdRef = useRef<string | null>(settings.selectedLayerId)
  /** Layer to scroll to the top of the list once its expanded row has rendered. */
  const pendingRevealIdRef = useRef<string | null>(null)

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

  const {
    reorderDrag,
    reorderDragRef,
    reorderPressRef,
    reorderSuppressClickRef,
    cancelReorderDrag,
    handleReorderPointerDown,
    handleReorderPointerMove,
    handleReorderPointerUp,
    reorderOffsetFor,
    reorderPlaceholder,
  } = useLayerReorderDrag({ layers, setLayers, scrollContainerRef })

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

  const clearAllLayerSettings = useCallback(
    (layer: VisualizerLayer, e: React.MouseEvent) => {
      e.stopPropagation()
      const reset = buildLayerFactoryReset(layer, { shaderPresets, object3dTemplates })
      if (reset) patchLayer(layer.id, reset)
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

  /** Add the layer type picked in the Add Layer dialog below `addLayerAfterIndex`. */
  const handleSelectLayerType = useCallback(
    (type: LayerType) => {
      if (addLayerAfterIndex === null) return
      closeAddLayerDialog()
      // 3D objects and shaders are added through their own pickers.
      if (type === 'text3d') return setObject3dPickerAfterIndex(addLayerAfterIndex)
      if (type === 'shader') return setShaderPickerAfterIndex(addLayerAfterIndex)
      const definition = getLayerDefinition(type)
      if (!definition) return
      const prefix = definition.catalog?.namePrefix ?? definition.label
      const layer = definition.create({
        name: clampLayerName(`${prefix} ${layers.length + 1}`),
      }) as VisualizerLayer
      setLayers(insertLayerAfter(layers, addLayerAfterIndex, layer), layer.id)
      setExpanded(layer.id, true)
    },
    [addLayerAfterIndex, closeAddLayerDialog, layers, setExpanded, setLayers],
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
      // Reveal a newly selected layer (e.g. clicked on the canvas): open it and scroll it to
      // the top once the opened row has rendered (see the layout effect below). Not for
      // shift-click multi-select, where opening every added row would be noise.
      if (selectedIds.length <= 1) {
        pendingRevealIdRef.current = id
        setExpanded(id, true)
      } else {
        scrollContainerRef.current
          ?.querySelector<HTMLElement>(`[data-layer-id="${CSS.escape(id)}"]`)
          ?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
      }
    }
    prevSelectedLayerIdRef.current = id
    // Only react to the primary selection changing, not to every multi-select array identity.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings.selectedLayerId])

  // Runs after React commits the expanded row, so the list is tall enough for the row to
  // reach the top. Scrolling earlier hit the old (shorter) scroll limit and stopped short.
  useLayoutEffect(() => {
    const id = pendingRevealIdRef.current
    if (!id || !expandedLayers[id]) return
    pendingRevealIdRef.current = null
    scrollContainerRef.current
      ?.querySelector<HTMLElement>(`[data-layer-id="${CSS.escape(id)}"]`)
      ?.scrollIntoView({ block: 'start' })
  }, [expandedLayers])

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

  const layerSettingsServices: LayerSettingsServices = {
    settings,
    onUpdateSettings,
    frequencyBands,
    layerFieldResetBtnClass,
    studio: isStudio,
    patchLayer,
    patchLayerModulations,
    media: {
      isImageDragging,
      setImageDragging: setIsImageDragging,
      isVideoDragging,
      setVideoDragging: setIsVideoDragging,
      drop: onDrop,
      uploadImage: triggerUpload,
      uploadVideo: triggerVideoUpload,
      applyImageUrl: applyImageUrlToLayer,
    },
    catalogs: { shaderPresets, object3dTemplates },
  }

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
        onSelect={handleSelectLayerType}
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
          'layers-panel-list ui-scrollbar',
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
          const expanded = isExpanded(layer.id)
          const layerBaseline = baselineById?.[layer.id]
          const settingsUi = expanded
            ? renderLayerSettings(layer, layerBaseline, layerSettingsServices)
            : null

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
                  // The click the browser fires after a reorder drag is not an open/select.
                  if (reorderSuppressClickRef.current) {
                    reorderSuppressClickRef.current = false
                    return
                  }
                  if (e.shiftKey) {
                    e.preventDefault()
                    patch((prev) => toggleLayerInSelection(prev, layer.id))
                    return
                  }
                  toggleAccordion(layer.id)
                }}
                // The whole header is the reorder handle; presses on its controls stay theirs.
                onPointerDown={(e) => {
                  if ((e.target as HTMLElement).closest(REORDER_IGNORE_SELECTOR)) return
                  handleReorderPointerDown(e, layer.id, index)
                }}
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
                      className={cn(
                        appBtn('layer-toggle-visibility'),
                        'layer-icon-btn',
                        !layer.visible && 'layer-icon-btn-primary-active',
                      )}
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
                      !THUMB_LAYER_TYPES.has(layer.type) && 'layer-accordion-thumb-dashed',
                    )}
                    style={layerThumbStyle(layer)}
                  >
                    <LayerThumbContent layer={layer} />
                  </span>
                  <span className="layer-accordion-name">
                    <LayerNameInput
                      layerId={layer.id}
                      value={layer.name}
                      onCommit={(name) => patchLayer(layer.id, { name })}
                    />
                    <span className="layer-accordion-type">
                      {layerTypeLine(layer)}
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
                        title="Delete layer"
                        aria-label="Delete layer"
                        onClick={(e) => {
                          e.stopPropagation()
                          deleteLayer(layer.id)
                        }}
                      >
                        <Trash2 aria-hidden />
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </span>
              </div>

              {settingsUi?.node && (settingsUi.ownsBody ? settingsUi.node : (
                <div className={cn('layer-accordion-body', studioLayerOptionsSurfaceClassName)}>
                  {settingsUi.node}
                </div>
              ))}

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
