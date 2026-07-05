'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { Palette, RotateCcw, Save, Trash2 } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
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
import {
  ensureGoogleFontLoaded,
  fontOptionsForToken,
  formatFontTokenLabel,
  resolveFontSelectValue,
  type FontTokenKey,
} from '@/utils/designFonts'
import {
  applyDesignTokens,
  clearDesignTokenOverrides,
  colorPickerValue,
  createDesignTokenPreset,
  DEFAULT_DARK_TOKENS,
  DESIGN_TOKEN_GROUPS,
  formatTokenLabel,
  loadDesignTokenPresets,
  loadSavedDesignTokens,
  readComputedDesignTokens,
  saveDesignTokenPresets,
  saveDesignTokens,
  supportsColorPicker,
  type DesignTokenKey,
  type DesignTokenPreset,
  type DesignTokens,
} from '@/utils/designTokens'
import {
  BUILTIN_DESIGN_PRESETS,
  DEFAULT_BUILTIN_PRESET_ID,
  findMatchingBuiltinPresetId,
} from '@/utils/builtinDesignPresets'

interface DesignSystemDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

function TokenPreview() {
  return (
    <div className="rounded-xl border border-border bg-background p-4 space-y-3">
      <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Live preview</p>
      <div className="space-y-1">
        <p className="font-heading text-base font-medium text-foreground">Heading font sample</p>
        <p className="text-sm text-foreground">Sans body text for buttons, labels, and UI copy.</p>
        <p className="font-mono text-xs text-muted-foreground">Mono: const tempo = 128;</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="button" size="sm" appButton="design-system-preview-primary">
          Primary
        </Button>
        <Button type="button" size="sm" variant="outline" appButton="design-system-preview-outline">
          Outline
        </Button>
        <Button type="button" size="sm" variant="secondary" appButton="design-system-preview-secondary">
          Secondary
        </Button>
        <Badge>Badge</Badge>
      </div>
      <div className="rounded-lg border border-border bg-card p-3 space-y-2">
        <p className="text-sm font-medium text-card-foreground">Card surface</p>
        <p className="text-xs text-muted-foreground">Muted helper text on a card background.</p>
        <Input placeholder="Input field" aria-label="Preview input" />
      </div>
    </div>
  )
}

function FontTokenRow({
  tokenKey,
  value,
  onChange,
}: {
  tokenKey: FontTokenKey
  value: string
  onChange: (value: string) => void
}) {
  const options = fontOptionsForToken(tokenKey)
  const selectValue = resolveFontSelectValue(options, value)

  return (
    <div className="space-y-2">
      <Label htmlFor={`font-${tokenKey}`} className="text-xs text-muted-foreground">
        {formatFontTokenLabel(tokenKey)}
      </Label>
      <Select
        value={selectValue}
        onValueChange={(next) => {
          if (next === 'custom') return
          const option = options.find((entry) => entry.id === next)
          if (!option) return
          if (option.googleFontsQuery) ensureGoogleFontLoaded(option.googleFontsQuery)
          onChange(option.family)
        }}
      >
        <SelectTrigger className="h-8 text-xs">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem key={option.id} value={option.id}>
              {option.label}
            </SelectItem>
          ))}
          <SelectItem value="custom">Custom</SelectItem>
        </SelectContent>
      </Select>
      {selectValue === 'custom' || value ? (
        <Input
          id={`font-${tokenKey}`}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder='e.g. "Inter", ui-sans-serif, system-ui, sans-serif'
          className="h-8 text-xs font-mono"
        />
      ) : null}
    </div>
  )
}

function TokenRow({
  tokenKey,
  value,
  onChange,
}: {
  tokenKey: DesignTokenKey
  value: string
  onChange: (value: string) => void
}) {
  const showPicker = supportsColorPicker(value)

  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 items-center">
      <Label htmlFor={`token-${tokenKey}`} className="text-xs capitalize text-muted-foreground truncate">
        {formatTokenLabel(tokenKey)}
      </Label>
      <div className="flex items-center gap-1.5 min-w-0">
        {showPicker ? (
          <input
            type="color"
            value={colorPickerValue(value)}
            onChange={(e) => onChange(e.target.value)}
            className="size-8 shrink-0 cursor-pointer rounded-md border border-input bg-transparent p-0.5"
            aria-label={`${formatTokenLabel(tokenKey)} color`}
          />
        ) : (
          <span
            className="size-8 shrink-0 rounded-md border border-input"
            style={{ backgroundColor: value.includes('gradient') ? undefined : value }}
            aria-hidden
          />
        )}
        <Input
          id={`token-${tokenKey}`}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="h-8 text-xs font-mono"
        />
      </div>
    </div>
  )
}

export function DesignSystemDialog({ open, onOpenChange }: DesignSystemDialogProps) {
  const [draft, setDraft] = useState<DesignTokens>(DEFAULT_DARK_TOKENS)
  const [savedSnapshot, setSavedSnapshot] = useState<DesignTokens | null>(null)
  const [presets, setPresets] = useState<DesignTokenPreset[]>([])
  const [activePresetId, setActivePresetId] = useState<string | null>(DEFAULT_BUILTIN_PRESET_ID)
  const [presetName, setPresetName] = useState('')

  const initialize = useCallback(() => {
    const saved = loadSavedDesignTokens()
    const current = readComputedDesignTokens()
    setSavedSnapshot(saved)
    setDraft(current)
    setPresets(loadDesignTokenPresets())
    setActivePresetId(findMatchingBuiltinPresetId(current) ?? 'custom')
    setPresetName('')
  }, [])

  useEffect(() => {
    if (open) initialize()
  }, [open, initialize])

  useEffect(() => {
    if (!open) return
    applyDesignTokens(draft)
  }, [draft, open])

  const updateToken = useCallback((key: DesignTokenKey, value: string) => {
    setActivePresetId('custom')
    setDraft((prev) => ({ ...prev, [key]: value }))
  }, [])

  const handleCancel = useCallback(() => {
    if (savedSnapshot) {
      applyDesignTokens(savedSnapshot)
    } else {
      clearDesignTokenOverrides()
    }
    onOpenChange(false)
  }, [onOpenChange, savedSnapshot])

  const handleSave = useCallback(() => {
    saveDesignTokens(draft)
    setSavedSnapshot({ ...draft })
    onOpenChange(false)
  }, [draft, onOpenChange])

  const handleLoadPreset = useCallback((preset: DesignTokenPreset) => {
    setActivePresetId(preset.id)
    setDraft({ ...DEFAULT_DARK_TOKENS, ...preset.tokens })
  }, [])

  const handleSavePreset = useCallback(() => {
    const name = presetName.trim()
    if (!name) return

    const preset = createDesignTokenPreset(name, draft)
    const next = [preset, ...presets]
    setPresets(next)
    saveDesignTokenPresets(next)
    setActivePresetId(preset.id)
    setPresetName('')
  }, [draft, presetName, presets])

  const handleDeletePreset = useCallback(
    (id: string) => {
      const next = presets.filter((preset) => preset.id !== id)
      setPresets(next)
      saveDesignTokenPresets(next)
      if (activePresetId === id) setActivePresetId(null)
    },
    [activePresetId, presets],
  )

  const handleResetDefaults = useCallback(() => {
    const defaults = { ...DEFAULT_DARK_TOKENS }
    setActivePresetId(DEFAULT_BUILTIN_PRESET_ID)
    setDraft(defaults)
    clearDesignTokenOverrides()
    applyDesignTokens(defaults)
  }, [])

  const sortedPresets = useMemo(
    () => [...presets].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [presets],
  )

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) handleCancel()
        else onOpenChange(next)
      }}
    >
      <DialogContent className="flex flex-col gap-0 p-0 sm:max-w-5xl max-h-[min(90vh,900px)] overflow-hidden">
        <DialogHeader className="px-4 pt-4 pb-3 border-b border-border shrink-0">
          <DialogTitle className="flex items-center gap-2">
            <Palette className="size-4 text-primary" aria-hidden />
            Design system
          </DialogTitle>
          <DialogDescription>
            Edit CSS design tokens and see changes across the app in real time.
          </DialogDescription>
        </DialogHeader>

        <div className="grid min-h-0 flex-1 lg:grid-cols-[220px_minmax(0,1fr)]">
          <aside className="border-b lg:border-b-0 lg:border-r border-border bg-muted/20 p-4 space-y-4 min-h-0 overflow-y-auto">
            <div className="space-y-2">
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Built-in</p>
              <ul className="space-y-1">
                {BUILTIN_DESIGN_PRESETS.map((preset) => (
                  <li key={preset.id}>
                    <button
                      type="button"
                      onClick={() => handleLoadPreset(preset)}
                      className={cn(
                        'w-full rounded-lg px-2.5 py-2 text-left text-xs transition-colors hover:bg-accent',
                        activePresetId === preset.id && 'bg-accent text-accent-foreground',
                      )}
                    >
                      <span className="block truncate font-medium">{preset.name}</span>
                      {preset.description ? (
                        <span className="block truncate text-[10px] text-muted-foreground">{preset.description}</span>
                      ) : null}
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-2">
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Your presets</p>
              <div className="flex gap-2">
                <Input
                  value={presetName}
                  onChange={(e) => setPresetName(e.target.value)}
                  placeholder="Preset name"
                  className="h-8 text-xs"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleSavePreset()
                  }}
                />
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  appButton="design-system-save-preset"
                  disabled={!presetName.trim()}
                  onClick={handleSavePreset}
                  title="Save preset"
                >
                  <Save className="size-3.5" aria-hidden />
                  <span className="sr-only">Save preset</span>
                </Button>
              </div>
            </div>

            <ul className="space-y-1">
              {sortedPresets.map((preset) => (
                <li key={preset.id} className="group flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => handleLoadPreset(preset)}
                    className={cn(
                      'min-w-0 flex-1 rounded-lg px-2.5 py-2 text-left text-xs transition-colors hover:bg-accent',
                      activePresetId === preset.id && 'bg-accent text-accent-foreground',
                    )}
                  >
                    <span className="block truncate font-medium">{preset.name}</span>
                    <span className="block truncate text-[10px] text-muted-foreground">
                      {new Date(preset.createdAt).toLocaleDateString()}
                    </span>
                  </button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    appButton="design-system-delete-preset"
                    className="shrink-0 opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
                    onClick={() => handleDeletePreset(preset.id)}
                    title={`Delete ${preset.name}`}
                  >
                    <Trash2 className="size-3.5" aria-hidden />
                    <span className="sr-only">Delete preset</span>
                  </Button>
                </li>
              ))}
              {sortedPresets.length === 0 ? (
                <li className="px-2.5 py-2 text-[11px] text-muted-foreground">No custom presets saved yet.</li>
              ) : null}
            </ul>
          </aside>

          <div className="min-h-0 overflow-y-auto p-4 space-y-4">
            <TokenPreview />

            {DESIGN_TOKEN_GROUPS.map((group) => (
              <section key={group.label} className="space-y-2">
                <h3 className="text-[10px] uppercase tracking-wider text-muted-foreground">{group.label}</h3>
                <div className="rounded-xl border border-border bg-card/40 p-3 space-y-2">
                  {group.label === 'Typography'
                    ? group.tokens.map((tokenKey) => (
                        <FontTokenRow
                          key={tokenKey}
                          tokenKey={tokenKey as FontTokenKey}
                          value={draft[tokenKey]}
                          onChange={(value) => updateToken(tokenKey, value)}
                        />
                      ))
                    : group.tokens.map((tokenKey) => (
                        <TokenRow
                          key={tokenKey}
                          tokenKey={tokenKey}
                          value={draft[tokenKey]}
                          onChange={(value) => updateToken(tokenKey, value)}
                        />
                      ))}
                </div>
              </section>
            ))}
          </div>
        </div>

        <DialogFooter className="shrink-0 px-4 py-3 border-t border-border bg-muted/30 sm:justify-between">
          <Button
            type="button"
            variant="outline"
            appButton="design-system-reset-default"
            onClick={handleResetDefaults}
          >
            <RotateCcw className="size-3.5" aria-hidden />
            Reset to default
          </Button>
          <div className="flex flex-col-reverse gap-2 sm:flex-row">
            <Button type="button" variant="outline" appButton="design-system-cancel" onClick={handleCancel}>
              Cancel
            </Button>
            <Button type="button" appButton="design-system-save" onClick={handleSave}>
              Save
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
