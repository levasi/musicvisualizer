<script setup lang="ts">
/** Parent-page demo showing iframe + postMessage integration */
useHead({ title: 'Embed Parent Demo' })

const iframeRef = ref<HTMLIFrameElement | null>(null)
const preset = ref('bars')

function send(type: string, payload?: Record<string, unknown>) {
  iframeRef.value?.contentWindow?.postMessage(
    { source: 'music-visualizer-parent', type, payload },
    '*',
  )
}
</script>

<template>
  <div class="min-h-screen bg-surface p-8">
    <h1 class="font-display text-2xl font-bold mb-4">iframe Embed Demo</h1>
    <p class="text-gray-500 text-sm mb-6">
      Parent page controlling the visualizer via postMessage
    </p>

    <div class="flex gap-2 mb-4 flex-wrap">
      <button class="btn-primary" @click="send('play')">Play</button>
      <button class="btn-ghost" @click="send('pause')">Pause</button>
      <button class="btn-ghost" @click="send('changePreset', { preset: preset })">
        Apply preset
      </button>
      <select v-model="preset" class="input-field w-auto">
        <option value="circular">circular</option>
        <option value="waveform">waveform</option>
        <option value="bars">bars</option>
        <option value="particles">particles</option>
        <option value="album-pulse">album-pulse</option>
      </select>
    </div>

    <iframe
      ref="iframeRef"
      src="/embed/visualizer?preset=bars&bg=%230a0a0f"
      class="w-full rounded-xl border border-white/10"
      style="height: 480px"
      allow="autoplay"
    />
  </div>
</template>
