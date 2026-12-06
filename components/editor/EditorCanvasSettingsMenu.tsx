'use client'

import { useState } from 'react'
import { Settings } from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { cn } from '@/lib/utils'
import { appBtn } from '@/utils/appButton'

interface EditorCanvasSettingsMenuProps {
  children: React.ReactNode
  className?: string
}

/** Mobile sidebar settings — dropdown with canvas tool rails. */
export function EditorCanvasSettingsMenu({
  children,
  className,
}: EditorCanvasSettingsMenuProps) {
  const [open, setOpen] = useState(false)

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label="Canvas settings"
          title="Canvas settings"
          aria-expanded={open}
          className={cn(
            appBtn('editor-sidebar-settings'),
            'editor-sidebar__tab',
            'editor-sidebar__settings',
            open && 'editor-sidebar__tab--active',
            className,
          )}
        >
          <Settings aria-hidden />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        side="bottom"
        align="end"
        sideOffset={8}
        className="editor-sidebar__settings-menu"
        onCloseAutoFocus={(event) => event.preventDefault()}
      >
        {children}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
