'use client'

import { useEffect, useState } from 'react'
import {
  IMAGE_LAYER_DEFAULTS,
  imageLayerFit,
  type ImageLayer,
} from '@/layers/image/model'
import type { ImageFitMode } from '@/layers/shared/media'
import {
  IMAGE_FIT_LABELS,
  isEditableImageUrl,
  normalizeExternalImageUrl,
} from '@/layers/shared/media'
import type { LayerParamModulations } from '@/types/layerParamModulation'
import type { SpectrumFrequencyBand } from '@/types/frequencySpectrum'
import { toColorInputValue } from '@/utils/colorInput'
import {
  formatOffsetValue,
  formatOpacityValue,
  formatRotationValue,
  formatScaleValue,
} from '@/utils/layerParamFormatters'
import { RangeWithTooltip } from '@/components/visualizer/RangeWithTooltip'
import { LayerParamWithAnimation } from '@/components/visualizer/LayerParamWithAnimation'
import { LayerMediaDropzone } from '@/components/visualizer/LayerMediaDropzone'
import {
  LayerOptionsSeparator,
  layerOptionsDivideStackClassName,
  layerOptionsSectionClassName,
  layerParamGroupClassName,
  studioLayerOptionsSurfaceClassName,
} from '@/components/visualizer/layerOptionsLayout'
import { Button } from '@/components/ui/button'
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
import { cn } from '@/lib/utils'

function formatEffectAmountValue(value: number) {
  return `${(value * 100).toFixed(2)}%`
}

interface ImageLayerSettingsProps {
  layer: ImageLayer
  baselineLayer?: ImageLayer
  frequencyBands: SpectrumFrequencyBand[]
  layerFieldResetBtnClass: string
  studio?: boolean
  isDragging: boolean
  onDragStateChange: (dragging: boolean) => void
  onDrop: (e: React.DragEvent) => void
  onUploadClick: () => void
  onApplyImageUrl: (url: string) => void
  onPatch: (partial: Partial<ImageLayer>) => void
  onPatchModulations: (mod: LayerParamModulations) => void
}

export function ImageLayerSettings({
  layer,
  baselineLayer,
  frequencyBands,
  layerFieldResetBtnClass,
  studio = false,
  isDragging,
  onDragStateChange,
  onDrop,
  onUploadClick,
  onApplyImageUrl,
  onPatch,
  onPatchModulations,
}: ImageLayerSettingsProps) {
  const resetValue = <T,>(read: (entry: ImageLayer) => T, factoryDefault: T): T =>
    baselineLayer ? read(baselineLayer) : factoryDefault

  const [urlDraft, setUrlDraft] = useState(() =>
    isEditableImageUrl(layer.imageUrl) ? layer.imageUrl! : '',
  )

  useEffect(() => {
    setUrlDraft(isEditableImageUrl(layer.imageUrl) ? layer.imageUrl! : '')
  }, [layer.imageUrl])

  const commitImageUrl = () => {
    const next = normalizeExternalImageUrl(urlDraft)
    if (!next) return
    setUrlDraft(next)
    onApplyImageUrl(next)
  }

  return (
    <div
      className={cn(
        'layer-accordion__body',
        studioLayerOptionsSurfaceClassName,
      )}
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return
        e.preventDefault()
        onDragStateChange(true)
      }}
      onDragLeave={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return
        e.preventDefault()
        onDragStateChange(false)
      }}
      onDrop={onDrop}
    >
                  <LayerMediaDropzone
                    label="Image"
                    emptyText="Upload an image or paste a URL"
                    hasMedia={!!layer.imageUrl}
                    isDragging={isDragging}
                    studio={studio}
                    uploadLabel="Upload image"
                    replaceLabel="Replace image"
                    removeLabel="Remove"
                    uploadAppButton="layer-image-upload"
                    removeAppButton="layer-image-remove"
                    onUploadClick={onUploadClick}
                    onRemoveClick={() => onPatch({ imageUrl: null })}
                    preview={
                      layer.imageUrl ? (
                        <img
                          src={layer.imageUrl}
                          alt="Layer preview"
                          className="layer-dropzone__media"
                        />
                      ) : null
                    }
                  />

                  <div className={layerOptionsSectionClassName}>
                    <div className="layer-field studio-section-label">
                      <span>Image URL</span>
                      <div className="layer-inline-row">
                        <Input
                          type="url"
                          className="layer-input"
                          value={urlDraft}
                          placeholder="https://…"
                          spellCheck={false}
                          autoComplete="off"
                          onChange={(e) => setUrlDraft(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key !== 'Enter') return
                            e.preventDefault()
                            commitImageUrl()
                          }}
                        />
                        <Button
                          type="button"
                          variant={studio ? 'cta' : 'default'}
                          size="sm"
                          appButton="layer-image-url-apply"
                          disabled={!urlDraft.trim()}
                          onClick={commitImageUrl}
                        >
                          Apply
                        </Button>
                      </div>
                      <p className="layer-hint">
                        Remote hosts must allow CORS for the image to render
                      </p>
                    </div>
                  </div>

                  {layer.imageUrl && (
                    <>
                      <LayerOptionsSeparator studio={studio} />

                      <div className={layerOptionsSectionClassName}>
                        <div className="layer-field studio-section-label">
                          <span className="layer-field__row">
                            <span>Fit</span>
                            <button
                              type="button"
                              className={layerFieldResetBtnClass}
                              title="Reset to default"
                              disabled={imageLayerFit(layer) === resetValue((entry) => imageLayerFit(entry), IMAGE_LAYER_DEFAULTS.fit)}
                              onClick={(e) => {
                                e.stopPropagation()
                                onPatch({ fit: resetValue((entry) => imageLayerFit(entry), IMAGE_LAYER_DEFAULTS.fit) })
                              }}
                            >
                              ↺
                            </button>
                          </span>
                          <Select
                            value={imageLayerFit(layer)}
                            onValueChange={(fit) =>
                              onPatch({ fit: fit as ImageFitMode })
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
                          {imageLayerFit(layer) === 'cover'
                            ? 'Fills the preview edge to edge (may crop edges)'
                            : 'Shows the full image with correct aspect ratio'}
                        </p>
                      </div>

                      <LayerOptionsSeparator studio={studio} />

                      <div className={layerOptionsDivideStackClassName(studio)}>
                        <LayerParamWithAnimation
                          label={imageLayerFit(layer) === 'cover' ? 'Zoom' : 'Scale'}
                          layer={layer}
                          layerType="image"
                          paramKey="scale"
                          frequencyBands={frequencyBands}
                          value={layer.scale}
                          defaultValue={resetValue((entry) => entry.scale, IMAGE_LAYER_DEFAULTS.scale)}
                          min={0.25}
                          max={2}
                          step={0.05}
                          format={formatScaleValue}
                          resetBtnClass={layerFieldResetBtnClass}
                          baselineLayer={baselineLayer}
                          onValueChange={(scale) => onPatch({ scale })}
                          onPatchModulations={(mod) => onPatchModulations(mod)}
                        />

                        {(['offsetX', 'offsetY'] as const).map((paramKey) => (
                          <LayerParamWithAnimation
                            key={paramKey}
                            label={paramKey === 'offsetX' ? 'Position X' : 'Position Y'}
                            layer={layer}
                            layerType="image"
                            paramKey={paramKey}
                            frequencyBands={frequencyBands}
                            value={layer[paramKey]}
                            defaultValue={resetValue((entry) => entry[paramKey], IMAGE_LAYER_DEFAULTS[paramKey])}
                            min={-1}
                            max={1}
                            step={0.01}
                            format={formatOffsetValue}
                            resetBtnClass={layerFieldResetBtnClass}
                            baselineLayer={baselineLayer}
                            onValueChange={(value) => onPatch({ [paramKey]: value })}
                            onPatchModulations={(mod) => onPatchModulations(mod)}
                          />
                        ))}

                        <LayerParamWithAnimation
                          label="Rotation"
                          layer={layer}
                          layerType="image"
                          paramKey="rotation"
                          frequencyBands={frequencyBands}
                          value={layer.rotation}
                          defaultValue={resetValue((entry) => entry.rotation, IMAGE_LAYER_DEFAULTS.rotation)}
                          min={0}
                          max={360}
                          step={1}
                          format={formatRotationValue}
                          resetBtnClass={layerFieldResetBtnClass}
                          baselineLayer={baselineLayer}
                          onValueChange={(rotation) => onPatch({ rotation })}
                          onPatchModulations={(mod) => onPatchModulations(mod)}
                        />
                      </div>

                      <LayerOptionsSeparator studio={studio} />

                      <div className={layerOptionsSectionClassName}>
                        <div className="layer-mod__stack">
                          {(['flipH', 'flipV'] as const).map((flipKey) => (
                            <div key={flipKey} className="layer-field__row">
                              <Label className="layer-check-row layer-check-row--lg">
                                <Checkbox
                                  checked={layer[flipKey]}
                                  onCheckedChange={(checked) =>
                                    onPatch({ [flipKey]: checked === true })
                                  }
                                />
                                {flipKey === 'flipH' ? 'Flip horizontal' : 'Flip vertical'}
                              </Label>
                              <button
                                type="button"
                                className={layerFieldResetBtnClass}
                                title="Reset to default"
                                disabled={layer[flipKey] === resetValue((entry) => entry[flipKey], IMAGE_LAYER_DEFAULTS[flipKey])}
                                onClick={(e) => {
                                  e.stopPropagation()
                                  onPatch({
                                    [flipKey]: resetValue(
                                      (entry) => entry[flipKey],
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
                              disabled={layer.tint === resetValue((entry) => entry.tint, IMAGE_LAYER_DEFAULTS.tint)}
                              onClick={(e) => {
                                e.stopPropagation()
                                onPatch({
                                  tint: resetValue((entry) => entry.tint, IMAGE_LAYER_DEFAULTS.tint),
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
                              value={toColorInputValue(layer.tint, '#ffffff')}
                              onChange={(e) => onPatch({ tint: e.target.value })}
                            />
                            <Input
                              type="text"
                              className="layer-color-field__hex"
                              value={layer.tint}
                              onChange={(e) => onPatch({ tint: e.target.value })}
                            />
                          </div>
                        </div>

                        <LayerOptionsSeparator studio={studio} />

                        <div className={layerOptionsDivideStackClassName(studio)}>
                          {(['filmGrain', 'glitch'] as const).map((effectKey) => (
                            <div key={effectKey} className={layerParamGroupClassName}>
                              <div className="layer-field studio-section-label">
                                <span className="layer-field__row">
                                  <span>{effectKey === 'filmGrain' ? 'Film grain' : 'Glitch'}</span>
                                  <button
                                    type="button"
                                    className={layerFieldResetBtnClass}
                                    title="Reset to default"
                                    disabled={layer[effectKey] === resetValue((entry) => entry[effectKey], IMAGE_LAYER_DEFAULTS[effectKey])}
                                    onClick={(e) => {
                                      e.stopPropagation()
                                      onPatch({
                                        [effectKey]: resetValue(
                                          (entry) => entry[effectKey],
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
                                      ? (layer.filmGrain <= 0 ? 0.01 : Math.min(layer.filmGrain, 0.20))
                                      : Math.min(layer.glitch, 0.01)
                                  }
                                  min={effectKey === 'glitch' ? 0 : 0.01}
                                  max={effectKey === 'glitch' ? 0.01 : 0.20}
                                  step={effectKey === 'glitch' ? 0.0001 : 0.001}
                                  format={formatEffectAmountValue}
                                  onChange={(value) => onPatch({ [effectKey]: value })}
                                />
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </>
                  )}

                  <LayerOptionsSeparator studio={studio} />

                  <div className={layerOptionsDivideStackClassName(studio)}>
                    <LayerParamWithAnimation
                      label="Opacity"
                      layer={layer}
                      layerType="image"
                      paramKey="opacity"
                      frequencyBands={frequencyBands}
                      value={layer.opacity}
                      defaultValue={resetValue((entry) => entry.opacity, IMAGE_LAYER_DEFAULTS.opacity)}
                      min={0}
                      max={1}
                      step={0.01}
                      format={formatOpacityValue}
                      resetBtnClass={layerFieldResetBtnClass}
                      baselineLayer={baselineLayer}
                      onValueChange={(opacity) => onPatch({ opacity })}
                      onPatchModulations={(mod) => onPatchModulations(mod)}
                    />
                  </div>
    </div>
  )
}
