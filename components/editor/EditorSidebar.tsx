'use client'

import { useState } from 'react'
import {
  Layers,
  Music,
  Sparkles,
  Wand2,
} from 'lucide-react'
import { EditorCanvasSettingsMenu } from '@/components/editor/EditorCanvasSettingsMenu'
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
  /** Canvas left/right tool rails rendered inside the mobile settings menu. */
  canvasTools?: React.ReactNode
  tab?: EditorSidebarTab
  onTabChange?: (tab: EditorSidebarTab) => void
  panelOpen?: boolean
  onPanelOpenChange?: (open: boolean) => void
}

export function EditorSidebar({
  children,
  audioPanel,
  canvasTools,
  tab: controlledTab,
  onTabChange,
  panelOpen: controlledPanelOpen,
  onPanelOpenChange,
}: EditorSidebarProps) {
  const [internalTab, setInternalTab] = useState<EditorSidebarTab>('layers')
  const [internalPanelOpen, setInternalPanelOpen] = useState(true)
  const rawTab = controlledTab ?? internalTab
  const tab = SIDEBAR_TABS.some((item) => item.id === rawTab) ? rawTab : 'layers'
  const setTab = onTabChange ?? setInternalTab
  const panelOpen = controlledPanelOpen ?? internalPanelOpen
  const setPanelOpen = onPanelOpenChange ?? setInternalPanelOpen

  const handleTabClick = (id: EditorSidebarTab) => {
    if (panelOpen && tab === id) {
      setPanelOpen(false)
      return
    }
    setTab(id)
    setPanelOpen(true)
  }

  return (
    <aside
      data-editor-chrome
      className={cn('editor-sidebar', !panelOpen && 'editor-sidebar--collapsed')}
    >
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
                  aria-current={active && panelOpen ? 'page' : undefined}
                  aria-expanded={panelOpen && tab === item.id}
                  className={cn(
                    appBtn(`editor-sidebar-${item.id}`),
                    'editor-sidebar__tab',
                    active && 'editor-sidebar__tab--active',
                  )}
                  onClick={() => handleTabClick(item.id)}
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

        {canvasTools ? (
          <EditorCanvasSettingsMenu className="editor-sidebar__settings--mobile-only">
            {canvasTools}
          </EditorCanvasSettingsMenu>
        ) : null}
      </nav>

      <div
        id="editor-sidebar-panel"
        className="editor-sidebar__panel"
        aria-hidden={!panelOpen}
      >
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
