'use client'

import { Hand, MousePointer2, Square } from 'lucide-react'
import { cn } from '@/lib/utils'
import { appBtn } from '@/utils/appButton'

export function EditorCanvasTools() {
  return (
    <div
      className="absolute top-3 left-3 z-30 flex flex-col gap-1 p-1 rounded-xl border border-white/10 bg-[#141418]/90 backdrop-blur-md shadow-xl"
      aria-hidden
    >
      <button
        type="button"
        className={cn(
          appBtn('editor-canvas-select'),
          'flex size-8 items-center justify-center rounded-lg',
          'bg-primary/30 text-primary-foreground',
        )}
        title="Select"
      >
        <MousePointer2 className="size-4" />
      </button>
      <button
        type="button"
        className={cn(
          appBtn('editor-canvas-pan'),
          'flex size-8 items-center justify-center rounded-lg text-white/45 hover:text-white/80 hover:bg-white/5',
        )}
        title="Pan"
      >
        <Hand className="size-4" />
      </button>
      <button
        type="button"
        className={cn(
          appBtn('editor-canvas-frame'),
          'flex size-8 items-center justify-center rounded-lg text-white/45 hover:text-white/80 hover:bg-white/5',
        )}
        title="Frame"
      >
        <Square className="size-4" />
      </button>
    </div>
  )
}
