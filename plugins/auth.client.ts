export default defineNuxtPlugin((nuxtApp) => {
  const { fetchUser, loaded } = useAuth()

  // Run after the app mounts so SSR and the first client render match, then load session.
  nuxtApp.hook('app:mounted', async () => {
    if (!loaded.value) {
      await fetchUser()
    }
  })
})
