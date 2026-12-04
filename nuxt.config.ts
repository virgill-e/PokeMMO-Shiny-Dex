// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },
  modules: ['@nuxtjs/tailwindcss'],
  tailwindcss: {
    // The module looks for assets/css/tailwind.css at the project root, not
    // under Nuxt 4's app/ directory, so point it at the theme stylesheet.
    cssPath: '~/assets/css/tailwind.css',
  },
  nitro: {
    // public/data/*.json (singles.json is ~8MB) gets pre-gzipped at build time
    // and served compressed instead of raw.
    compressPublicAssets: true,
  },
})