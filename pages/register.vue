<script setup lang="ts">
definePageMeta({
  layout: false,
})

useHead({ title: 'Register — Music Visualizer' })

const router = useRouter()
const { register, pending, isLoggedIn, loaded } = useAuth()

const name = ref('')
const email = ref('')
const password = ref('')
const confirmPassword = ref('')
const error = ref<string | null>(null)

watch(
  () => loaded.value && isLoggedIn.value,
  (signedIn) => {
    if (signedIn) router.replace('/')
  },
  { immediate: true },
)

async function onSubmit() {
  error.value = null

  if (password.value !== confirmPassword.value) {
    error.value = 'Passwords do not match'
    return
  }

  try {
    await register({
      email: email.value,
      password: password.value,
      name: name.value.trim() || undefined,
    })
    await router.push('/')
  } catch (err: unknown) {
    const data = err as { data?: { statusMessage?: string }; statusMessage?: string }
    error.value = data.data?.statusMessage ?? data.statusMessage ?? 'Registration failed'
  }
}
</script>

<template>
  <AuthFormCard title="Create account" subtitle="Sign up to use the studio with your own account.">
    <form class="flex flex-col gap-4" @submit.prevent="onSubmit">
      <label class="flex flex-col gap-1 text-sm text-gray-400">
        Name <span class="text-gray-600 normal-case">(optional)</span>
        <input v-model="name" type="text" autocomplete="name" class="input-field" placeholder="Your name">
      </label>

      <label class="flex flex-col gap-1 text-sm text-gray-400">
        Email
        <input v-model="email" type="email" autocomplete="email" required class="input-field" placeholder="you@example.com">
      </label>

      <label class="flex flex-col gap-1 text-sm text-gray-400">
        Password
        <input v-model="password" type="password" autocomplete="new-password" required minlength="8" class="input-field" placeholder="At least 8 characters">
      </label>

      <label class="flex flex-col gap-1 text-sm text-gray-400">
        Confirm password
        <input v-model="confirmPassword" type="password" autocomplete="new-password" required class="input-field">
      </label>

      <p v-if="error" class="text-sm text-red-400">{{ error }}</p>

      <button type="submit" class="btn-primary w-full" :disabled="pending">
        {{ pending ? 'Creating account…' : 'Create account' }}
      </button>

      <p class="text-center text-sm text-gray-500">
        Already have an account?
        <NuxtLink to="/login" class="text-accent-glow hover:text-white">Sign in</NuxtLink>
      </p>
    </form>
  </AuthFormCard>
</template>
