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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useShaderPresets } from '@/lib/hooks/useShaderPresets'
import type { ShaderPreset, ShaderUniformDef, ShaderUniformType } from '@/types/shaderPreset'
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
const PROPS_WIDTH_MIN = 200
const LAYER_PROPS_WIDTH_MIN = 220
const PREVIEW_WIDTH_MIN = 240
/** Approx. space taken by each inner handle (bar + horizontal margin). */
const INNER_HANDLE_SLOT = 12
const INNER_HANDLE_COUNT = 3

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

function newUniformDef(existingCount: number): ShaderUniformDef {
  const n = existingCount + 1
  return {
    name: `uValue${n}`,
    uniformType: 'float',
    label: `Value ${n}`,
    defaultValue: 1,
    min: 0,
    max: 10,
    step: 0.01,
  }
}

const GLSL_IDENTIFIER = /^[a-zA-Z_][a-zA-Z0-9_]*$/

export function ShaderStudio() {
  const { presets, loaded, reload } = useShaderPresets()
  const studioAudio = useShaderStudioAudio()
  const [selectedPresetId, setSelectedPresetId] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [fragmentShader, setFragmentShader] = useState(SHADER_LAYER_STARTER_TEMPLATE)
  const [uniformDefs, setUniformDefs] = useState<ShaderUniformDef[]>([
    { name: 'uColor', uniformType: 'color', label: 'Color', defaultValue: '#6366f1' },
    { name: 'uSpeed', uniformType: 'float', label: 'Speed', defaultValue: 1, min: 0, max: 5, step: 0.05 },
  ])
  const [compileError, setCompileError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [libraryWidth, setLibraryWidth] = useState(LIBRARY_WIDTH_DEFAULT)
  const [shaderWidth, setShaderWidth] = useState<number | null>(null)
  const [propsWidth, setPropsWidth] = useState<number | null>(null)
  const [layerPropsWidth, setLayerPropsWidth] = useState<number | null>(null)
  const [previewLayer, setPreviewLayer] = useState<ShaderLayer>(() =>
    createShaderLayer({
      presetId: '__draft__',
      uniformValues: defaultShaderUniformValues([
        { name: 'uColor', uniformType: 'color', label: 'Color', defaultValue: '#6366f1' },
        { name: 'uSpeed', uniformType: 'float', label: 'Speed', defaultValue: 1, min: 0, max: 5, step: 0.05 },
      ]),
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
    setShaderWidth((prev) => prev ?? Math.round(available * 0.34))
    setPropsWidth((prev) => prev ?? Math.round(available * 0.22))
    setLayerPropsWidth((prev) => prev ?? Math.round(available * 0.22))
  }, [availableInnerWidth])

  useLayoutEffect(() => {
    initInnerColumnWidths()
    const el = columnsRef.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(() => {
      if (shaderWidth == null || propsWidth == null || layerPropsWidth == null) {
        initInnerColumnWidths()
      }
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [initInnerColumnWidths, layerPropsWidth, propsWidth, shaderWidth])

  const resizeLibrary = useCallback((deltaX: number) => {
    setLibraryWidth((prev) => Math.min(LIBRARY_WIDTH_MAX, Math.max(LIBRARY_WIDTH_MIN, prev + deltaX)))
  }, [])

  const resizeShaderProps = useCallback(
    (deltaX: number) => {
      if (shaderWidth == null || propsWidth == null || layerPropsWidth == null) return
      const available = availableInnerWidth()
      const previewWidth = available - shaderWidth - propsWidth - layerPropsWidth
      if (previewWidth < PREVIEW_WIDTH_MIN) return
      const next = resizePair(shaderWidth, propsWidth, deltaX, SHADER_WIDTH_MIN, PROPS_WIDTH_MIN)
      if (!next) return
      const [nextShader, nextProps] = next
      if (available - nextShader - nextProps - layerPropsWidth < PREVIEW_WIDTH_MIN) return
      setShaderWidth(nextShader)
      setPropsWidth(nextProps)
    },
    [availableInnerWidth, layerPropsWidth, propsWidth, shaderWidth],
  )

  const resizePropsLayerProps = useCallback(
    (deltaX: number) => {
      if (shaderWidth == null || propsWidth == null || layerPropsWidth == null) return
      const available = availableInnerWidth()
      const previewWidth = available - shaderWidth - propsWidth - layerPropsWidth
      if (previewWidth < PREVIEW_WIDTH_MIN) return
      const next = resizePair(propsWidth, layerPropsWidth, deltaX, PROPS_WIDTH_MIN, LAYER_PROPS_WIDTH_MIN)
      if (!next) return
      const [nextProps, nextLayerProps] = next
      if (available - shaderWidth - nextProps - nextLayerProps < PREVIEW_WIDTH_MIN) return
      setPropsWidth(nextProps)
      setLayerPropsWidth(nextLayerProps)
    },
    [availableInnerWidth, layerPropsWidth, propsWidth, shaderWidth],
  )

  const resizeLayerPropsPreview = useCallback(
    (deltaX: number) => {
      if (shaderWidth == null || propsWidth == null || layerPropsWidth == null) return
      const available = availableInnerWidth()
      const previewWidth = available - shaderWidth - propsWidth - layerPropsWidth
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
    [availableInnerWidth, layerPropsWidth, propsWidth, shaderWidth],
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
    setUniformDefs([
      { name: 'uColor', uniformType: 'color', label: 'Color', defaultValue: '#6366f1' },
      { name: 'uSpeed', uniformType: 'float', label: 'Speed', defaultValue: 1, min: 0, max: 5, step: 0.05 },
    ])
    setSaveError(null)
  }, [])

  const updateUniform = useCallback((index: number, patch: Partial<ShaderUniformDef>) => {
    setUniformDefs((prev) => prev.map((def, i) => (i === index ? { ...def, ...patch } : def)))
  }, [])

  const removeUniform = useCallback((index: number) => {
    setUniformDefs((prev) => prev.filter((_, i) => i !== index))
  }, [])

  const addUniform = useCallback(() => {
    setUniformDefs((prev) => [...prev, newUniformDef(prev.length)])
  }, [])

  const nameError = name.trim() ? null : 'Name is required'
  const uniformNameError = uniformDefs.some((def) => !GLSL_IDENTIFIER.test(def.name))
    ? 'Uniform names must be valid GLSL identifiers'
    : null
  const canSave = !nameError && !uniformNameError && !compileError && !saving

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
          {nameError || uniformNameError || saveError ? (
            <p className="shrink-0 text-xs text-destructive">{saveError || uniformNameError || nameError}</p>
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
              aria-label="Resize shader and properties"
              onResize={resizeShaderProps}
              className="mx-1 hidden self-stretch xl:block"
            />

            <div
              className="flex min-h-0 min-w-0 flex-1 flex-col gap-3 xl:w-[var(--props-col-w)] xl:shrink-0 xl:flex-none"
              style={
                propsWidth != null
                  ? ({ '--props-col-w': `${propsWidth}px` } as CSSProperties)
                  : undefined
              }
            >
              <div className="flex items-center justify-between">
                <Label className="text-xs uppercase tracking-wider text-muted-foreground">
                  Editable properties
                </Label>
                <Button type="button" variant="outline" size="sm" onClick={addUniform} className="gap-1">
                  <Plus className="size-3.5" aria-hidden />
                  Add uniform
                </Button>
              </div>

              <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto">
                {uniformDefs.length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    No uniforms yet. Add one, then use its name in the shader (e.g. <code className="text-[10px]">uSpeed</code>).
                  </p>
                ) : null}
                {uniformDefs.map((def, index) => (
                  <Card key={index} className="flex flex-col gap-2 p-3">
                    <div className="flex items-center gap-2">
                      <Input
                        value={def.name}
                        onChange={(e) => updateUniform(index, { name: e.target.value })}
                        placeholder="uSpeed"
                        className="h-8 flex-1 font-mono text-xs"
                      />
                      <Select
                        value={def.uniformType}
                        onValueChange={(value) => {
                          const uniformType = value as ShaderUniformType
                          updateUniform(index, {
                            uniformType,
                            defaultValue: uniformType === 'color' ? '#ffffff' : 1,
                          })
                        }}
                      >
                        <SelectTrigger className="h-8 w-24 text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="float">Float</SelectItem>
                          <SelectItem value="color">Color</SelectItem>
                        </SelectContent>
                      </Select>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-xs"
                        onClick={() => removeUniform(index)}
                        title="Remove uniform"
                      >
                        <Trash2 className="size-3.5" aria-hidden />
                      </Button>
                    </div>
                    <Input
                      value={def.label}
                      onChange={(e) => updateUniform(index, { label: e.target.value })}
                      placeholder="Label shown to users"
                      className="h-8 text-xs"
                    />
                    {def.uniformType === 'color' ? (
                      <input
                        type="color"
                        value={typeof def.defaultValue === 'string' ? def.defaultValue : '#ffffff'}
                        onChange={(e) => updateUniform(index, { defaultValue: e.target.value })}
                        className="h-8 w-full cursor-pointer rounded border border-border bg-transparent p-0.5"
                      />
                    ) : (
                      <div className="grid grid-cols-4 gap-1.5">
                        <Input
                          type="number"
                          value={typeof def.defaultValue === 'number' ? def.defaultValue : 0}
                          onChange={(e) => updateUniform(index, { defaultValue: Number(e.target.value) || 0 })}
                          placeholder="Default"
                          className="h-8 text-xs"
                        />
                        <Input
                          type="number"
                          value={def.min ?? ''}
                          onChange={(e) => updateUniform(index, { min: e.target.value === '' ? undefined : Number(e.target.value) })}
                          placeholder="Min"
                          className="h-8 text-xs"
                        />
                        <Input
                          type="number"
                          value={def.max ?? ''}
                          onChange={(e) => updateUniform(index, { max: e.target.value === '' ? undefined : Number(e.target.value) })}
                          placeholder="Max"
                          className="h-8 text-xs"
                        />
                        <Input
                          type="number"
                          value={def.step ?? ''}
                          onChange={(e) => updateUniform(index, { step: e.target.value === '' ? undefined : Number(e.target.value) })}
                          placeholder="Step"
                          className="h-8 text-xs"
                        />
                      </div>
                    )}
                  </Card>
                ))}
              </div>
            </div>

            <ColumnResizeHandle
              aria-label="Resize editable properties and layer properties"
              onResize={resizePropsLayerProps}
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
