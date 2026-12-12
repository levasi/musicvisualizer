'use client'

import type { ComponentProps, ReactNode } from 'react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { LayerTypeCard } from '@/components/visualizer/LayerTypeCard/LayerTypeCard'
import styles from './PresetPickerDialog.module.scss'

interface PresetPickerDialogProps<T extends { id: string; name: string }> {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: ReactNode
  description: ReactNode
  /** Shown instead of the grid when `items` is empty. */
  emptyMessage: ReactNode
  icon: ComponentProps<typeof LayerTypeCard>['icon']
  items: T[]
  /** Helper line under each item's name. */
  describeItem: (item: T) => ReactNode
  onSelect: (item: T) => void
}

/** Dialog listing library presets (shaders, 3D templates) as layer-type cards. */
export function PresetPickerDialog<T extends { id: string; name: string }>({
  open,
  onOpenChange,
  title,
  description,
  emptyMessage,
  icon,
  items,
  describeItem,
  onSelect,
}: PresetPickerDialogProps<T>) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={styles.dialog}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {items.length === 0 ? (
          <p className={styles.empty}>{emptyMessage}</p>
        ) : (
          <div className={styles.grid}>
            {items.map((item) => (
              <LayerTypeCard
                key={item.id}
                icon={icon}
                name={item.name}
                description={describeItem(item)}
                onClick={() => onSelect(item)}
              />
            ))}
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
