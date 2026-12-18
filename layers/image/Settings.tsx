'use client'

import { useEffect, useState, type ReactNode } from 'react'
import {
  IMAGE_COLOR_PARAM_KEYS,
  IMAGE_DISTORTION_PARAM_KEYS,
  IMAGE_LAYER_DEFAULTS,
  imageLayerFit,
  type ImageColorParamKey,
  type ImageDistortionParamKey,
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
} from '@/layers/shared/layerParamFormatters'
import { LayerParamWithAnimation } from '@/layers/shared/fields/LayerParamWithAnimation'
import { LayerMediaDropzone } from '@/layers/shared/fields/LayerMediaDropzone'
import {
  LayerFieldLabel,
  LayerFieldResetButton,
  LayerOptionsGroup,
  studioLayerOptionsSurfaceClassName,
} from '@/layers/shared/fields/layerOptionsLayout'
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

const IMAGE_COLOR_LABELS: Record<ImageColorParamKey, string> = {
  brightness: 'Brightness',
  contrast: 'Contrast',
  saturation: 'Saturation',
  hue: 'Hue',
}

function formatSigned(value: number, unit: string) {
  const rounded = Math.round(value)
  return `${rounded > 0 ? '+' : ''}${rounded}${unit}`
}

function formatColorParamValue(key: ImageColorParamKey, value: number) {
  return key === 'hue' ? formatSigned(value, '°') : formatSigned(value * 100, '%')
}

const IMAGE_DISTORTION_LABELS: Record<ImageDistortionParamKey, string> = {
  zoomBlur: 'Zoom blur',
}

function formatDistortionParamValue(value: number) {
  return `${Math.round(value * 100)}%`
}

interface ImageLayerSettingsProps {
  /** Shared fields (blend mode), shown in the Image group after Fit. */
  leading?: ReactNode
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
  leading,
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
        'layer-accordion-body',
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
                  <LayerOptionsGroup title="Image">
                    <LayerMediaDropzone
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
                            className="layer-dropzone-media"
                          />
                        ) : null
                      }
                    />

                    <div className="layer-field studio-section-label">
                      <LayerFieldLabel>URL</LayerFieldLabel>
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
                    </div>

                    {layer.imageUrl && (
                      <div className="layer-field studio-section-label">
                        <span className="layer-field-row">
                          <LayerFieldLabel>Fit</LayerFieldLabel>
                          <LayerFieldResetButton
                            className={layerFieldResetBtnClass}
                            disabled={imageLayerFit(layer) === resetValue((entry) => imageLayerFit(entry), IMAGE_LAYER_DEFAULTS.fit)}
                            onReset={() => onPatch({ fit: resetValue((entry) => imageLayerFit(entry), IMAGE_LAYER_DEFAULTS.fit) })}
                          />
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
                    )}

                    {leading}
                  </LayerOptionsGroup>

                  {layer.imageUrl && (
                    <>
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

                      <div className="layer-mod-stack">
                        {(['flipH', 'flipV'] as const).map((flipKey) => (
                          <div key={flipKey} className="layer-field-row">
                            <Label className="layer-check-row layer-check-row-lg">
                              <Checkbox
                                checked={layer[flipKey]}
                                onCheckedChange={(checked) =>
                                  onPatch({ [flipKey]: checked === true })
                                }
                              />
                              {flipKey === 'flipH' ? 'Flip horizontal' : 'Flip vertical'}
                            </Label>
                            <LayerFieldResetButton
                              className={layerFieldResetBtnClass}
                              disabled={layer[flipKey] === resetValue((entry) => entry[flipKey], IMAGE_LAYER_DEFAULTS[flipKey])}
                              onReset={() =>
                                onPatch({
                                  [flipKey]: resetValue(
                                    (entry) => entry[flipKey],
                                    IMAGE_LAYER_DEFAULTS[flipKey],
                                  ),
                                })
                              }
                            />
                          </div>
                        ))}
                      </div>

                      <LayerOptionsGroup title="Color">
                        {IMAGE_COLOR_PARAM_KEYS.map((colorKey) => (
                          <LayerParamWithAnimation
                            key={colorKey}
                            label={IMAGE_COLOR_LABELS[colorKey]}
                            layer={layer}
                            layerType="image"
                            paramKey={colorKey}
                            frequencyBands={frequencyBands}
                            value={layer[colorKey]}
                            defaultValue={resetValue((entry) => entry[colorKey], IMAGE_LAYER_DEFAULTS[colorKey])}
                            format={(value) => formatColorParamValue(colorKey, value)}
                            resetBtnClass={layerFieldResetBtnClass}
                            baselineLayer={baselineLayer}
                            onValueChange={(value) => onPatch({ [colorKey]: value })}
                            onPatchModulations={(mod) => onPatchModulations(mod)}
                          />
                        ))}
                      </LayerOptionsGroup>

                      <LayerOptionsGroup title="Effects">
                        <div className="layer-field studio-section-label">
                          <span className="layer-field-row">
                            <LayerFieldLabel>Tint</LayerFieldLabel>
                            <LayerFieldResetButton
                              className={layerFieldResetBtnClass}
                              disabled={layer.tint === resetValue((entry) => entry.tint, IMAGE_LAYER_DEFAULTS.tint)}
                              onReset={() =>
                                onPatch({
                                  tint: resetValue((entry) => entry.tint, IMAGE_LAYER_DEFAULTS.tint),
                                })
                              }
                            />
                          </span>
                          <div className="layer-inline-row">
                            <input
                              type="color"
                              className="layer-color-field-swatch"
                              value={toColorInputValue(layer.tint, '#ffffff')}
                              onChange={(e) => onPatch({ tint: e.target.value })}
                            />
                            <Input
                              type="text"
                              className="layer-color-field-hex"
                              value={layer.tint}
                              onChange={(e) => onPatch({ tint: e.target.value })}
                            />
                          </div>
                        </div>

                        {(['filmGrain', 'glitch'] as const).map((effectKey) => (
                          <LayerParamWithAnimation
                            key={effectKey}
                            label={effectKey === 'filmGrain' ? 'Film grain' : 'Glitch'}
                            layer={layer}
                            layerType="image"
                            paramKey={effectKey}
                            frequencyBands={frequencyBands}
                            value={
                              effectKey === 'filmGrain'
                                ? Math.min(layer.filmGrain, 0.20)
                                : Math.min(layer.glitch, 0.01)
                            }
                            defaultValue={resetValue((entry) => entry[effectKey], IMAGE_LAYER_DEFAULTS[effectKey])}
                            format={formatEffectAmountValue}
                            resetBtnClass={layerFieldResetBtnClass}
                            baselineLayer={baselineLayer}
                            onValueChange={(value) => onPatch({ [effectKey]: value })}
                            onPatchModulations={(mod) => onPatchModulations(mod)}
                          />
                        ))}

                        {IMAGE_DISTORTION_PARAM_KEYS.map((distortionKey) => (
                          <LayerParamWithAnimation
                            key={distortionKey}
                            label={IMAGE_DISTORTION_LABELS[distortionKey]}
                            layer={layer}
                            layerType="image"
                            paramKey={distortionKey}
                            frequencyBands={frequencyBands}
                            value={layer[distortionKey]}
                            defaultValue={resetValue((entry) => entry[distortionKey], IMAGE_LAYER_DEFAULTS[distortionKey])}
                            format={formatDistortionParamValue}
                            resetBtnClass={layerFieldResetBtnClass}
                            baselineLayer={baselineLayer}
                            onValueChange={(value) => onPatch({ [distortionKey]: value })}
                            onPatchModulations={(mod) => onPatchModulations(mod)}
                          />
                        ))}
                      </LayerOptionsGroup>
                    </>
                  )}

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
  )
}
