<script setup lang="ts">
const ACCEPTED = ['audio/mpeg', 'audio/wav', 'audio/ogg', 'audio/mp3', 'audio/x-wav']
const ACCEPTED_EXT = '.mp3,.wav,.ogg'

const emit = defineEmits<{
  select: [file: File]
}>()

const props = withDefaults(defineProps<{
  compact?: boolean
}>(), {
  compact: false,
})

const isDragging = ref(false)
const error = ref<string | null>(null)
const fileInput = ref<HTMLInputElement | null>(null)

function validateFile(file: File): boolean {
  const ext = file.name.split('.').pop()?.toLowerCase()
  const validExt = ['mp3', 'wav', 'ogg'].includes(ext ?? '')
  const validType = ACCEPTED.some(t => file.type.includes(t.split('/')[1] ?? '') || file.type === t)
  if (!validExt && !validType) {
    error.value = 'Please upload MP3, WAV, or OGG files only.'
    return false
  }
  error.value = null
  return true
}

function handleFiles(files: FileList | null) {
  if (!files?.length) return
  const file = files[0]!
  if (validateFile(file)) emit('select', file)
}

function onDrop(e: DragEvent) {
  e.preventDefault()
  isDragging.value = false
  handleFiles(e.dataTransfer?.files ?? null)
}

function onDragOver(e: DragEvent) {
  e.preventDefault()
  isDragging.value = true
}

function onDragLeave() {
  isDragging.value = false
}

function openPicker() {
  fileInput.value?.click()
}
</script>

<template>
  <div
    class="relative border-2 border-dashed rounded-xl text-center transition-colors cursor-pointer"
    :class="[
      props.compact ? 'p-3' : 'p-6',
      isDragging ? 'border-accent bg-accent/10' : 'border-white/15 hover:border-accent/50 hover:bg-white/5',
    ]"
    @click="openPicker"
    @drop="onDrop"
    @dragover="onDragOver"
    @dragleave="onDragLeave"
  >
    <input
      ref="fileInput"
      type="file"
      :accept="ACCEPTED_EXT"
      class="hidden"
      @change="handleFiles(($event.target as HTMLInputElement).files)"
    />

    <div class="flex flex-col items-center gap-2">
      <svg
        class="text-accent-glow opacity-80"
        :class="props.compact ? 'w-7 h-7' : 'w-10 h-10'"
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
      >
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zM9 10l12-3" />
      </svg>
      <p class="font-medium text-gray-200" :class="props.compact ? 'text-xs' : 'text-sm'">
        Drop audio here or click to upload
      </p>
      <p class="text-gray-500" :class="props.compact ? 'text-[10px]' : 'text-xs'">MP3, WAV, OGG</p>
    </div>

    <p v-if="error" class="mt-2 text-xs text-red-400">{{ error }}</p>
  </div>
</template>
