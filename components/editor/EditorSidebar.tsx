'use client'

import { useState } from 'react'
import {
  AudioLines,
  Layers,
  Music,
  Sparkles,
  Wand2,
} from 'lucide-react'
import { EditorCanvasSettingsMenu } from '@/components/editor/EditorCanvasSettingsMenu'
import { EditorRail } from '@/components/editor/EditorRail/EditorRail'
import { EditorStackedTooltip } from '@/components/editor/EditorStackedTooltip'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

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
    id: 'bands' as const,
    icon: AudioLines,
    label: 'Frequency bands',
    description: 'Tune the bands that drive audio reactions',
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
  bandsPanel?: React.ReactNode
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
  bandsPanel,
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
      className={cn('editor-sidebar', !panelOpen && 'editor-sidebar-collapsed')}
    >
      <EditorRail side="start" divider={panelOpen} aria-label="Editor sections">
        {SIDEBAR_TABS.map((item) => {
          const Icon = item.icon
          const active = tab === item.id
          return (
            <EditorStackedTooltip
              key={item.id}
              side="right"
              label={item.label}
              description={item.description}
            >
              <Button
                type="button"
                variant="rail"
                size="rail"
                appButton={`editor-sidebar-${item.id}`}
                aria-label={item.label}
                aria-current={active && panelOpen ? 'page' : undefined}
                aria-expanded={panelOpen && tab === item.id}
                aria-pressed={active}
                onClick={() => handleTabClick(item.id)}
              >
                <Icon aria-hidden />
              </Button>
            </EditorStackedTooltip>
          )
        })}

        {canvasTools ? (
          <EditorCanvasSettingsMenu className="editor-sidebar-settings-mobile-only">
            {canvasTools}
          </EditorCanvasSettingsMenu>
        ) : null}
      </EditorRail>

      <div
        id="editor-sidebar-panel"
        className="editor-sidebar-panel"
        aria-hidden={!panelOpen}
      >
        <div className="editor-sidebar-panel-inner">
          {tab === 'layers' ? (
            <div className="editor-sidebar-slot">{children}</div>
          ) : null}
          {tab === 'audio' && audioPanel ? (
            <div className="editor-sidebar-slot">{audioPanel}</div>
          ) : null}
          {tab === 'bands' && bandsPanel ? (
            <div className="editor-sidebar-slot">{bandsPanel}</div>
          ) : null}
          {tab !== 'layers' && tab !== 'audio' && tab !== 'bands' ? (
            <div className="editor-sidebar-placeholder studio-sidebar-scroll">
              <p className="editor-sidebar-placeholder-title">
                {SIDEBAR_TABS.find((t) => t.id === tab)?.label}
              </p>
              <p className="editor-sidebar-placeholder-body">
                More controls for this section are coming soon.
              </p>
            </div>
          ) : null}
        </div>
      </div>
    </aside>
  )
}
