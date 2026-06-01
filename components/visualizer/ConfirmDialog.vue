<script setup lang="ts">
const {
  isOpen,
  message,
  title,
  confirmLabel,
  cancelLabel,
  destructive,
  accept,
  dismiss,
} = useConfirmDialog()

function onBackdropClick() {
  dismiss()
}

watch(isOpen, (open) => {
  if (!open) return
  const onKeydown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') dismiss()
  }
  document.addEventListener('keydown', onKeydown)
  return () => document.removeEventListener('keydown', onKeydown)
}, { flush: 'post' })
</script>

<template>
  <Teleport to="body">
    <div
      v-if="isOpen"
      data-confirm-dialog
      class="confirm-dialog-root fixed inset-0 z-[100] flex items-center justify-center p-4"
      role="presentation"
    >
      <div
        class="absolute inset-0 bg-black/70 backdrop-blur-sm"
        aria-hidden="true"
        @click="onBackdropClick"
      />

      <div
        class="confirm-dialog panel relative w-full max-w-md border-white/10 shadow-2xl shadow-black/50"
        role="alertdialog"
        :aria-labelledby="'confirm-dialog-title'"
        :aria-describedby="'confirm-dialog-message'"
        aria-modal="true"
        @click.stop
      >
        <h2 id="confirm-dialog-title" class="text-base font-semibold text-gray-100">
          {{ title }}
        </h2>
        <p id="confirm-dialog-message" class="mt-3 text-sm text-gray-400 leading-relaxed">
          {{ message }}
        </p>

        <div class="mt-6 flex justify-end gap-2">
          <button type="button" class="btn-ghost" @click.stop="dismiss">
            {{ cancelLabel }}
          </button>
          <button
            type="button"
            class="px-4 py-2 rounded-lg font-medium transition-colors focus:outline-none focus:ring-2"
            :class="destructive
              ? 'bg-red-600 hover:bg-red-500 text-white focus:ring-red-500/50'
              : 'btn-primary'"
            @click.stop="accept"
          >
            {{ confirmLabel }}
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.confirm-dialog {
  padding: 1.25rem 1.5rem;
}
</style>
