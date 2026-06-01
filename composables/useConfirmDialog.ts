export type ConfirmDialogOptions = {
  title?: string
  confirmLabel?: string
  cancelLabel?: string
  destructive?: boolean
}

type PendingConfirm = {
  message: string
  options: ConfirmDialogOptions
  resolve: (value: boolean) => void
}

export function useConfirmDialog() {
  const pending = useState<PendingConfirm | null>('studio-confirm-dialog', () => null)

  const isOpen = computed(() => pending.value !== null)

  const message = computed(() => pending.value?.message ?? '')
  const title = computed(() => pending.value?.options.title ?? 'Confirm')
  const confirmLabel = computed(() => pending.value?.options.confirmLabel ?? 'OK')
  const cancelLabel = computed(() => pending.value?.options.cancelLabel ?? 'Cancel')
  const destructive = computed(() => pending.value?.options.destructive ?? false)

  function confirm(message: string, options: ConfirmDialogOptions = {}): Promise<boolean> {
    return new Promise((resolve) => {
      pending.value = { message, options, resolve }
    })
  }

  function close(result: boolean) {
    const current = pending.value
    if (!current) return
    pending.value = null
    current.resolve(result)
  }

  return {
    isOpen,
    message,
    title,
    confirmLabel,
    cancelLabel,
    destructive,
    confirm,
    accept: () => close(true),
    dismiss: () => close(false),
  }
}
