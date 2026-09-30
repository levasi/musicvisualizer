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
    <div className="design-preview">
      <p className="studio-section-label">Live preview</p>
      <div className="design-preview__stack">
        <p className="design-preview__text--heading">Heading font sample</p>
        <p className="design-preview__text--body">Sans body text for buttons, labels, and UI copy.</p>
        <p className="design-preview__text--mono">Mono: const tempo = 128;</p>
      </div>
      <div className="design-preview__buttons">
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
      <div className="design-preview__card">
        <p className="design-preview__card-title">Card surface</p>
        <p className="design-preview__card-text">Muted helper text on a card background.</p>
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
    <div className="design-font-row">
      <Label htmlFor={`font-${tokenKey}`} className="design-font-row__label">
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
        <SelectTrigger className="design-input--sm">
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
          className="design-input--sm design-input--mono"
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
    <div className="design-token-row">
      <Label htmlFor={`token-${tokenKey}`} className="design-token-row__label">
        {formatTokenLabel(tokenKey)}
      </Label>
      <div className="design-token-row__input-group">
        {showPicker ? (
          <input
            type="color"
            value={colorPickerValue(value)}
            onChange={(e) => onChange(e.target.value)}
            className="design-token-row__swatch"
            aria-label={`${formatTokenLabel(tokenKey)} color`}
          />
        ) : (
          <span
            className="design-token-row__preview"
            style={{ backgroundColor: value.includes('gradient') ? undefined : value }}
            aria-hidden
          />
        )}
        <Input
          id={`token-${tokenKey}`}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="design-input--sm design-input--mono"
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
      <DialogContent className="design-dialog">
        <DialogHeader className="design-dialog__header">
          <DialogTitle className="design-dialog__title">
            <Palette className="design-dialog__title-icon" aria-hidden />
            Design system
          </DialogTitle>
          <DialogDescription>
            Edit CSS design tokens and see changes across the app in real time.
          </DialogDescription>
        </DialogHeader>

        <div className="design-dialog__body">
          <aside className="design-dialog__sidebar">
            <div className="design-presets">
              <p className="studio-section-label">Built-in</p>
              <ul className="design-presets__list">
                {BUILTIN_DESIGN_PRESETS.map((preset) => (
                  <li key={preset.id} className="design-presets__item">
                    <button
                      type="button"
                      onClick={() => handleLoadPreset(preset)}
                      className={cn(
                        'design-presets__btn',
                        activePresetId === preset.id && 'design-presets__btn--active',
                      )}
                    >
                      <span className="design-presets__btn-name">{preset.name}</span>
                      {preset.description ? (
                        <span className="design-presets__btn-desc">{preset.description}</span>
                      ) : null}
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            <div className="design-presets">
              <p className="studio-section-label">Your presets</p>
              <div className="design-presets__save-row">
                <Input
                  value={presetName}
                  onChange={(e) => setPresetName(e.target.value)}
                  placeholder="Preset name"
                  className="design-input--sm"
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
                  <Save className="icon-xs" aria-hidden />
                  <span className="sr-only">Save preset</span>
                </Button>
              </div>
            </div>

            <ul className="design-presets__list">
              {sortedPresets.map((preset) => (
                <li key={preset.id} className="design-presets__item group">
                  <button
                    type="button"
                    onClick={() => handleLoadPreset(preset)}
                    className={cn(
                      'design-presets__btn',
                      activePresetId === preset.id && 'design-presets__btn--active',
                    )}
                  >
                    <span className="design-presets__btn-name">{preset.name}</span>
                    <span className="design-presets__btn-desc">
                      {new Date(preset.createdAt).toLocaleDateString()}
                    </span>
                  </button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    appButton="design-system-delete-preset"
                    className="design-presets__delete-btn"
                    onClick={() => handleDeletePreset(preset.id)}
                    title={`Delete ${preset.name}`}
                  >
                    <Trash2 className="icon-xs" aria-hidden />
                    <span className="sr-only">Delete preset</span>
                  </Button>
                </li>
              ))}
              {sortedPresets.length === 0 ? (
                <li className="design-presets__empty">No custom presets saved yet.</li>
              ) : null}
            </ul>
          </aside>

          <div className="design-dialog__main">
            <TokenPreview />

            {DESIGN_TOKEN_GROUPS.map((group) => (
              <section key={group.label} className="design-section">
                <h3 className="studio-section-label">{group.label}</h3>
                <div className="design-section__body">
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

        <DialogFooter className="design-dialog__footer">
          <Button
            type="button"
            variant="outline"
            appButton="design-system-reset-default"
            onClick={handleResetDefaults}
          >
            <RotateCcw className="icon-xs" aria-hidden />
            Reset to default
          </Button>
          <div className="design-dialog__footer-actions">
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
