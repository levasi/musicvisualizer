<script setup lang="ts">
const { user, loaded, pending, isLoggedIn, logout } = useAuth()
const router = useRouter()

async function onLogout() {
  await logout()
  await router.push('/login')
}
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
    class="flex items-center gap-2"
    role="status"
    aria-label="Signed in"
  >
    <span
      class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border border-emerald-500/40 bg-emerald-500/10 text-[11px] font-medium text-emerald-300"
      :title="user.email"
    >
      <span class="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" aria-hidden="true" />
      <span class="truncate max-w-[120px] sm:max-w-[160px]">
        {{ user.name || user.email }}
      </span>
    </span>
    <button type="button" class="btn-ghost text-sm shrink-0" :disabled="pending" @click="onLogout">
      Sign out
    </button>
  </div>

  <div v-else class="flex items-center gap-2" role="status" aria-label="Not signed in">
    <span class="text-[11px] text-gray-500 hidden sm:inline">Not signed in</span>
    <NuxtLink to="/login" class="btn-ghost text-sm">Sign in</NuxtLink>
    <NuxtLink to="/register" class="btn-primary text-sm px-4">Register</NuxtLink>
  </div>
</template>
