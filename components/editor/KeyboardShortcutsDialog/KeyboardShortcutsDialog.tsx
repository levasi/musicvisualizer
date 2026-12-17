'use client'

import { Fragment } from 'react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { KEYBOARD_SHORTCUT_GROUPS, isApplePlatform, shortcutKeyLabel } from './keyboardShortcuts'
import { cn } from '@/lib/utils'
import styles from './KeyboardShortcutsDialog.module.scss'

export function KeyboardShortcutsDialog({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  // Only rendered in the browser, after the user opens it, so there is no server markup to match.
  const apple = isApplePlatform()

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={styles.dialog}>
        <DialogHeader>
          <DialogTitle>Keyboard shortcuts</DialogTitle>
          <DialogDescription>These work in the editor.</DialogDescription>
        </DialogHeader>

        <div className={cn(styles.groups, 'ui-scrollbar')} tabIndex={0} role="region" aria-label="Shortcut list">
          {KEYBOARD_SHORTCUT_GROUPS.map((group) => (
            <section key={group.title}>
              <h3 className={styles.title}>{group.title}</h3>
              <dl className={styles.list}>
                {group.shortcuts.map((shortcut) => (
                  <div key={shortcut.label} className={styles.row}>
                    <dt>{shortcut.label}</dt>
                    <dd className={styles.combos}>
                      {shortcut.combos.map((combo, index) => (
                        <Fragment key={combo.join('+')}>
                          {index > 0 ? <span className={styles.separator}>or</span> : null}
                          <span className={styles.combo}>
                            {combo.map((key) => (
                              <kbd key={key} className={styles.key}>
                                {shortcutKeyLabel(key, apple)}
                              </kbd>
                            ))}
                          </span>
                        </Fragment>
                      ))}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  )
}
