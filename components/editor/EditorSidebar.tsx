'use client'

import { useState } from 'react'
import {
  Layers,
  Music,
  Sparkles,
  Wand2,
} from 'lucide-react'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { cn } from '@/lib/utils'
import { appBtn } from '@/utils/appButton'

const SIDEBAR_TABS = [
  {
    id: 'layers' as const,
    icon: Layers,
    label: 'Layers',
    description: 'Stack, order, and edit visual layers',
  },
  {
    id: 'audio' as const,
    icon: Music,
    label: 'Audio',
    description: 'Upload a track or pick a demo song',
  },
  {
    id: 'effects' as const,
    icon: Wand2,
    label: 'Effects',
    description: 'Visual effects — coming soon',
  },
  {
    id: 'elements' as const,
    icon: Sparkles,
    label: 'Elements',
    description: 'Extra elements — coming soon',
  },
]

export type EditorSidebarTab = (typeof SIDEBAR_TABS)[number]['id']

interface EditorSidebarProps {
  children: React.ReactNode
  audioPanel?: React.ReactNode
  tab?: EditorSidebarTab
  onTabChange?: (tab: EditorSidebarTab) => void
}

export function EditorSidebar({
  children,
  audioPanel,
  tab: controlledTab,
  onTabChange,
}: EditorSidebarProps) {
  const [internalTab, setInternalTab] = useState<EditorSidebarTab>('layers')
  const rawTab = controlledTab ?? internalTab
  const tab = SIDEBAR_TABS.some((item) => item.id === rawTab) ? rawTab : 'layers'
  const setTab = onTabChange ?? setInternalTab

  return (
    <aside data-editor-chrome className="editor-sidebar">
      <nav className="editor-sidebar__rail" aria-label="Editor sections">
        {SIDEBAR_TABS.map((item) => {
          const Icon = item.icon
          const active = tab === item.id
          return (
            <Tooltip key={item.id} delayDuration={200}>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  aria-label={item.label}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    appBtn(`editor-sidebar-${item.id}`),
                    'editor-sidebar__tab',
                    active && 'editor-sidebar__tab--active',
                  )}
                  onClick={() => setTab(item.id)}
                >
                  <Icon aria-hidden />
                </button>
              </TooltipTrigger>
              <TooltipContent side="right" sideOffset={8} className="editor-tooltip-stack">
                <strong>{item.label}</strong>
                <span>{item.description}</span>
              </TooltipContent>
            </Tooltip>
          )
        })}
      </nav>

      <div className="editor-sidebar__panel">
        <div className="editor-sidebar__panel-inner">
          {tab === 'layers' ? (
            <div className="editor-sidebar__slot">{children}</div>
          ) : null}
          {tab === 'audio' && audioPanel ? (
            <div className="editor-sidebar__slot">{audioPanel}</div>
          ) : null}
          {tab !== 'layers' && tab !== 'audio' ? (
            <div className="editor-sidebar__placeholder studio-sidebar-scroll">
              <p className="editor-sidebar__placeholder-title">
                {SIDEBAR_TABS.find((t) => t.id === tab)?.label}
              </p>
              <p className="editor-sidebar__placeholder-body">
                More controls for this section are coming soon.
              </p>
            </div>
          ) : null}
        </div>
      </div>
    </aside>
  )
}
