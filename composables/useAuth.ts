import type { AuthLoginBody, AuthRegisterBody, AuthUser } from '~/types/auth'

export function useAuth() {
  const user = useState<AuthUser | null>('auth-user', () => null)
  const loaded = useState('auth-loaded', () => false)
  const pending = useState('auth-pending', () => false)

  async function fetchUser() {
    try {
      const data = await $fetch<{ user: AuthUser | null }>('/api/auth/me')
      user.value = data.user
    } catch {
      user.value = null
    } finally {
      loaded.value = true
    }
  }

  async function register(body: AuthRegisterBody) {
    pending.value = true
    try {
      const data = await $fetch<{ user: AuthUser }>('/api/auth/register', {
        method: 'POST',
        body,
      })
      user.value = data.user
      return data.user
    } finally {
      pending.value = false
    }
  }

  async function login(body: AuthLoginBody) {
    pending.value = true
    try {
      const data = await $fetch<{ user: AuthUser }>('/api/auth/login', {
        method: 'POST',
        body,
      })
      user.value = data.user
      return data.user
    } finally {
      pending.value = false
    }
  }

  async function logout() {
    pending.value = true
    try {
      await $fetch('/api/auth/logout', { method: 'POST' })
      user.value = null
    } finally {
      pending.value = false
    }
  }

  const isLoggedIn = computed(() => !!user.value)

  return {
    user,
    loaded,
    pending,
    isLoggedIn,
    fetchUser,
    register,
    login,
    logout,
  }
}
