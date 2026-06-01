<script setup lang="ts">
const { user, loaded, pending, isLoggedIn, logout } = useAuth()
const router = useRouter()

const open = ref(false)
const menuRef = ref<HTMLElement | null>(null)

function toggleMenu() {
  open.value = !open.value
}

function closeMenu() {
  open.value = false
}

async function onLogout() {
  closeMenu()
  await logout()
  await router.push('/login')
}

onMounted(() => {
  const onDocClick = (e: MouseEvent) => {
    const el = menuRef.value
    if (!el || el.contains(e.target as Node)) return
    closeMenu()
  }
  document.addEventListener('click', onDocClick)
  onUnmounted(() => document.removeEventListener('click', onDocClick))
})
</script>

<template>
  <div
    v-if="!loaded"
    class="flex items-center gap-2 text-xs text-gray-500"
    aria-live="polite"
    aria-busy="true"
  >
    <span class="inline-block w-1.5 h-1.5 rounded-full bg-gray-500 animate-pulse" aria-hidden="true" />
    Checking account…
  </div>

  <div
    v-else-if="isLoggedIn && user"
    ref="menuRef"
    class="relative shrink-0"
    role="status"
    aria-label="Signed in"
  >
    <button
      type="button"
      class="inline-flex items-center gap-1.5 px-2 py-1 rounded-full border border-emerald-500/40 bg-emerald-500/10 text-[11px] font-medium text-emerald-300 hover:bg-emerald-500/15 hover:border-emerald-500/55 transition-colors max-w-[min(100vw-8rem,200px)]"
      :title="user.email"
      aria-haspopup="menu"
      :aria-expanded="open"
      @click.stop="toggleMenu"
    >
      <span class="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" aria-hidden="true" />
      <span class="truncate">
        {{ user.name || user.email }}
      </span>
      <svg
        class="w-3 h-3 shrink-0 text-emerald-400/80 transition-transform"
        :class="{ 'rotate-180': open }"
        viewBox="0 0 20 20"
        fill="currentColor"
        aria-hidden="true"
      >
        <path fill-rule="evenodd" d="M5.23 7.21a.75.75 0 0 1 1.06.02L10 11.168l3.71-3.94a.75.75 0 1 1 1.08 1.04l-4.25 4.5a.75.75 0 0 1-1.08 0l-4.25-4.5a.75.75 0 0 1 .02-1.06Z" clip-rule="evenodd" />
      </svg>
    </button>

    <div
      v-if="open"
      class="absolute right-0 top-full mt-2 z-50 min-w-[12rem] rounded-xl border border-white/10 bg-[#0c0c10] shadow-xl overflow-hidden"
      role="menu"
      @click.stop
    >
      <div class="px-3 py-2.5 border-b border-white/5">
        <p v-if="user.name" class="text-sm text-gray-200 truncate">
          {{ user.name }}
        </p>
        <p class="text-[11px] text-gray-500 truncate" :class="user.name ? 'mt-0.5' : ''">
          {{ user.email }}
        </p>
      </div>
      <div class="p-1">
        <button
          type="button"
          role="menuitem"
          class="w-full text-left px-3 py-2 text-sm text-gray-300 rounded-lg hover:bg-white/5 hover:text-white transition-colors disabled:opacity-50"
          :disabled="pending"
          @click="onLogout"
        >
          Sign out
        </button>
      </div>
    </div>
  </div>

  <div v-else class="flex items-center gap-2" role="status" aria-label="Not signed in">
    <span class="text-[11px] text-gray-500 hidden sm:inline">Not signed in</span>
    <NuxtLink to="/login" class="btn-ghost text-sm">Sign in</NuxtLink>
    <NuxtLink to="/register" class="btn-primary text-sm px-4">Register</NuxtLink>
  </div>
</template>
