<script setup lang="ts">
definePageMeta({
  layout: false,
})

useHead({ title: 'Sign in — Music Visualizer' })

const route = useRoute()
const router = useRouter()
const { login, pending, isLoggedIn, loaded } = useAuth()

const email = ref('')
const password = ref('')
const error = ref<string | null>(null)

watch(
  () => loaded.value && isLoggedIn.value,
  (signedIn) => {
    if (signedIn) {
      const redirect = typeof route.query.redirect === 'string' ? route.query.redirect : '/'
      router.replace(redirect)
    }
  },
  { immediate: true },
)

async function onSubmit() {
  error.value = null
  try {
    await login({ email: email.value, password: password.value })
    const redirect = typeof route.query.redirect === 'string' ? route.query.redirect : '/'
    await router.push(redirect)
  } catch (err: unknown) {
    const data = err as { data?: { statusMessage?: string }; statusMessage?: string }
    error.value = data.data?.statusMessage ?? data.statusMessage ?? 'Sign in failed'
  }
}
</script>

<template>
  <AuthFormCard title="Sign in" subtitle="Access your studio and saved work.">
    <form class="flex flex-col gap-4" @submit.prevent="onSubmit">
      <label class="flex flex-col gap-1 text-sm text-gray-400">
        Email
        <input v-model="email" type="email" autocomplete="email" required class="input-field" placeholder="you@example.com">
      </label>

      <label class="flex flex-col gap-1 text-sm text-gray-400">
        Password
        <input v-model="password" type="password" autocomplete="current-password" required class="input-field">
      </label>

      <p v-if="error" class="text-sm text-red-400">{{ error }}</p>

      <button type="submit" class="btn-primary w-full" :disabled="pending">
        {{ pending ? 'Signing in…' : 'Sign in' }}
      </button>

      <p class="text-center text-sm text-gray-500">
        No account?
        <NuxtLink to="/register" class="text-accent-glow hover:text-white">Create one</NuxtLink>
      </p>
    </form>
  </AuthFormCard>
</template>
