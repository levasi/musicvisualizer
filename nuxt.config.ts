// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: '2025-05-25',
  devtools: { enabled: true },

  modules: ['@nuxtjs/tailwindcss'],

  css: ['~/assets/css/main.css'],

  app: {
    head: {
      title: 'Music Visualizer',
      meta: [
        { name: 'description', content: 'Production-ready music visualizer with embed support' },
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      ],
    },
  },

  /** Export MusicVisualizer for external Vue apps */
  components: [
    { path: '~/components/visualizer', pathPrefix: false },
    { path: '~/components/auth', pathPrefix: false },
  ],

  runtimeConfig: {
    /** Min 16 chars — set NUXT_AUTH_SECRET in production */
    authSecret: process.env.NUXT_AUTH_SECRET || 'dev-only-change-me-in-production',
    public: {
      appName: 'Music Visualizer',
    },
  },

  vite: {
    optimizeDeps: {
      include: ['three'],
      exclude: ['essentia.js'],
    },
    worker: {
      format: 'es',
    },
  },

  build: {
    transpile: ['three'],
  },
})
