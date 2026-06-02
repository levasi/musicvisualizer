<script setup lang="ts">
const props = withDefaults(defineProps<{
  modelValue: number
  min?: number | string
  max?: number | string
  step?: number | string
  format?: (value: number) => string
  inputClass?: string
}>(), {
  min: 0,
  max: 1,
  step: 0.01,
  inputClass: 'w-full accent-[#ff2d95]',
})

const emit = defineEmits<{
  'update:modelValue': [value: number]
}>()

const wrapRef = ref<HTMLElement | null>(null)
const tooltipRef = ref<HTMLElement | null>(null)
const tooltipLeftPx = ref(0)

const minValue = computed(() => Number(props.min))
const maxValue = computed(() => Number(props.max))
const stepValue = computed(() => Number(props.step))

const thumbPercent = computed(() => {
  const range = maxValue.value - minValue.value
  if (range <= 0) return 0
  return Math.max(0, Math.min(100, ((props.modelValue - minValue.value) / range) * 100))
})

const formattedValue = computed(() => {
  if (props.format) return props.format(props.modelValue)
  const step = stepValue.value
  if (step >= 1) return String(Math.round(props.modelValue))
  const stepText = String(step)
  const decimals = stepText.includes('.') ? stepText.split('.')[1]?.length ?? 2 : 0
  return props.modelValue.toFixed(decimals)
})

const isHovering = ref(false)
const isDragging = ref(false)

const showTooltip = computed(() => isHovering.value || isDragging.value)

function updateTooltipPosition() {
  const wrap = wrapRef.value
  const tooltip = tooltipRef.value
  if (!wrap || !tooltip) return

  const trackWidth = wrap.clientWidth
  const tooltipWidth = tooltip.offsetWidth
  if (trackWidth <= 0 || tooltipWidth <= 0) return

  const idealCenter = (thumbPercent.value / 100) * trackWidth
  const half = tooltipWidth / 2
  tooltipLeftPx.value = Math.max(half, Math.min(trackWidth - half, idealCenter))
}

function onInput(event: Event) {
  emit('update:modelValue', Number((event.target as HTMLInputElement).value))
}

function onPointerDown() {
  isDragging.value = true
  window.addEventListener('pointerup', onPointerUp)
  window.addEventListener('pointercancel', onPointerUp)
}

function onPointerUp() {
  isDragging.value = false
  window.removeEventListener('pointerup', onPointerUp)
  window.removeEventListener('pointercancel', onPointerUp)
}

watch([showTooltip, thumbPercent, formattedValue], () => {
  if (!showTooltip.value) return
  nextTick(updateTooltipPosition)
})

onMounted(() => {
  const wrap = wrapRef.value
  if (!wrap) return
  const ro = new ResizeObserver(() => {
    if (showTooltip.value) updateTooltipPosition()
  })
  ro.observe(wrap)
  onUnmounted(() => ro.disconnect())
})

onUnmounted(() => {
  window.removeEventListener('pointerup', onPointerUp)
  window.removeEventListener('pointercancel', onPointerUp)
})
</script>

<template>
  <div
    ref="wrapRef"
    class="range-tooltip-wrap relative"
    @mouseenter="isHovering = true"
    @mouseleave="isHovering = false"
  >
    <div
      v-show="showTooltip"
      ref="tooltipRef"
      class="range-tooltip pointer-events-none absolute bottom-full z-10 mb-2.5 px-1.5 py-0.5 rounded border border-white/25 bg-[#14141a]/95 text-[10px] font-medium text-gray-200 tabular-nums shadow-md -translate-x-1/2 whitespace-nowrap"
      :style="{ left: `${tooltipLeftPx}px` }"
    >
      {{ formattedValue }}
    </div>
    <input
      type="range"
      :class="inputClass"
      :min="minValue"
      :max="maxValue"
      :step="stepValue"
      :value="modelValue"
      @input="onInput"
      @pointerdown="onPointerDown"
    >
  </div>
</template>
