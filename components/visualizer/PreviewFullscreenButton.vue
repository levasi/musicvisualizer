<script setup lang="ts">
defineProps<{
  isFullscreen: boolean
  disabled?: boolean
}>()

const emit = defineEmits<{
  toggle: []
}>()
</script>

<template>
  <button
    type="button"
    class="preview-fs-btn"
    :disabled="disabled"
    :title="isFullscreen ? 'Exit fullscreen (F)' : 'Fullscreen preview (F)'"
    :aria-label="isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'"
    @click="emit('toggle')"
  >
    <svg v-if="!isFullscreen" class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5v-4m0 4h-4m4 0l-5-5" />
    </svg>
    <svg v-else class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 20H4v-5M4 4v5h5M15 4h5v5M20 20h-5v-5" />
    </svg>
    <span class="hidden sm:inline">{{ isFullscreen ? 'Exit' : 'Fullscreen' }}</span>
  </button>
</template>

<style scoped>
.preview-fs-btn {
  @apply inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium
    bg-black/50 text-white/90 border border-white/15 backdrop-blur-md
    hover:bg-white/15 hover:border-white/25 transition-colors
    disabled:opacity-40 disabled:pointer-events-none;
}
</style>
