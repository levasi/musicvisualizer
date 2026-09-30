'use client'

import { Palette } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useTheme } from '@/lib/providers/theme-provider'
import { ACCOUNT_THEMES, parseAccountThemeId } from '@/utils/accountThemes'
import { appBtn } from '@/utils/appButton'

export function EditorThemeDropdown() {
  const { theme, setTheme } = useTheme()
  const current = ACCOUNT_THEMES.find((entry) => entry.id === theme) ?? ACCOUNT_THEMES[1]!

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          appButton="editor-theme"
          aria-label={`Theme: ${current.name}`}
        >
          <Palette className="editor-header__icon" aria-hidden />
          <span className="editor-header__lg-only">{current.name}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-44">
        <DropdownMenuLabel>Theme</DropdownMenuLabel>
        <DropdownMenuRadioGroup
          value={theme}
          onValueChange={(value) => {
            const next = parseAccountThemeId(value)
            if (next) setTheme(next)
          }}
        >
          {ACCOUNT_THEMES.map((entry) => (
            <DropdownMenuRadioItem
              key={entry.id}
              value={entry.id}
              className={appBtn(`editor-theme-${entry.id}`)}
              aria-label={entry.name}
            >
              <span
                className="auth-nav__theme-swatch"
                style={{ backgroundColor: entry.swatch }}
                aria-hidden
              />
              {entry.name}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
