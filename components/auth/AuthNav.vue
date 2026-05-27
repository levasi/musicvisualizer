<script setup lang="ts">
const { user, loaded, pending, isLoggedIn, logout } = useAuth()
const router = useRouter()

async function onLogout() {
  await logout()
  await router.push('/login')
}
</script>

<template>
  <div v-if="!loaded" class="text-xs text-gray-500">…</div>
  <div v-else-if="isLoggedIn && user" class="flex items-center gap-2">
    <span class="hidden sm:inline text-xs text-gray-400 truncate max-w-[140px]" :title="user.email">
      {{ user.name || user.email }}
    </span>
    <button type="button" class="btn-ghost text-sm" :disabled="pending" @click="onLogout">
      Sign out
    </button>
  </div>
  <div v-else class="flex items-center gap-2">
    <NuxtLink to="/login" class="btn-ghost text-sm">Sign in</NuxtLink>
    <NuxtLink to="/register" class="btn-primary text-sm px-4">Register</NuxtLink>
  </div>
</template>
