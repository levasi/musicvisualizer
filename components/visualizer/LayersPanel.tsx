'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { toColorInputValue } from '@/utils/colorInput'
import type { VisualizerSettings } from '@/types/visualizer'
import {
  createImageLayer,
  createTextLayer,
  IMAGE_FIT_LABELS,
  IMAGE_LAYER_DEFAULTS,
  imageLayerFit,
  LAYER_TYPE_LABELS,
  TEXT_LAYER_DEFAULTS,
  type ImageFitMode,
  type ImageLayer,
  type LayerAudioAnimation,
  type TextAlign,
  type TextLayer,
  type VisualizerLayer,
} from '@/types/layers'
import type { LayerParamModulations } from '@/types/layerParamModulation'
import { insertLayerAfter, moveLayer, removeLayer, updateLayer } from '@/utils/layers'
import { registerImageBlobSource } from '@/utils/layerImageBlobStore'
import {
  layerParamModulationsAtDefaults,
  resetLayerParamModulations,
} from '@/utils/layerParamModulation'
import { RangeWithTooltip } from '@/components/visualizer/RangeWithTooltip'
import { LayerParamModulationButton } from '@/components/visualizer/LayerParamModulationButton'

const EMPTY_LAYER_AUDIO_ANIMATION: LayerAudioAnimation = {
  scale: [],
  position: [],
  rotation: [],
  opacity: [],
}

export interface LayersPanelProps {
  settings: VisualizerSettings
  onUpdateSettings: (partial: Partial<VisualizerSettings>) => void
  onLayerImage: (payload: { layerId: string; url: string }) => void
  className?: string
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

function formatFontSizeValue(value: number) {
  return String(Math.round(value))
}

function asImage(layer: VisualizerLayer): ImageLayer {
  return layer as ImageLayer
}

function asText(layer: VisualizerLayer): TextLayer {
  return layer as TextLayer
}

function layerLabel(layer: VisualizerLayer) {
  return LAYER_TYPE_LABELS[layer.type] ?? layer.type
}

function layerHasContent(layer: VisualizerLayer) {
  if (layer.type === 'image') return !!asImage(layer).imageUrl
  if (layer.type === 'text') return !!asText(layer).text.trim()
  return false
}

function isLayerAtDefaults(layer: VisualizerLayer) {
  if (layer.type === 'image') {
    const img = asImage(layer)
    return (
      layer.visible === IMAGE_LAYER_DEFAULTS.visible
      && layer.opacity === IMAGE_LAYER_DEFAULTS.opacity
      && imageLayerFit(img) === IMAGE_LAYER_DEFAULTS.fit
      && img.scale === IMAGE_LAYER_DEFAULTS.scale
      && img.offsetX === IMAGE_LAYER_DEFAULTS.offsetX
      && img.offsetY === IMAGE_LAYER_DEFAULTS.offsetY
      && img.rotation === IMAGE_LAYER_DEFAULTS.rotation
      && img.flipH === IMAGE_LAYER_DEFAULTS.flipH
      && img.flipV === IMAGE_LAYER_DEFAULTS.flipV
      && img.tint === IMAGE_LAYER_DEFAULTS.tint
      && layerParamModulationsAtDefaults(layer)
    )
  }
  if (layer.type === 'text') {
    const text = asText(layer)
    return (
      layer.visible === TEXT_LAYER_DEFAULTS.visible
      && layer.opacity === TEXT_LAYER_DEFAULTS.opacity
      && text.text === TEXT_LAYER_DEFAULTS.text
      && text.color === TEXT_LAYER_DEFAULTS.color
      && text.fontSize === TEXT_LAYER_DEFAULTS.fontSize
      && text.fontFamily === TEXT_LAYER_DEFAULTS.fontFamily
      && text.fontWeight === TEXT_LAYER_DEFAULTS.fontWeight
      && text.textAlign === TEXT_LAYER_DEFAULTS.textAlign
      && text.scale === TEXT_LAYER_DEFAULTS.scale
      && text.offsetX === TEXT_LAYER_DEFAULTS.offsetX
      && text.offsetY === TEXT_LAYER_DEFAULTS.offsetY
      && text.rotation === TEXT_LAYER_DEFAULTS.rotation
      && layerParamModulationsAtDefaults(layer)
    )
  }
  return true
}

export function LayersPanel({
  settings,
  onUpdateSettings,
  onLayerImage,
  className,
}: LayersPanelProps) {
  const imageInputRef = useRef<HTMLInputElement>(null)
  const [isDragging, setIsDragging] = useState(false)
  const [uploadTargetLayerId, setUploadTargetLayerId] = useState<string | null>(null)
  const [expandedLayers, setExpandedLayers] = useState<Record<string, boolean>>({})
  const [openAddMenuAfterIndex, setOpenAddMenuAfterIndex] = useState<number | null>(null)

  const layers = settings.layers ?? []
  const frequencyBands = settings.frequencyBands ?? []
  const selectedId = settings.selectedLayerId

  const patch = useCallback(
    (partial: Partial<VisualizerSettings>) => {
      onUpdateSettings(partial)
    },
    [onUpdateSettings],
  )

  const setLayers = useCallback(
    (next: VisualizerLayer[], selected?: string | null) => {
      patch({
        layers: next,
        selectedLayerId: selected ?? settings.selectedLayerId,
      })
    },
    [patch, settings.selectedLayerId],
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
      setLayers(updateLayer(layers, layerId, partial) as VisualizerLayer[])
    },
    [layers, setLayers],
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
      const existing = layers.find((l) => l.id === layerId)
      const imagePatch: Partial<ImageLayer> = { imageUrl: url }
      if (existing?.type === 'image' && !layerHasContent(existing)) {
        imagePatch.name = file.name.replace(/\.[^.]+$/, '') || existing.name
        imagePatch.fit = IMAGE_LAYER_DEFAULTS.fit
        imagePatch.scale = IMAGE_LAYER_DEFAULTS.scale
      }
      const next = updateLayer(layers, layerId, imagePatch) as VisualizerLayer[]
      setLayers(next, layerId)
      onLayerImage({ layerId, url })
    },
    [layers, onLayerImage, setLayers],
  )

  const toggleAccordion = useCallback(
    (layerId: string) => {
      setExpanded(layerId, !isExpanded(layerId))
      patch({ selectedLayerId: layerId })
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

  const reorder = useCallback(
    (id: string, direction: 'up' | 'down', e: React.MouseEvent) => {
      e.stopPropagation()
      setLayers(moveLayer(layers, id, direction))
    },
    [layers, setLayers],
  )

  const clearAllLayerSettings = useCallback(
    (layer: VisualizerLayer, e: React.MouseEvent) => {
      e.stopPropagation()
      if (layer.type === 'image') {
        patchLayer(layer.id, {
          visible: IMAGE_LAYER_DEFAULTS.visible,
          opacity: IMAGE_LAYER_DEFAULTS.opacity,
          fit: IMAGE_LAYER_DEFAULTS.fit,
          scale: IMAGE_LAYER_DEFAULTS.scale,
          offsetX: IMAGE_LAYER_DEFAULTS.offsetX,
          offsetY: IMAGE_LAYER_DEFAULTS.offsetY,
          rotation: IMAGE_LAYER_DEFAULTS.rotation,
          flipH: IMAGE_LAYER_DEFAULTS.flipH,
          flipV: IMAGE_LAYER_DEFAULTS.flipV,
          tint: IMAGE_LAYER_DEFAULTS.tint,
          paramModulations: resetLayerParamModulations(layer),
          audioAnimation: { ...EMPTY_LAYER_AUDIO_ANIMATION },
        })
        return
      }
      if (layer.type === 'text') {
        patchLayer(layer.id, {
          visible: TEXT_LAYER_DEFAULTS.visible,
          opacity: TEXT_LAYER_DEFAULTS.opacity,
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
      }
    },
    [patchLayer],
  )

  const closeAddMenu = useCallback(() => {
    setOpenAddMenuAfterIndex(null)
  }, [])

  const toggleAddMenu = useCallback((afterIndex: number, e: React.MouseEvent) => {
    e.stopPropagation()
    setOpenAddMenuAfterIndex((prev) => (prev === afterIndex ? null : afterIndex))
  }, [])

  const insertImageLayerAfter = useCallback(
    (afterIndex: number) => {
      const layer = createImageLayer({
        name: `Image ${layers.length + 1}`,
      })
      setLayers(insertLayerAfter(layers, afterIndex, layer), layer.id)
      setExpanded(layer.id, true)
      closeAddMenu()
    },
    [closeAddMenu, layers, setExpanded, setLayers],
  )

  const insertTextLayerAfter = useCallback(
    (afterIndex: number) => {
      const layer = createTextLayer({
        name: `Text ${layers.length + 1}`,
      })
      setLayers(insertLayerAfter(layers, afterIndex, layer), layer.id)
      setExpanded(layer.id, true)
      closeAddMenu()
    },
    [closeAddMenu, layers, setExpanded, setLayers],
  )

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
      setIsDragging(false)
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
    if (id) setExpanded(id, true)
  }, [settings.selectedLayerId, setExpanded])

  useEffect(() => {
    if (layers.length === 0) {
      const layer = createImageLayer()
      setLayers([layer], layer.id)
      setExpanded(layer.id, true)
      return
    }

    const ids = new Set(layers.map((l) => l.id))
    setExpandedLayers((prev) => {
      const next: Record<string, boolean> = {}
      for (const [id, open] of Object.entries(prev)) {
        if (ids.has(id)) next[id] = open
      }
      if (layers.length === 1 && layers[0]) next[layers[0].id] = true
      return next
    })
  }, [layers, setExpanded, setLayers])

  const sectionHeaderClass =
    'w-full flex items-center justify-between px-4 py-2.5 text-xs font-semibold uppercase tracking-wider text-gray-400 hover:bg-white/5 transition-colors cursor-pointer gap-2'

  return (
    <div
      className={[
        'studio-panel flex flex-col bg-[#0c0c10] border border-white/5 rounded-xl',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <div className="px-4 py-3 border-b border-white/5 shrink-0">
        <h2 className="text-sm font-semibold tracking-wide text-white">Layers</h2>
      </div>

      <input
        ref={imageInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={onImageSelect}
      />

      <div className="overflow-visible divide-y divide-white/5">
        {layers.map((layer, index) => {
          const img = layer.type === 'image' ? asImage(layer) : null
          const text = layer.type === 'text' ? asText(layer) : null
          const expanded = isExpanded(layer.id)

          return (
            <section
              key={layer.id}
              className={[
                'relative overflow-visible',
                selectedId === layer.id ? 'layer-accordion--active' : '',
              ].join(' ')}
            >
              <div
                role="button"
                tabIndex={0}
                className={[
                  sectionHeaderClass,
                  selectedId === layer.id ? 'bg-accent/10 text-white' : '',
                ].join(' ')}
                onClick={() => toggleAccordion(layer.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    toggleAccordion(layer.id)
                  }
                }}
              >
                <span className="flex items-center gap-2 min-w-0 flex-1 normal-case tracking-normal">
                  <span className="flex flex-col gap-0.5" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      className="text-[10px] text-gray-500 hover:text-white px-1 disabled:opacity-30"
                      disabled={index === 0}
                      onClick={(e) => reorder(layer.id, 'up', e)}
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      className="text-[10px] text-gray-500 hover:text-white px-1 disabled:opacity-30"
                      disabled={index === layers.length - 1}
                      onClick={(e) => reorder(layer.id, 'down', e)}
                    >
                      ↓
                    </button>
                  </span>
                  <button
                    type="button"
                    className="text-gray-400 hover:text-white p-0.5 shrink-0"
                    title={layer.visible ? 'Hide layer' : 'Show layer'}
                    onClick={(e) => toggleVisibility(layer, e)}
                  >
                    {layer.visible ? (
                      <span className="text-xs">👁</span>
                    ) : (
                      <span className="text-xs opacity-40">👁‍🗨</span>
                    )}
                  </button>
                  {layer.type === 'image' && img?.imageUrl ? (
                    <span className="w-7 h-7 rounded overflow-hidden shrink-0 border border-white/10 bg-black/40">
                      <img src={img.imageUrl} alt="" className="w-full h-full object-cover" />
                    </span>
                  ) : layer.type === 'text' ? (
                    <span className="w-7 h-7 rounded shrink-0 border border-white/10 bg-black/40 flex items-center justify-center text-[10px] font-semibold text-gray-300">
                      Aa
                    </span>
                  ) : (
                    <span className="w-7 h-7 rounded shrink-0 border border-dashed border-white/15 flex items-center justify-center text-[10px] text-gray-600">
                      ?
                    </span>
                  )}
                  <span className="min-w-0 text-left flex-1">
                    <input
                      type="text"
                      className="block w-full min-w-0 text-sm truncate text-white bg-transparent border-0 p-0 outline-none normal-case tracking-normal placeholder:text-gray-500 focus:ring-1 focus:ring-accent/40 rounded"
                      value={layer.name}
                      title={layer.name}
                      onClick={(e) => e.stopPropagation()}
                      onKeyDown={(e) => e.stopPropagation()}
                      onChange={(e) => patchLayer(layer.id, { name: e.target.value })}
                    />
                    <span className="block text-[10px] text-gray-500 normal-case tracking-normal">
                      {layerHasContent(layer)
                        ? layerLabel(layer)
                        : layer.type === 'text'
                          ? 'Empty text'
                          : 'No image'}
                    </span>
                  </span>
                </span>
                <span className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    className="shrink-0 w-6 h-6 flex items-center justify-center rounded text-sm leading-none text-gray-500 hover:text-white hover:bg-white/10 transition-colors disabled:opacity-25 disabled:pointer-events-none disabled:hover:bg-transparent disabled:hover:text-gray-500"
                    title="Clear all settings"
                    disabled={isLayerAtDefaults(layer)}
                    onClick={(e) => clearAllLayerSettings(layer, e)}
                  >
                    ×
                  </button>
                  <span className="text-gray-500">{expanded ? '−' : '+'}</span>
                </span>
              </div>

              {expanded && layer.type === 'image' && img && (
                <div
                  className="bg-black/20 p-3 space-y-3 border-t border-white/5"
                  onDragOver={(e) => {
                    e.preventDefault()
                    setIsDragging(true)
                  }}
                  onDragLeave={(e) => {
                    e.preventDefault()
                    setIsDragging(false)
                  }}
                  onDrop={(e) => onDrop(e, layer.id)}
                >
                  <div>
                    <p className="flex flex-col gap-1 text-[10px] uppercase tracking-wider text-gray-500 mb-1.5">
                      Image
                    </p>
                    <div
                      className={[
                        'rounded-lg border border-dashed transition-colors overflow-hidden',
                        isDragging
                          ? 'border-accent/50 bg-accent/5'
                          : 'border-white/15 bg-white/[0.02]',
                      ].join(' ')}
                    >
                      {img.imageUrl ? (
                        <div className="relative max-h-36 bg-black/50">
                          <img
                            src={img.imageUrl}
                            alt="Layer preview"
                            className="w-full max-h-36 object-contain"
                          />
                        </div>
                      ) : (
                        <div className="flex flex-col items-center justify-center gap-2 p-4 min-h-[5rem]">
                          <p className="text-sm text-gray-400 text-center">
                            Upload an image to show it on the canvas
                          </p>
                        </div>
                      )}
                      <div className="p-2 border-t border-white/10 flex gap-2">
                        <button
                          type="button"
                          className="btn-primary flex-1 text-sm"
                          onClick={() => triggerUpload(layer.id)}
                        >
                          {img.imageUrl ? 'Replace image' : 'Upload image'}
                        </button>
                        {img.imageUrl && (
                          <button
                            type="button"
                            className="btn-ghost text-sm px-3"
                            onClick={() => patchLayer(layer.id, { imageUrl: null })}
                          >
                            Remove
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  {img.imageUrl && (
                    <>
                      <div className="flex flex-col gap-1 text-[10px] uppercase tracking-wider text-gray-500">
                        <span className="flex items-center justify-between gap-2 w-full">
                          <span>Fit</span>
                          <button
                            type="button"
                            className="shrink-0 w-6 h-6 flex items-center justify-center rounded text-sm leading-none text-gray-500 hover:text-white hover:bg-white/10 transition-colors disabled:opacity-25 disabled:pointer-events-none disabled:hover:bg-transparent disabled:hover:text-gray-500"
                            title="Reset to default"
                            disabled={imageLayerFit(img) === IMAGE_LAYER_DEFAULTS.fit}
                            onClick={(e) => {
                              e.stopPropagation()
                              patchLayer(layer.id, { fit: IMAGE_LAYER_DEFAULTS.fit })
                            }}
                          >
                            ×
                          </button>
                        </span>
                        <select
                          className="input-field normal-case tracking-normal"
                          value={imageLayerFit(img)}
                          onChange={(e) =>
                            patchLayer(layer.id, { fit: e.target.value as ImageFitMode })
                          }
                        >
                          {Object.entries(IMAGE_FIT_LABELS).map(([mode, label]) => (
                            <option key={mode} value={mode}>
                              {label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <p className="text-[10px] text-gray-500 -mt-2">
                        {imageLayerFit(img) === 'cover'
                          ? 'Fills the preview edge to edge (may crop edges)'
                          : 'Shows the full image with correct aspect ratio'}
                      </p>

                      <div className="flex flex-col gap-1.5">
                        <div className="flex flex-col gap-1 text-[10px] uppercase tracking-wider text-gray-500">
                          <span className="flex items-center justify-between gap-2 w-full">
                            <span>{imageLayerFit(img) === 'cover' ? 'Zoom' : 'Scale'}</span>
                            <button
                              type="button"
                              className="shrink-0 w-6 h-6 flex items-center justify-center rounded text-sm leading-none text-gray-500 hover:text-white hover:bg-white/10 transition-colors disabled:opacity-25 disabled:pointer-events-none"
                              title="Reset to default"
                              disabled={img.scale === IMAGE_LAYER_DEFAULTS.scale}
                              onClick={(e) => {
                                e.stopPropagation()
                                patchLayer(layer.id, { scale: IMAGE_LAYER_DEFAULTS.scale })
                              }}
                            >
                              ×
                            </button>
                          </span>
                          <RangeWithTooltip
                            value={img.scale}
                            min={0.25}
                            max={2}
                            step={0.05}
                            format={formatScaleValue}
                            onChange={(scale) => patchLayer(layer.id, { scale })}
                          />
                        </div>
                        <LayerParamModulationButton
                          layer={layer}
                          frequencyBands={frequencyBands}
                          layerType="image"
                          paramKey="scale"
                          onPatch={(mod) => patchLayerModulations(layer.id, mod)}
                        />
                      </div>

                      {(['offsetX', 'offsetY'] as const).map((paramKey) => (
                        <div key={paramKey} className="flex flex-col gap-1.5">
                          <div className="flex flex-col gap-1 text-[10px] uppercase tracking-wider text-gray-500">
                            <span className="flex items-center justify-between gap-2 w-full">
                              <span>{paramKey === 'offsetX' ? 'Position X' : 'Position Y'}</span>
                              <button
                                type="button"
                                className="shrink-0 w-6 h-6 flex items-center justify-center rounded text-sm leading-none text-gray-500 hover:text-white hover:bg-white/10 transition-colors disabled:opacity-25 disabled:pointer-events-none"
                                title="Reset to default"
                                disabled={img[paramKey] === IMAGE_LAYER_DEFAULTS[paramKey]}
                                onClick={(e) => {
                                  e.stopPropagation()
                                  patchLayer(layer.id, { [paramKey]: IMAGE_LAYER_DEFAULTS[paramKey] })
                                }}
                              >
                                ×
                              </button>
                            </span>
                            <RangeWithTooltip
                              value={img[paramKey]}
                              min={-1}
                              max={1}
                              step={0.01}
                              format={formatOffsetValue}
                              onChange={(value) => patchLayer(layer.id, { [paramKey]: value })}
                            />
                          </div>
                          <LayerParamModulationButton
                            layer={layer}
                            frequencyBands={frequencyBands}
                            layerType="image"
                            paramKey={paramKey}
                            onPatch={(mod) => patchLayerModulations(layer.id, mod)}
                          />
                        </div>
                      ))}

                      <div className="flex flex-col gap-1.5">
                        <div className="flex flex-col gap-1 text-[10px] uppercase tracking-wider text-gray-500">
                          <span className="flex items-center justify-between gap-2 w-full">
                            <span>Rotation</span>
                            <button
                              type="button"
                              className="shrink-0 w-6 h-6 flex items-center justify-center rounded text-sm leading-none text-gray-500 hover:text-white hover:bg-white/10 transition-colors disabled:opacity-25 disabled:pointer-events-none"
                              title="Reset to default"
                              disabled={img.rotation === IMAGE_LAYER_DEFAULTS.rotation}
                              onClick={(e) => {
                                e.stopPropagation()
                                patchLayer(layer.id, { rotation: IMAGE_LAYER_DEFAULTS.rotation })
                              }}
                            >
                              ×
                            </button>
                          </span>
                          <RangeWithTooltip
                            value={img.rotation}
                            min={0}
                            max={360}
                            step={1}
                            format={formatRotationValue}
                            onChange={(rotation) => patchLayer(layer.id, { rotation })}
                          />
                        </div>
                        <LayerParamModulationButton
                          layer={layer}
                          frequencyBands={frequencyBands}
                          layerType="image"
                          paramKey="rotation"
                          onPatch={(mod) => patchLayerModulations(layer.id, mod)}
                        />
                      </div>

                      <div className="space-y-2">
                        {(['flipH', 'flipV'] as const).map((flipKey) => (
                          <div key={flipKey} className="flex items-center justify-between gap-2 w-full">
                            <label className="flex items-center gap-2 text-sm text-gray-300 cursor-pointer">
                              <input
                                type="checkbox"
                                className="accent-[#ff2d95] w-4 h-4"
                                checked={img[flipKey]}
                                onChange={(e) =>
                                  patchLayer(layer.id, { [flipKey]: e.target.checked })
                                }
                              />
                              {flipKey === 'flipH' ? 'Flip horizontal' : 'Flip vertical'}
                            </label>
                            <button
                              type="button"
                              className="shrink-0 w-6 h-6 flex items-center justify-center rounded text-sm leading-none text-gray-500 hover:text-white hover:bg-white/10 transition-colors disabled:opacity-25 disabled:pointer-events-none"
                              title="Reset to default"
                              disabled={!img[flipKey]}
                              onClick={(e) => {
                                e.stopPropagation()
                                patchLayer(layer.id, { [flipKey]: IMAGE_LAYER_DEFAULTS[flipKey] })
                              }}
                            >
                              ×
                            </button>
                          </div>
                        ))}
                      </div>

                      <div className="flex flex-col gap-1 text-[10px] uppercase tracking-wider text-gray-500">
                        <span className="flex items-center justify-between gap-2 w-full">
                          <span>Tint</span>
                          <button
                            type="button"
                            className="shrink-0 w-6 h-6 flex items-center justify-center rounded text-sm leading-none text-gray-500 hover:text-white hover:bg-white/10 transition-colors disabled:opacity-25 disabled:pointer-events-none"
                            title="Reset to default"
                            disabled={img.tint === IMAGE_LAYER_DEFAULTS.tint}
                            onClick={(e) => {
                              e.stopPropagation()
                              patchLayer(layer.id, { tint: IMAGE_LAYER_DEFAULTS.tint })
                            }}
                          >
                            ×
                          </button>
                        </span>
                        <div className="flex items-center gap-2">
                          <input
                            type="color"
                            className="h-9 rounded cursor-pointer bg-transparent border border-white/10 p-0.5 w-12 shrink-0"
                            value={toColorInputValue(img.tint, '#ffffff')}
                            onChange={(e) => patchLayer(layer.id, { tint: e.target.value })}
                          />
                          <input
                            type="text"
                            className="input-field flex-1 font-mono text-xs normal-case tracking-normal"
                            value={img.tint}
                            onChange={(e) => patchLayer(layer.id, { tint: e.target.value })}
                          />
                        </div>
                      </div>
                    </>
                  )}

                  <div className="flex flex-col gap-1.5">
                    <div className="flex flex-col gap-1 text-[10px] uppercase tracking-wider text-gray-500">
                      <span className="flex items-center justify-between gap-2 w-full">
                        <span>Opacity</span>
                        <button
                          type="button"
                          className="shrink-0 w-6 h-6 flex items-center justify-center rounded text-sm leading-none text-gray-500 hover:text-white hover:bg-white/10 transition-colors disabled:opacity-25 disabled:pointer-events-none"
                          title="Reset to default"
                          disabled={layer.opacity === IMAGE_LAYER_DEFAULTS.opacity}
                          onClick={(e) => {
                            e.stopPropagation()
                            patchLayer(layer.id, { opacity: IMAGE_LAYER_DEFAULTS.opacity })
                          }}
                        >
                          ×
                        </button>
                      </span>
                      <RangeWithTooltip
                        value={layer.opacity}
                        min={0}
                        max={1}
                        step={0.01}
                        format={formatOpacityValue}
                        onChange={(opacity) => patchLayer(layer.id, { opacity })}
                      />
                    </div>
                    <LayerParamModulationButton
                      layer={layer}
                      frequencyBands={frequencyBands}
                      layerType="image"
                      paramKey="opacity"
                      onPatch={(mod) => patchLayerModulations(layer.id, mod)}
                    />
                  </div>

                  <button
                    type="button"
                    className="btn-ghost w-full text-sm text-red-300 border border-red-500/20"
                    onClick={() => deleteLayer(layer.id)}
                  >
                    Delete layer
                  </button>
                </div>
              )}

              {expanded && layer.type === 'text' && text && (
                <div className="bg-black/20 p-3 space-y-3 border-t border-white/5">
                  <div className="flex flex-col gap-1 text-[10px] uppercase tracking-wider text-gray-500">
                    <span className="flex items-center justify-between gap-2 w-full">
                      <span>Text</span>
                      <button
                        type="button"
                        className="shrink-0 w-6 h-6 flex items-center justify-center rounded text-sm leading-none text-gray-500 hover:text-white hover:bg-white/10 transition-colors disabled:opacity-25 disabled:pointer-events-none"
                        title="Reset to default"
                        disabled={text.text === TEXT_LAYER_DEFAULTS.text}
                        onClick={(e) => {
                          e.stopPropagation()
                          patchLayer(layer.id, { text: TEXT_LAYER_DEFAULTS.text })
                        }}
                      >
                        ×
                      </button>
                    </span>
                    <textarea
                      rows={3}
                      className="input-field normal-case tracking-normal resize-y min-h-[72px]"
                      value={text.text}
                      onChange={(e) => patchLayer(layer.id, { text: e.target.value })}
                    />
                  </div>

                  <div className="flex flex-col gap-1 text-[10px] uppercase tracking-wider text-gray-500">
                    <span className="flex items-center justify-between gap-2 w-full">
                      <span>Color</span>
                      <button
                        type="button"
                        className="shrink-0 w-6 h-6 flex items-center justify-center rounded text-sm leading-none text-gray-500 hover:text-white hover:bg-white/10 transition-colors disabled:opacity-25 disabled:pointer-events-none"
                        title="Reset to default"
                        disabled={text.color === TEXT_LAYER_DEFAULTS.color}
                        onClick={(e) => {
                          e.stopPropagation()
                          patchLayer(layer.id, { color: TEXT_LAYER_DEFAULTS.color })
                        }}
                      >
                        ×
                      </button>
                    </span>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        className="h-9 rounded cursor-pointer bg-transparent border border-white/10 p-0.5 w-12 shrink-0"
                        value={toColorInputValue(text.color, '#ffffff')}
                        onChange={(e) => patchLayer(layer.id, { color: e.target.value })}
                      />
                      <input
                        type="text"
                        className="input-field flex-1 font-mono text-xs normal-case tracking-normal"
                        value={text.color}
                        onChange={(e) => patchLayer(layer.id, { color: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <div className="flex flex-col gap-1 text-[10px] uppercase tracking-wider text-gray-500">
                      <span className="flex items-center justify-between gap-2 w-full">
                        <span>Font size</span>
                        <button
                          type="button"
                          className="shrink-0 w-6 h-6 flex items-center justify-center rounded text-sm leading-none text-gray-500 hover:text-white hover:bg-white/10 transition-colors disabled:opacity-25 disabled:pointer-events-none"
                          title="Reset to default"
                          disabled={text.fontSize === TEXT_LAYER_DEFAULTS.fontSize}
                          onClick={(e) => {
                            e.stopPropagation()
                            patchLayer(layer.id, { fontSize: TEXT_LAYER_DEFAULTS.fontSize })
                          }}
                        >
                          ×
                        </button>
                      </span>
                      <RangeWithTooltip
                        value={text.fontSize}
                        min={12}
                        max={160}
                        step={1}
                        format={formatFontSizeValue}
                        onChange={(fontSize) => patchLayer(layer.id, { fontSize })}
                      />
                    </div>
                    <LayerParamModulationButton
                      layer={layer}
                      frequencyBands={frequencyBands}
                      layerType="text"
                      paramKey="fontSize"
                      onPatch={(mod) => patchLayerModulations(layer.id, mod)}
                    />
                  </div>

                  <div className="flex flex-col gap-1 text-[10px] uppercase tracking-wider text-gray-500">
                    <span className="flex items-center justify-between gap-2 w-full">
                      <span>Align</span>
                      <button
                        type="button"
                        className="shrink-0 w-6 h-6 flex items-center justify-center rounded text-sm leading-none text-gray-500 hover:text-white hover:bg-white/10 transition-colors disabled:opacity-25 disabled:pointer-events-none"
                        title="Reset to default"
                        disabled={text.textAlign === TEXT_LAYER_DEFAULTS.textAlign}
                        onClick={(e) => {
                          e.stopPropagation()
                          patchLayer(layer.id, { textAlign: TEXT_LAYER_DEFAULTS.textAlign })
                        }}
                      >
                        ×
                      </button>
                    </span>
                    <select
                      className="input-field normal-case tracking-normal"
                      value={text.textAlign}
                      onChange={(e) =>
                        patchLayer(layer.id, { textAlign: e.target.value as TextAlign })
                      }
                    >
                      <option value="left">Left</option>
                      <option value="center">Center</option>
                      <option value="right">Right</option>
                    </select>
                  </div>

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
                      <div key={paramKey} className="flex flex-col gap-1.5">
                        <div className="flex flex-col gap-1 text-[10px] uppercase tracking-wider text-gray-500">
                          <span className="flex items-center justify-between gap-2 w-full">
                            <span>{labels[paramKey]}</span>
                            <button
                              type="button"
                              className="shrink-0 w-6 h-6 flex items-center justify-center rounded text-sm leading-none text-gray-500 hover:text-white hover:bg-white/10 transition-colors disabled:opacity-25 disabled:pointer-events-none"
                              title="Reset to default"
                              disabled={text[paramKey] === TEXT_LAYER_DEFAULTS[paramKey]}
                              onClick={(e) => {
                                e.stopPropagation()
                                patchLayer(layer.id, {
                                  [paramKey]: TEXT_LAYER_DEFAULTS[paramKey],
                                })
                              }}
                            >
                              ×
                            </button>
                          </span>
                          <RangeWithTooltip
                            value={text[paramKey]}
                            {...rangeProps}
                            onChange={(value) => patchLayer(layer.id, { [paramKey]: value })}
                          />
                        </div>
                        <LayerParamModulationButton
                          layer={layer}
                          frequencyBands={frequencyBands}
                          layerType="text"
                          paramKey={paramKey}
                          onPatch={(mod) => patchLayerModulations(layer.id, mod)}
                        />
                      </div>
                    )
                  })}

                  <div className="flex flex-col gap-1.5">
                    <div className="flex flex-col gap-1 text-[10px] uppercase tracking-wider text-gray-500">
                      <span className="flex items-center justify-between gap-2 w-full">
                        <span>Opacity</span>
                        <button
                          type="button"
                          className="shrink-0 w-6 h-6 flex items-center justify-center rounded text-sm leading-none text-gray-500 hover:text-white hover:bg-white/10 transition-colors disabled:opacity-25 disabled:pointer-events-none"
                          title="Reset to default"
                          disabled={layer.opacity === TEXT_LAYER_DEFAULTS.opacity}
                          onClick={(e) => {
                            e.stopPropagation()
                            patchLayer(layer.id, { opacity: TEXT_LAYER_DEFAULTS.opacity })
                          }}
                        >
                          ×
                        </button>
                      </span>
                      <RangeWithTooltip
                        value={layer.opacity}
                        min={0}
                        max={1}
                        step={0.01}
                        format={formatOpacityValue}
                        onChange={(opacity) => patchLayer(layer.id, { opacity })}
                      />
                    </div>
                    <LayerParamModulationButton
                      layer={layer}
                      frequencyBands={frequencyBands}
                      layerType="text"
                      paramKey="opacity"
                      onPatch={(mod) => patchLayerModulations(layer.id, mod)}
                    />
                  </div>

                  <button
                    type="button"
                    className="btn-ghost w-full text-sm text-red-300 border border-red-500/20"
                    onClick={() => deleteLayer(layer.id)}
                  >
                    Delete layer
                  </button>
                </div>
              )}

              <div className="absolute inset-x-0 bottom-0 z-10 flex translate-y-1/2 justify-center pointer-events-none">
                <button
                  type="button"
                  className="pointer-events-auto bg-[#0c0c10] w-7 h-7 flex items-center justify-center rounded-full text-base leading-none text-gray-400 border border-white/10 hover:text-white hover:border-accent/50 hover:bg-accent/10 transition-colors"
                  title="Add layer below"
                  onClick={(e) => toggleAddMenu(index, e)}
                >
                  +
                </button>
                {openAddMenuAfterIndex === index && (
                  <div className="pointer-events-auto absolute left-1/2 top-full z-30 mt-1 min-w-[140px] -translate-x-1/2 rounded-lg border border-white/10 bg-[#14141a] shadow-xl py-1">
                    <button
                      type="button"
                      className="w-full text-left px-3 py-2 text-sm text-gray-200 hover:bg-white/5"
                      onClick={() => insertImageLayerAfter(index)}
                    >
                      {LAYER_TYPE_LABELS.image}
                    </button>
                    <button
                      type="button"
                      className="w-full text-left px-3 py-2 text-sm text-gray-200 hover:bg-white/5"
                      onClick={() => insertTextLayerAfter(index)}
                    >
                      {LAYER_TYPE_LABELS.text}
                    </button>
                  </div>
                )}
              </div>
            </section>
          )
        })}
      </div>
    </div>
  )
}
