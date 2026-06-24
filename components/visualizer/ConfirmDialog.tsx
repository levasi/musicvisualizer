'use client'

import { createPortal } from 'react-dom'
import { useConfirmDialog, useConfirmDialogEscape } from '@/lib/providers/confirm-dialog-provider'

export function ConfirmDialog() {
  const { isOpen, message, title, confirmLabel, cancelLabel, destructive, accept, dismiss } =
    useConfirmDialog()

  useConfirmDialogEscape(isOpen, dismiss)

  if (!isOpen || typeof document === 'undefined') return null

  return createPortal(
    <div
      data-confirm-dialog
      className="confirm-dialog-root fixed inset-0 z-[100] flex items-center justify-center p-4"
      role="presentation"
    >
      <div
        className="absolute inset-0 bg-black/70 backdrop-blur-sm"
        aria-hidden="true"
        onClick={dismiss}
      />

      <div
        className="confirm-dialog panel relative w-full max-w-md border-white/10 shadow-2xl shadow-black/50 p-5"
        role="alertdialog"
        aria-labelledby="confirm-dialog-title"
        aria-describedby="confirm-dialog-message"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="confirm-dialog-title" className="text-base font-semibold text-gray-100">
          {title}
        </h2>
        <p id="confirm-dialog-message" className="mt-3 text-sm text-gray-400 leading-relaxed">
          {message}
        </p>

        <div className="mt-6 flex justify-end gap-2">
          <button type="button" className="btn-ghost" onClick={(e) => { e.stopPropagation(); dismiss() }}>
            {cancelLabel}
          </button>
          <button
            type="button"
            className={
              destructive
                ? 'px-4 py-2 rounded-lg font-medium transition-colors focus:outline-none focus:ring-2 bg-red-600 hover:bg-red-500 text-white focus:ring-red-500/50'
                : 'btn-primary'
            }
            onClick={(e) => { e.stopPropagation(); accept() }}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
