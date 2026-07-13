'use client'

import { useCallback, useMemo, useState } from 'react'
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
import { ShaderPreviewCanvas } from '@/components/admin/ShaderPreviewCanvas'
import { cn } from '@/lib/utils'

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

  const previewValues = useMemo(() => defaultShaderUniformValues(uniformDefs), [uniformDefs])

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
    <div className="flex h-full min-h-0 gap-4 p-4">
      <Card className="w-56 shrink-0 overflow-y-auto p-2">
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

      <div className="flex min-w-0 flex-1 flex-col gap-4 overflow-y-auto">
        <div className="flex items-end gap-3">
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
          <p className="text-xs text-destructive">{saveError || uniformNameError || nameError}</p>
        ) : null}

        <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="flex min-h-0 flex-col gap-2">
            <Label className="text-xs uppercase tracking-wider text-muted-foreground">Fragment shader (GLSL ES 3.0)</Label>
            <div className="min-h-0 flex-1 overflow-hidden rounded border border-border">
              <CodeMirror
                value={fragmentShader}
                height="420px"
                theme={oneDark}
                extensions={[cpp()]}
                onChange={(value) => setFragmentShader(value)}
              />
            </div>
            {compileError ? (
              <pre className="max-h-32 overflow-auto whitespace-pre-wrap rounded border border-destructive/40 bg-destructive/10 p-2 text-xs text-destructive">
                {compileError}
              </pre>
            ) : null}
          </div>

          <div className="flex min-h-0 flex-col gap-3">
            <Label className="text-xs uppercase tracking-wider text-muted-foreground">Preview</Label>
            <ShaderPreviewCanvas
              fragmentShader={fragmentShader}
              uniformDefs={uniformDefs}
              uniformValues={previewValues}
              onCompileError={setCompileError}
              className="w-full overflow-hidden rounded border border-border bg-black"
            />

            <div className="flex items-center justify-between">
              <Label className="text-xs uppercase tracking-wider text-muted-foreground">
                Editable properties
              </Label>
              <Button type="button" variant="outline" size="sm" onClick={addUniform} className="gap-1">
                <Plus className="size-3.5" aria-hidden />
                Add uniform
              </Button>
            </div>

            <div className="flex flex-col gap-2 overflow-y-auto">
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
        </div>
      </div>
    </div>
  )
}
