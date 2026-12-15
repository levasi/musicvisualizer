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
} from '@/features/templates/builtinDesignPresets'
import styles from './DesignSystemDialog.module.scss'

interface DesignSystemDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

function TokenPreview() {
  return (
    <div className={styles.preview}>
      <p className="studio-section-label">Live preview</p>
      <div className={styles.previewStack}>
        <p className={styles.previewTextHeading}>Heading font sample</p>
        <p className={styles.previewTextBody}>Sans body text for buttons, labels, and UI copy.</p>
        <p className={styles.previewTextMono}>Mono: const tempo = 128;</p>
      </div>
      <div className={styles.previewButtons}>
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
      <div className={styles.previewCard}>
        <p className={styles.previewCardTitle}>Card surface</p>
        <p className={styles.previewCardText}>Muted helper text on a card background.</p>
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
    <div className={styles.fontRow}>
      <Label htmlFor={`font-${tokenKey}`} className={styles.fontRowLabel}>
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
        <SelectTrigger className="ui-input-sm">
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
          className="ui-input-sm ui-input-mono"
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
    <div className={styles.tokenRow}>
      <Label htmlFor={`token-${tokenKey}`} className={styles.tokenRowLabel}>
        {formatTokenLabel(tokenKey)}
      </Label>
      <div className={styles.tokenRowInputGroup}>
        {showPicker ? (
          <input
            type="color"
            value={colorPickerValue(value)}
            onChange={(e) => onChange(e.target.value)}
            className={styles.tokenRowSwatch}
            aria-label={`${formatTokenLabel(tokenKey)} color`}
          />
        ) : (
          <span
            className={styles.tokenRowPreview}
            style={{ backgroundColor: value.includes('gradient') ? undefined : value }}
            aria-hidden
          />
        )}
        <Input
          id={`token-${tokenKey}`}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="ui-input-sm ui-input-mono"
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
      <DialogContent className={styles.dialog}>
        <DialogHeader className={styles.dialogHeader}>
          <DialogTitle className={styles.dialogTitle}>
            <Palette className={styles.dialogTitleIcon} aria-hidden />
            Design system
          </DialogTitle>
          <DialogDescription>
            Edit CSS design tokens and see changes across the app in real time.
          </DialogDescription>
        </DialogHeader>

        <div className={styles.dialogBody}>
          <aside className={styles.dialogSidebar}>
            <div className={styles.presets}>
              <p className="studio-section-label">Built-in</p>
              <ul className={styles.presetsList}>
                {BUILTIN_DESIGN_PRESETS.map((preset) => (
                  <li key={preset.id} className={styles.presetsItem}>
                    <button
                      type="button"
                      onClick={() => handleLoadPreset(preset)}
                      className={cn(
                        styles.presetsBtn,
                        activePresetId === preset.id && styles.presetsBtnActive,
                      )}
                    >
                      <span className={styles.presetsBtnName}>{preset.name}</span>
                      {preset.description ? (
                        <span className={styles.presetsBtnDesc}>{preset.description}</span>
                      ) : null}
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            <div className={styles.presets}>
              <p className="studio-section-label">Your presets</p>
              <div className={styles.presetsSaveRow}>
                <Input
                  value={presetName}
                  onChange={(e) => setPresetName(e.target.value)}
                  placeholder="Preset name"
                  className="ui-input-sm"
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

            <ul className={styles.presetsList}>
              {sortedPresets.map((preset) => (
                <li key={preset.id} className={styles.presetsItem}>
                  <button
                    type="button"
                    onClick={() => handleLoadPreset(preset)}
                    className={cn(
                      styles.presetsBtn,
                      activePresetId === preset.id && styles.presetsBtnActive,
                    )}
                  >
                    <span className={styles.presetsBtnName}>{preset.name}</span>
                    <span className={styles.presetsBtnDesc}>
                      {new Date(preset.createdAt).toLocaleDateString()}
                    </span>
                  </button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    appButton="design-system-delete-preset"
                    className={styles.presetsDeleteBtn}
                    onClick={() => handleDeletePreset(preset.id)}
                    title={`Delete ${preset.name}`}
                  >
                    <Trash2 className="icon-xs" aria-hidden />
                    <span className="sr-only">Delete preset</span>
                  </Button>
                </li>
              ))}
              {sortedPresets.length === 0 ? (
                <li className={styles.presetsEmpty}>No custom presets saved yet.</li>
              ) : null}
            </ul>
          </aside>

          <div className={styles.dialogMain}>
            <TokenPreview />

            {DESIGN_TOKEN_GROUPS.map((group) => (
              <section key={group.label} className={styles.section}>
                <h3 className="studio-section-label">{group.label}</h3>
                <div className={styles.sectionBody}>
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

        <DialogFooter className={styles.dialogFooter}>
          <Button
            type="button"
            variant="outline"
            appButton="design-system-reset-default"
            onClick={handleResetDefaults}
          >
            <RotateCcw className="icon-xs" aria-hidden />
            Reset to default
          </Button>
          <div className={styles.dialogFooterActions}>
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
