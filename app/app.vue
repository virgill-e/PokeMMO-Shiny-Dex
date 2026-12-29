<script setup lang="ts">
import { BREEDING_TEXT } from '~/i18n/breeding'
import { githubStarsLabel } from '~/i18n/translations'

const { locale, setLocale, t } = useLocale()
const { stars } = useGithubStars()

const { close } = useRarityTooltip()
onMounted(() => {
  document.addEventListener('click', close)
})
onUnmounted(() => document.removeEventListener('click', close))

const route = useRoute()
const PAGES = computed(() => [
  { to: '/', label: t.value.navEncounters },
  { to: '/breeding', label: t.value.navBreeding },
])
const subtitle = computed(() => (route.path === '/breeding' ? BREEDING_TEXT[locale.value].subtitle : t.value.appSubtitle))
</script>

<template>
  <div class="min-h-screen overflow-x-clip">
    <NuxtRouteAnnouncer />
    <ShinySparkles />

    <header class="border-b border-zinc-800">
      <div class="mx-auto flex max-w-screen-2xl flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div class="flex items-center gap-3">
          <svg class="h-8 w-8 shrink-0" viewBox="0 0 32 32" aria-hidden="true">
            <circle cx="16" cy="16" r="14.5" fill="#fafafa" stroke="#18181b" stroke-width="2" />
            <path d="M1.5 16a14.5 14.5 0 0 1 29 0z" fill="#ef4444" stroke="#18181b" stroke-width="2" />
            <circle cx="16" cy="16" r="4.5" fill="#fafafa" stroke="#18181b" stroke-width="2" />
          </svg>
          <div>
            <h1 class="text-base font-semibold text-zinc-50">{{ t.appTitle }}</h1>
            <p class="text-xs text-zinc-400">{{ subtitle }}</p>
          </div>
        </div>

        <nav class="flex gap-5 self-stretch text-sm sm:-my-3 sm:ml-6 sm:mr-auto" :aria-label="t.navLabel">
          <NuxtLink
            v-for="page in PAGES"
            :key="page.to"
            :to="page.to"
            class="flex items-center border-b-2 border-transparent py-1 text-zinc-400 hover:text-zinc-100 sm:py-0"
            exact-active-class="!border-amber-400 font-medium !text-zinc-50"
          >
            {{ page.label }}
          </NuxtLink>
        </nav>

        <div class="flex flex-wrap items-center gap-2">
          <RotationCaveHover />

          <a
            href="https://github.com/virgill-e/PokeMMO-Shiny-Dex"
            target="_blank"
            rel="noopener"
            class="inline-flex h-8 items-center rounded-md border border-zinc-800 px-3 text-sm text-zinc-300 hover:border-zinc-700 hover:text-zinc-100"
          >
            {{ githubStarsLabel(locale, stars) }}
          </a>

          <div class="inline-flex h-8 rounded-md border border-zinc-800 p-0.5 text-sm">
            <button
              v-for="lang in (['fr', 'en'] as const)"
              :key="lang"
              type="button"
              class="rounded px-2.5 uppercase"
              :class="locale === lang ? 'bg-zinc-800 font-medium text-zinc-50' : 'text-zinc-400 hover:text-zinc-100'"
              :aria-pressed="locale === lang"
              @click="setLocale(lang)"
            >
              {{ lang }}
            </button>
          </div>
        </div>
      </div>
    </header>

    <NuxtPage />

    <footer class="border-t border-zinc-800">
      <div class="mx-auto flex max-w-screen-2xl flex-col gap-1 px-4 py-4 text-xs text-zinc-400 sm:flex-row sm:flex-wrap sm:gap-x-4 sm:px-6">
        <p>
          {{ t.footerData }} <a href="https://pokemmohub.com" target="_blank" rel="noopener" class="underline underline-offset-2 hover:text-zinc-200">PokeMMO Hub</a> ·
          {{ t.footerSprites }} <a href="https://pokeapi.co" target="_blank" rel="noopener" class="underline underline-offset-2 hover:text-zinc-200">PokeAPI</a>
        </p>
        <p>
          {{ t.footerContact }}
          <a href="https://virgill-e.com/#contact" target="_blank" rel="noopener" class="underline underline-offset-2 hover:text-zinc-200">virgill-e.com</a>
        </p>
        <p>
          <a href="https://github.com/virgill-e/PokeMMO-Shiny-Dex" target="_blank" rel="noopener" class="underline underline-offset-2 hover:text-zinc-200">{{ t.footerStar }}</a>
        </p>
      </div>
    </footer>
  </div>
</template>
