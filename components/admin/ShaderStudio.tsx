'use client'

import { useCallback, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import CodeMirror from '@uiw/react-codemirror'
import { cpp } from '@codemirror/lang-cpp'
import { oneDark } from '@codemirror/theme-one-dark'
import { Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card } from '@/components/ui/card'
import { useShaderPresets } from '@/lib/hooks/useShaderPresets'
import type { ShaderPreset, ShaderUniformDef } from '@/types/shaderPreset'
import { defaultShaderUniformValues } from '@/types/shaderPreset'
import { SHADER_LAYER_STARTER_TEMPLATE } from '@/engine/pixi/ShaderLayerFilter'
import { ColumnResizeHandle } from '@/components/admin/ColumnResizeHandle'
import { ShaderStudioAudioChrome, useShaderStudioAudio } from '@/components/admin/ShaderStudioAudioChrome'
import { ShaderStudioLayerProperties } from '@/components/admin/ShaderStudioLayerProperties'
import { ShaderStudioPreview } from '@/components/admin/ShaderStudioPreview'
import { cn } from '@/lib/utils'
import { createShaderLayer, type ShaderLayer } from '@/types/layers'

const LIBRARY_WIDTH_DEFAULT = 224
const LIBRARY_WIDTH_MIN = 160
const LIBRARY_WIDTH_MAX = 420
const SHADER_WIDTH_MIN = 260
const LAYER_PROPS_WIDTH_MIN = 220
const PREVIEW_WIDTH_MIN = 240
/** Approx. space taken by each inner handle (bar + horizontal margin). */
const INNER_HANDLE_SLOT = 12
const INNER_HANDLE_COUNT = 2

const DEFAULT_UNIFORM_DEFS: ShaderUniformDef[] = [
  { name: 'uColor', uniformType: 'color', label: 'Color', defaultValue: '#6366f1' },
  { name: 'uSpeed', uniformType: 'float', label: 'Speed', defaultValue: 1, min: 0, max: 5, step: 0.05 },
]

function resizePair(
  left: number,
  right: number,
  deltaX: number,
  leftMin: number,
  rightMin: number,
): [number, number] | null {
  let nextLeft = left + deltaX
  let nextRight = right - deltaX
  if (nextLeft < leftMin) {
    nextRight -= leftMin - nextLeft
    nextLeft = leftMin
  }
  if (nextRight < rightMin) {
    nextLeft -= rightMin - nextRight
    nextRight = rightMin
  }
  if (nextLeft < leftMin || nextRight < rightMin) return null
  return [nextLeft, nextRight]
}

export function ShaderStudio() {
  const { presets, loaded, reload } = useShaderPresets()
  const studioAudio = useShaderStudioAudio()
  const [selectedPresetId, setSelectedPresetId] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [fragmentShader, setFragmentShader] = useState(SHADER_LAYER_STARTER_TEMPLATE)
  const [uniformDefs, setUniformDefs] = useState<ShaderUniformDef[]>(DEFAULT_UNIFORM_DEFS)
  const [compileError, setCompileError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [libraryWidth, setLibraryWidth] = useState(LIBRARY_WIDTH_DEFAULT)
  const [shaderWidth, setShaderWidth] = useState<number | null>(null)
  const [layerPropsWidth, setLayerPropsWidth] = useState<number | null>(null)
  const [previewLayer, setPreviewLayer] = useState<ShaderLayer>(() =>
    createShaderLayer({
      presetId: '__draft__',
      uniformValues: defaultShaderUniformValues(DEFAULT_UNIFORM_DEFS),
    }),
  )
  const columnsRef = useRef<HTMLDivElement>(null)
  const layerPanelKey = selectedPresetId ?? 'new'

  const availableInnerWidth = useCallback(() => {
    const el = columnsRef.current
    if (!el) return 0
    return el.clientWidth - INNER_HANDLE_COUNT * INNER_HANDLE_SLOT
  }, [])

  const initInnerColumnWidths = useCallback(() => {
    const available = availableInnerWidth()
    if (available <= 0) return
    setShaderWidth((prev) => prev ?? Math.round(available * 0.42))
    setLayerPropsWidth((prev) => prev ?? Math.round(available * 0.28))
  }, [availableInnerWidth])

  useLayoutEffect(() => {
    initInnerColumnWidths()
    const el = columnsRef.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(() => {
      if (shaderWidth == null || layerPropsWidth == null) {
        initInnerColumnWidths()
      }
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [initInnerColumnWidths, layerPropsWidth, shaderWidth])

  const resizeLibrary = useCallback((deltaX: number) => {
    setLibraryWidth((prev) => Math.min(LIBRARY_WIDTH_MAX, Math.max(LIBRARY_WIDTH_MIN, prev + deltaX)))
  }, [])

  const resizeShaderLayerProps = useCallback(
    (deltaX: number) => {
      if (shaderWidth == null || layerPropsWidth == null) return
      const available = availableInnerWidth()
      const previewWidth = available - shaderWidth - layerPropsWidth
      if (previewWidth < PREVIEW_WIDTH_MIN) return
      const next = resizePair(shaderWidth, layerPropsWidth, deltaX, SHADER_WIDTH_MIN, LAYER_PROPS_WIDTH_MIN)
      if (!next) return
      const [nextShader, nextLayerProps] = next
      if (available - nextShader - nextLayerProps < PREVIEW_WIDTH_MIN) return
      setShaderWidth(nextShader)
      setLayerPropsWidth(nextLayerProps)
    },
    [availableInnerWidth, layerPropsWidth, shaderWidth],
  )

  const resizeLayerPropsPreview = useCallback(
    (deltaX: number) => {
      if (shaderWidth == null || layerPropsWidth == null) return
      const available = availableInnerWidth()
      const previewWidth = available - shaderWidth - layerPropsWidth
      const next = resizePair(
        layerPropsWidth,
        previewWidth,
        deltaX,
        LAYER_PROPS_WIDTH_MIN,
        PREVIEW_WIDTH_MIN,
      )
      if (!next) return
      setLayerPropsWidth(next[0])
    },
    [availableInnerWidth, layerPropsWidth, shaderWidth],
  )

  const handlePreviewLayerChange = useCallback((layer: ShaderLayer) => {
    setPreviewLayer(layer)
  }, [])

  const loadPreset = useCallback((preset: ShaderPreset) => {
    setSelectedPresetId(preset.id)
    setName(preset.name)
    setFragmentShader(preset.data.fragmentShader)
    setUniformDefs(preset.data.uniformDefs)
    setSaveError(null)
  }, [])

  const startNewShader = useCallback(() => {
    setSelectedPresetId(null)
    setName('')
    setFragmentShader(SHADER_LAYER_STARTER_TEMPLATE)
    setUniformDefs(DEFAULT_UNIFORM_DEFS)
    setSaveError(null)
  }, [])

  const nameError = name.trim() ? null : 'Name is required'
  const canSave = !nameError && !compileError && !saving

  const handleSave = useCallback(async () => {
    if (!canSave) return
    setSaving(true)
    setSaveError(null)
    try {
      const body = { name: name.trim(), data: { fragmentShader, uniformDefs } }
      const res = await fetch(
        selectedPresetId ? `/api/shader-presets/${selectedPresetId}` : '/api/shader-presets',
        {
          method: selectedPresetId ? 'PATCH' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        },
      )
      const data = await res.json()
      if (!res.ok) throw new Error(data.statusMessage || 'Failed to save shader preset')
      setSelectedPresetId(data.preset.id)
      await reload()
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Failed to save shader preset')
    } finally {
      setSaving(false)
    }
  }, [canSave, fragmentShader, name, reload, selectedPresetId, uniformDefs])

  const handleDelete = useCallback(async () => {
    if (!selectedPresetId) return
    setDeleting(true)
    try {
      const res = await fetch(`/api/shader-presets/${selectedPresetId}`, { method: 'DELETE' })
      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.statusMessage || 'Failed to delete shader preset')
      }
      startNewShader()
      await reload()
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Failed to delete shader preset')
    } finally {
      setDeleting(false)
    }
  }, [reload, selectedPresetId, startNewShader])

  return (
    <div className="flex h-full min-h-0 flex-col gap-3 p-4">
      <div className="flex min-h-0 flex-1">
        <Card
          className="shrink-0 overflow-y-auto p-2"
          style={{ width: libraryWidth }}
        >
          <Button type="button" variant="outline" className="mb-2 w-full justify-start gap-2" onClick={startNewShader}>
            <Plus className="size-4" aria-hidden />
            New shader
          </Button>
          <div className="flex flex-col gap-1">
            {!loaded ? (
              <p className="p-2 text-xs text-muted-foreground">Loading…</p>
            ) : presets.length === 0 ? (
              <p className="p-2 text-xs text-muted-foreground">No presets yet.</p>
            ) : (
              presets.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => loadPreset(preset)}
                  className={cn(
                    'rounded px-2 py-1.5 text-left text-sm hover:bg-accent',
                    preset.id === selectedPresetId && 'bg-accent font-medium',
                  )}
                >
                  {preset.name}
                </button>
              ))
            )}
          </div>
        </Card>

        <ColumnResizeHandle
          aria-label="Resize shader library"
          onResize={resizeLibrary}
          className="mx-1 self-stretch"
        />

        <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-4 overflow-hidden pl-1">
          <div className="flex shrink-0 items-end gap-3">
            <div className="flex-1">
              <Label className="mb-1 block text-xs uppercase tracking-wider text-muted-foreground">
                Preset name
              </Label>
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Plasma waves" />
            </div>
            <Button type="button" onClick={handleSave} disabled={!canSave}>
              {saving ? 'Saving…' : selectedPresetId ? 'Update preset' : 'Save preset'}
            </Button>
            {selectedPresetId ? (
              <Button type="button" variant="outline" onClick={handleDelete} disabled={deleting}>
                <Trash2 className="size-4" aria-hidden />
              </Button>
            ) : null}
          </div>
          {nameError || saveError ? (
            <p className="shrink-0 text-xs text-destructive">{saveError || nameError}</p>
          ) : null}

          <div
            ref={columnsRef}
            className="flex min-h-0 flex-1 flex-col gap-4 xl:flex-row xl:gap-0"
          >
            <div
              className="flex min-h-0 min-w-0 flex-1 flex-col gap-2 xl:w-[var(--shader-col-w)] xl:shrink-0 xl:flex-none"
              style={
                shaderWidth != null
                  ? ({ '--shader-col-w': `${shaderWidth}px` } as CSSProperties)
                  : undefined
              }
            >
              <Label className="shrink-0 text-xs uppercase tracking-wider text-muted-foreground">
                Fragment shader (GLSL ES 3.0 — Shadertoy <code className="text-[10px]">mainImage</code> supported)
              </Label>
              <div className="relative min-h-0 flex-1 overflow-hidden rounded border border-border">
                <CodeMirror
                  value={fragmentShader}
                  height="100%"
                  className="absolute inset-0 [&_.cm-editor]:h-full [&_.cm-scroller]:overflow-auto"
                  theme={oneDark}
                  extensions={[cpp()]}
                  onChange={(value) => setFragmentShader(value)}
                />
              </div>
              {compileError ? (
                <pre className="max-h-32 shrink-0 overflow-auto whitespace-pre-wrap rounded border border-destructive/40 bg-destructive/10 p-2 text-xs text-destructive">
                  {compileError}
                </pre>
              ) : null}
            </div>

            <ColumnResizeHandle
              aria-label="Resize shader and layer properties"
              onResize={resizeShaderLayerProps}
              className="mx-1 hidden self-stretch xl:block"
            />

            <div
              className="flex min-h-0 min-w-0 flex-1 flex-col xl:w-[var(--layer-props-col-w)] xl:shrink-0 xl:flex-none"
              style={
                layerPropsWidth != null
                  ? ({ '--layer-props-col-w': `${layerPropsWidth}px` } as CSSProperties)
                  : undefined
              }
            >
              <ShaderStudioLayerProperties
                key={layerPanelKey}
                presetId={selectedPresetId}
                presetName={name}
                fragmentShader={fragmentShader}
                uniformDefs={uniformDefs}
                frequencyBands={studioAudio.frequencyBands}
                onLayerChange={handlePreviewLayerChange}
                className="min-h-0 flex-1"
              />
            </div>

            <ColumnResizeHandle
              aria-label="Resize layer properties and preview"
              onResize={resizeLayerPropsPreview}
              className="mx-1 hidden self-stretch xl:block"
            />

            <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-2">
              <Label className="shrink-0 text-xs uppercase tracking-wider text-muted-foreground">Preview</Label>
              <ShaderStudioPreview
                fragmentShader={fragmentShader}
                uniformDefs={uniformDefs}
                uniformValues={previewLayer.uniformValues}
                uniformModulations={previewLayer.uniformModulations}
                frequencyBands={studioAudio.frequencyBands}
                spectrumBandHalfWidthLog={studioAudio.spectrumBandHalfWidthLog}
                layerTransform={{
                  scale: previewLayer.scale,
                  offsetX: previewLayer.offsetX,
                  offsetY: previewLayer.offsetY,
                  rotation: previewLayer.rotation,
                  opacity: previewLayer.opacity,
                }}
                getAudioFrame={studioAudio.getAudioFrame}
                onCompileError={setCompileError}
              />
            </div>
          </div>
        </div>
      </div>

      <ShaderStudioAudioChrome audio={studioAudio} />
    </div>
  )
}
