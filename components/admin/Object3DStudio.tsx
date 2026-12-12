'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import CodeMirror from '@uiw/react-codemirror'
import { javascript } from '@codemirror/lang-javascript'
import { oneDark } from '@codemirror/theme-one-dark'
import { Box, Loader2, Plus, Save, Trash2, Upload } from 'lucide-react'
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
import { Object3DPreviewCanvas } from '@/components/admin/Object3DPreviewCanvas'
import { ShaderStudioAudioChrome, useShaderStudioAudio } from '@/components/admin/ShaderStudioAudioChrome'
import { Object3DLayerSettings } from '@/components/visualizer/Object3DLayerSettings'
import { useObject3DTemplates } from '@/lib/hooks/useObject3DTemplates'
import { TEXT3D_FONTS } from '@/utils/text3dFonts'
import { createObject3DLayerFromTemplate } from '@/utils/object3dResolve'
import { createObject3DLayer, type Object3DLayer } from '@/types/layers'
import {
  DEFAULT_OBJECT3D_OPTION_DEFS,
  DEFAULT_OBJECT3D_SCENE_CODE,
  defaultObject3DOptionValues,
  type Object3DOptionDef,
  type Object3DSourceKind,
  type Object3DTemplate,
  type Object3DTemplateData,
} from '@/types/object3dTemplate'
import { cn } from '@/lib/utils'

function blankTemplateData(source: Object3DSourceKind): Object3DTemplateData {
  const optionDefs =
    source === 'code'
      ? [
        { name: 'color', optionType: 'color' as const, label: 'Color', defaultValue: '#66ccff' },
      ]
      : [...DEFAULT_OBJECT3D_OPTION_DEFS]
  return {
    source,
    previewText: 'Your text',
    fontId: 'helvetiker',
    fontWeight: 'regular',
    extrudeDepth: 25,
    bevelEnabled: true,
    bevelSize: 2.5,
    bevelSegments: 3,
    curveSegments: 8,
    shadingStyle: 'soft',
    perspectiveStrength: 0.35,
    sceneCode: source === 'code' ? DEFAULT_OBJECT3D_SCENE_CODE : undefined,
    optionDefs,
    defaultOptionValues: defaultObject3DOptionValues(optionDefs),
    defaultTransform: {
      offsetX: 0,
      offsetY: 0,
      scale: 1,
      rotationX: 0,
      rotationY: 25,
      rotationZ: 0,
      opacity: 1,
    },
  }
}

export function Object3DStudio() {
  const { templates, loaded, reload } = useObject3DTemplates()
  const studioAudio = useShaderStudioAudio()
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [name, setName] = useState('Untitled 3D')
  const [data, setData] = useState<Object3DTemplateData>(() => blankTemplateData('text'))
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [uploading, setUploading] = useState(false)

  const draftTemplate: Object3DTemplate = useMemo(
    () => ({
      id: selectedId ?? '__draft__',
      name,
      data,
      createdBy: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }),
    [data, name, selectedId],
  )

  const [previewLayer, setPreviewLayer] = useState<Object3DLayer>(() =>
    createObject3DLayer({
      templateId: '__draft__',
      optionValues: defaultObject3DOptionValues(DEFAULT_OBJECT3D_OPTION_DEFS),
      text: 'Your text',
    }),
  )

  useEffect(() => {
    setPreviewLayer((prev) => ({
      ...prev,
      templateId: draftTemplate.id,
      optionValues: {
        ...defaultObject3DOptionValues(data.optionDefs),
        ...data.defaultOptionValues,
        ...prev.optionValues,
      },
      text: prev.text ?? data.previewText,
    }))
  }, [data.defaultOptionValues, data.optionDefs, data.previewText, draftTemplate.id])

  const loadTemplate = useCallback((template: Object3DTemplate) => {
    setSelectedId(template.builtin ? null : template.id)
    setName(template.builtin ? `${template.name} copy` : template.name)
    setData({ ...template.data, optionDefs: [...template.data.optionDefs] })
    setPreviewLayer(createObject3DLayerFromTemplate(template))
    setSaveError(null)
  }, [])

  const startNew = useCallback((source: Object3DSourceKind = 'text') => {
    setSelectedId(null)
    setName('Untitled 3D')
    setData(blankTemplateData(source))
    setPreviewLayer(
      createObject3DLayer({
        templateId: '__draft__',
        optionValues: defaultObject3DOptionValues(blankTemplateData(source).optionDefs),
        text: 'Your text',
      }),
    )
    setSaveError(null)
  }, [])

  const save = useCallback(async () => {
    setSaving(true)
    setSaveError(null)
    try {
      const payload = { name: name.trim(), data }
      const res = await fetch(
        selectedId ? `/api/object3d-templates/${selectedId}` : '/api/object3d-templates',
        {
          method: selectedId ? 'PATCH' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        },
      )
      const json = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(json.error || 'Failed to save template')
      await reload()
      if (json.template?.id) {
        setSelectedId(json.template.id)
        setName(json.template.name)
      }
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Failed to save')
    } finally {
      setSaving(false)
    }
  }, [data, name, reload, selectedId])

  const remove = useCallback(async () => {
    if (!selectedId) return
    setDeleting(true)
    setSaveError(null)
    try {
      const res = await fetch(`/api/object3d-templates/${selectedId}`, { method: 'DELETE' })
      if (!res.ok) {
        const json = await res.json().catch(() => ({}))
        throw new Error(json.error || 'Failed to delete')
      }
      await reload()
      startNew()
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Failed to delete')
    } finally {
      setDeleting(false)
    }
  }, [reload, selectedId, startNew])

  const uploadModel = useCallback(async (file: File) => {
    setUploading(true)
    setSaveError(null)
    try {
      const form = new FormData()
      form.set('file', file)
      const res = await fetch('/api/object3d-templates/upload', { method: 'POST', body: form })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(json.error || 'Upload failed')
      setData((prev) => ({
        ...prev,
        source: 'model',
        modelUrl: json.url,
        modelFileName: json.fileName ?? file.name,
      }))
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Upload failed')
    } finally {
      setUploading(false)
    }
  }, [])

  const patchOptionDef = (index: number, patch: Partial<Object3DOptionDef>) => {
    setData((prev) => {
      const optionDefs = prev.optionDefs.map((def, i) => (i === index ? { ...def, ...patch } : def))
      return {
        ...prev,
        optionDefs,
        defaultOptionValues: defaultObject3DOptionValues(optionDefs),
      }
    })
  }

  const editableTemplates = templates.filter((t) => !t.builtin)

  return (
    <div className="studio-3d">
      <div className="studio-3d-grid">
        <Card className="studio-3d-library">
          <div className="studio-3d-library-header">
            <span>Library</span>
            <Button type="button" size="icon-xs" variant="ghost" onClick={() => startNew()}>
              <Plus className="icon-xs" />
            </Button>
          </div>
          <div className="studio-3d-library-list">
            {!loaded ? (
              <p className="studio-3d-list-hint">Loading…</p>
            ) : (
              <ul className="studio-3d-list">
                {templates.map((template) => (
                  <li key={template.id}>
                    <button
                      type="button"
                      className={cn(
                        'studio-3d-list-item',
                        (selectedId === template.id ||
                          (!selectedId && template.builtin && name.startsWith(template.name))) &&
                        'studio-3d-list-item-active',
                      )}
                      onClick={() => loadTemplate(template)}
                    >
                      <Box className="studio-3d-list-icon" />
                      <span className="studio-3d-list-text">
                        <span className="studio-3d-list-name">{template.name}</span>
                        <span className="studio-3d-list-meta">
                          {template.data.source}
                          {template.builtin ? ' · built-in' : ''}
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
                {editableTemplates.length === 0 ? (
                  <p className="studio-3d-list-hint">
                    Create a template to get started. Built-in Default text is always available.
                  </p>
                ) : null}
              </ul>
            )}
          </div>
        </Card>

        <div className="studio-3d-form">
          <div className="studio-3d-form-scroll">
            <div className="form-field">
              <Label>Name</Label>
              <Input value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div className="form-field">
              <Label>Source</Label>
              <Select
                value={data.source}
                onValueChange={(value) => {
                  const source = value as Object3DSourceKind
                  setData((prev) => ({
                    ...blankTemplateData(source),
                    ...prev,
                    source,
                    sceneCode:
                      source === 'code'
                        ? prev.sceneCode || DEFAULT_OBJECT3D_SCENE_CODE
                        : prev.sceneCode,
                    optionDefs:
                      source === 'code' && prev.source !== 'code'
                        ? blankTemplateData('code').optionDefs
                        : prev.optionDefs,
                  }))
                }}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="text">Text</SelectItem>
                  <SelectItem value="model">Model</SelectItem>
                  <SelectItem value="code">Code</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {data.source === 'text' ? (
              <div className="form-grid">
                <div className="form-field form-field-full">
                  <Label>Preview text</Label>
                  <Input
                    value={data.previewText ?? ''}
                    onChange={(e) => setData((prev) => ({ ...prev, previewText: e.target.value }))}
                  />
                </div>
                <div className="form-field">
                  <Label>Font</Label>
                  <Select
                    value={data.fontId ?? 'helvetiker'}
                    onValueChange={(fontId) => setData((prev) => ({ ...prev, fontId }))}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {TEXT3D_FONTS.map((font) => (
                        <SelectItem key={font.id} value={font.id}>
                          {font.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="form-field">
                  <Label>Weight</Label>
                  <Select
                    value={data.fontWeight ?? 'regular'}
                    onValueChange={(fontWeight) =>
                      setData((prev) => ({
                        ...prev,
                        fontWeight: fontWeight === 'bold' ? 'bold' : 'regular',
                      }))
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="regular">Regular</SelectItem>
                      <SelectItem value="bold">Bold</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            ) : null}

            {data.source === 'model' ? (
              <div className="form-field">
                <Label>Model (glTF / GLB)</Label>
                <div className="form-row">
                  <Button asChild type="button" variant="outline" size="sm" disabled={uploading}>
                    <label>
                      <Upload className="icon-xs" />
                      {uploading ? 'Uploading…' : 'Upload'}
                      <input
                        type="file"
                        accept=".glb,.gltf,model/gltf-binary,model/gltf+json"
                        className="sr-only"
                        onChange={(e) => {
                          const file = e.target.files?.[0]
                          e.target.value = ''
                          if (file) void uploadModel(file)
                        }}
                      />
                    </label>
                  </Button>
                  <span className="form-hint">
                    {data.modelFileName || data.modelUrl || 'No model uploaded'}
                  </span>
                </div>
              </div>
            ) : null}

            {data.source === 'code' ? (
              <div className="form-field">
                <Label>Scene code</Label>
                <CodeMirror
                  value={data.sceneCode ?? DEFAULT_OBJECT3D_SCENE_CODE}
                  height="220px"
                  theme={oneDark}
                  extensions={[javascript()]}
                  onChange={(value) => setData((prev) => ({ ...prev, sceneCode: value }))}
                />
              </div>
            ) : null}
          </div>

          <div className="studio-3d-form-fields">
            <div className="form-header">
              <Label>Editable options</Label>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() =>
                  setData((prev) => {
                    const optionDefs = [
                      ...prev.optionDefs,
                      {
                        name: `option${prev.optionDefs.length + 1}`,
                        optionType: 'float' as const,
                        label: `Option ${prev.optionDefs.length + 1}`,
                        defaultValue: 0,
                        min: 0,
                        max: 1,
                        step: 0.01,
                      },
                    ]
                    return {
                      ...prev,
                      optionDefs,
                      defaultOptionValues: defaultObject3DOptionValues(optionDefs),
                    }
                  })
                }
              >
                <Plus className="icon-xs" />
                Add
              </Button>
            </div>
            <div className="form-stack">
              {data.optionDefs.map((def, index) => (
                <div key={`${def.name}-${index}`} className="option-editor">
                  <div className="option-editor-row">
                    <Input
                      value={def.name}
                      onChange={(e) => patchOptionDef(index, { name: e.target.value })}
                      placeholder="name"
                      className="ui-input-sm ui-input-mono"
                    />
                    <Input
                      value={def.label}
                      onChange={(e) => patchOptionDef(index, { label: e.target.value })}
                      placeholder="label"
                    />
                    <Select
                      value={def.optionType}
                      onValueChange={(optionType) =>
                        patchOptionDef(index, {
                          optionType: optionType as Object3DOptionDef['optionType'],
                          defaultValue:
                            optionType === 'boolean'
                              ? false
                              : optionType === 'color'
                                ? '#ffffff'
                                : optionType === 'string'
                                  ? ''
                                  : 0,
                        })
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="float">float</SelectItem>
                        <SelectItem value="color">color</SelectItem>
                        <SelectItem value="boolean">boolean</SelectItem>
                        <SelectItem value="string">string</SelectItem>
                      </SelectContent>
                    </Select>
                    <Button
                      type="button"
                      size="icon-xs"
                      variant="ghost"
                      onClick={() =>
                        setData((prev) => {
                          const optionDefs = prev.optionDefs.filter((_, i) => i !== index)
                          return {
                            ...prev,
                            optionDefs,
                            defaultOptionValues: defaultObject3DOptionValues(optionDefs),
                          }
                        })
                      }
                    >
                      <Trash2 className="icon-xs" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="studio-3d-form-footer">
            <Button
              type="button"
              onClick={() => void save()}
              disabled={saving || !name.trim()}
              aria-busy={saving || undefined}
            >
              {saving ? <Loader2 className="ui-btn-spinner" aria-hidden /> : <Save aria-hidden />}
              {selectedId ? 'Save' : 'Create'}
            </Button>
            {selectedId ? (
              <Button type="button" variant="destructive" onClick={() => void remove()} disabled={deleting}>
                {deleting ? 'Deleting…' : 'Delete'}
              </Button>
            ) : null}
            {saveError ? <span className="form-error">{saveError}</span> : null}
          </div>
        </div>

        <div className="studio-3d-preview">
          <Label className="studio-section-label">Preview</Label>
          <Object3DPreviewCanvas
            layer={previewLayer}
            template={draftTemplate}
            getAudioFrame={studioAudio.getAudioFrame}
          />
        </div>

        <div className="studio-3d-props">
          <Label className="studio-section-label">Layer properties</Label>
          <Object3DLayerSettings
            layer={previewLayer}
            templates={[draftTemplate, ...templates]}
            frequencyBands={studioAudio.frequencyBands}
            layerFieldResetBtnClass="muted-reset-btn"
            studio
            hideTemplateSelect
            onPatch={(partial) => setPreviewLayer((prev) => ({ ...prev, ...partial }))}
            onPatchModulations={(mod) =>
              setPreviewLayer((prev) => ({ ...prev, paramModulations: mod }))
            }
          />
        </div>
      </div>

      <ShaderStudioAudioChrome audio={studioAudio} />
    </div>
  )
}
