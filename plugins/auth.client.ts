export default defineNuxtPlugin(async () => {
  const { fetchUser, loaded } = useAuth()
  if (!loaded.value) {
    await fetchUser()
  }
})
