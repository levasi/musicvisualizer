<script setup lang="ts">
defineProps<{
  title: string
  subtitle?: string
}>()
</script>

<template>
  <div class="min-h-dvh flex items-center justify-center px-4 py-12 bg-[#050508]">
    <div class="w-full max-w-md panel p-8 border-white/10">
      <NuxtLink to="/" class="inline-block mb-6 font-display text-lg font-bold tracking-tight bg-gradient-to-r from-[#ff2d95] to-[#4d9fff] bg-clip-text text-transparent">
        Cinematic Visualizer
      </NuxtLink>
      <h1 class="text-2xl font-semibold text-white">{{ title }}</h1>
      <p v-if="subtitle" class="mt-1 text-sm text-gray-500">{{ subtitle }}</p>
      <div class="mt-6">
        <slot />
      </div>
    </div>
  </div>
</template>
