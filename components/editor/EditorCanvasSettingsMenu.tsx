'use client'

import { useState } from 'react'
import { Settings } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { cn } from '@/lib/utils'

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
        <Button
          type="button"
          variant="rail"
          size="rail"
          appButton="editor-sidebar-settings"
          aria-label="Canvas settings"
          title="Canvas settings"
          aria-expanded={open}
          aria-pressed={open}
          className={cn('editor-sidebar__settings', className)}
        >
          <Settings aria-hidden />
        </Button>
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
