'use client'

import {
  VIDEO_LAYER_DEFAULTS,
  videoLayerFit,
  type VideoLayer,
} from '@/layers/video/model'
import type { ImageFitMode } from '@/layers/shared/media'
import { IMAGE_FIT_LABELS } from '@/layers/shared/media'
import type { LayerParamModulations } from '@/types/layerParamModulation'
import type { SpectrumFrequencyBand } from '@/types/frequencySpectrum'
import { toColorInputValue } from '@/utils/colorInput'
import {
  formatOffsetValue,
  formatOpacityValue,
  formatRotationValue,
  formatScaleValue,
} from '@/utils/layerParamFormatters'
import { LayerParamWithAnimation } from '@/components/visualizer/LayerParamWithAnimation'
import { LayerMediaDropzone } from '@/components/visualizer/LayerMediaDropzone'
import {
  LayerOptionsSeparator,
  layerOptionsDivideStackClassName,
  layerOptionsSectionClassName,
  studioLayerOptionsSurfaceClassName,
} from '@/components/visualizer/layerOptionsLayout'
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

interface VideoLayerSettingsProps {
  layer: VideoLayer
  baselineLayer?: VideoLayer
  frequencyBands: SpectrumFrequencyBand[]
  layerFieldResetBtnClass: string
  studio?: boolean
  isDragging: boolean
  onDragStateChange: (dragging: boolean) => void
  onDrop: (e: React.DragEvent) => void
  onUploadClick: () => void
  onPatch: (partial: Partial<VideoLayer>) => void
  onPatchModulations: (mod: LayerParamModulations) => void
}

export function VideoLayerSettings({
  layer,
  baselineLayer,
  frequencyBands,
  layerFieldResetBtnClass,
  studio = false,
  isDragging,
  onDragStateChange,
  onDrop,
  onUploadClick,
  onPatch,
  onPatchModulations,
}: VideoLayerSettingsProps) {
  const resetValue = <T,>(read: (entry: VideoLayer) => T, factoryDefault: T): T =>
    baselineLayer ? read(baselineLayer) : factoryDefault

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
                    label="Video"
                    emptyText="Upload a video to show it on the canvas"
                    hasMedia={!!layer.videoUrl}
                    isDragging={isDragging}
                    studio={studio}
                    uploadLabel="Upload video"
                    replaceLabel="Replace video"
                    removeLabel="Remove"
                    uploadAppButton="layer-video-upload"
                    removeAppButton="layer-video-remove"
                    onUploadClick={onUploadClick}
                    onRemoveClick={() => onPatch({ videoUrl: null })}
                    preview={
                      layer.videoUrl ? (
                        <video
                          src={layer.videoUrl}
                          muted
                          playsInline
                          preload="metadata"
                          className="layer-dropzone__media"
                        />
                      ) : null
                    }
                  />

                  {layer.videoUrl && (
                    <>
                      <LayerOptionsSeparator studio={studio} />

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
                                  checked={layer[key]}
                                  onCheckedChange={(checked) =>
                                    onPatch({ [key]: checked === true })
                                  }
                                />
                                {label}
                              </Label>
                              <button
                                type="button"
                                className={layerFieldResetBtnClass}
                                title="Reset to default"
                                disabled={layer[key] === resetValue((entry) => entry[key], VIDEO_LAYER_DEFAULTS[key])}
                                onClick={(e) => {
                                  e.stopPropagation()
                                  onPatch({
                                    [key]: resetValue(
                                      (entry) => entry[key],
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

                      <LayerOptionsSeparator studio={studio} />

                      <div className={layerOptionsSectionClassName}>
                        <div className="layer-field studio-section-label">
                          <span className="layer-field__row">
                            <span>Fit</span>
                            <button
                              type="button"
                              className={layerFieldResetBtnClass}
                              title="Reset to default"
                              disabled={videoLayerFit(layer) === resetValue((entry) => videoLayerFit(entry), VIDEO_LAYER_DEFAULTS.fit)}
                              onClick={(e) => {
                                e.stopPropagation()
                                onPatch({ fit: resetValue((entry) => videoLayerFit(entry), VIDEO_LAYER_DEFAULTS.fit) })
                              }}
                            >
                              ↺
                            </button>
                          </span>
                          <Select
                            value={videoLayerFit(layer)}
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
                          {videoLayerFit(layer) === 'cover'
                            ? 'Fills the preview edge to edge (may crop edges)'
                            : 'Shows the full video with correct aspect ratio'}
                        </p>
                      </div>

                      <LayerOptionsSeparator studio={studio} />

                      <div className={layerOptionsDivideStackClassName(studio)}>
                        <LayerParamWithAnimation
                          label={videoLayerFit(layer) === 'cover' ? 'Zoom' : 'Scale'}
                          layer={layer}
                          layerType="video"
                          paramKey="scale"
                          frequencyBands={frequencyBands}
                          value={layer.scale}
                          defaultValue={resetValue((entry) => entry.scale, VIDEO_LAYER_DEFAULTS.scale)}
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
                            layerType="video"
                            paramKey={paramKey}
                            frequencyBands={frequencyBands}
                            value={layer[paramKey]}
                            defaultValue={resetValue((entry) => entry[paramKey], VIDEO_LAYER_DEFAULTS[paramKey])}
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
                          layerType="video"
                          paramKey="rotation"
                          frequencyBands={frequencyBands}
                          value={layer.rotation}
                          defaultValue={resetValue((entry) => entry.rotation, VIDEO_LAYER_DEFAULTS.rotation)}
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
                                disabled={layer[flipKey] === resetValue((entry) => entry[flipKey], VIDEO_LAYER_DEFAULTS[flipKey])}
                                onClick={(e) => {
                                  e.stopPropagation()
                                  onPatch({
                                    [flipKey]: resetValue(
                                      (entry) => entry[flipKey],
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
                              disabled={layer.tint === resetValue((entry) => entry.tint, VIDEO_LAYER_DEFAULTS.tint)}
                              onClick={(e) => {
                                e.stopPropagation()
                                onPatch({
                                  tint: resetValue((entry) => entry.tint, VIDEO_LAYER_DEFAULTS.tint),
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
                      </div>
                    </>
                  )}

                  <LayerOptionsSeparator studio={studio} />

                  <div className={layerOptionsSectionClassName}>
                    <LayerParamWithAnimation
                      label="Opacity"
                      layer={layer}
                      layerType="video"
                      paramKey="opacity"
                      frequencyBands={frequencyBands}
                      value={layer.opacity}
                      defaultValue={resetValue((entry) => entry.opacity, VIDEO_LAYER_DEFAULTS.opacity)}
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
