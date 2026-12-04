<script setup lang="ts">
import { githubStarsLabel } from '~/i18n/translations'

const { mode, setMode, loading, ensureLoaded, zones, visibleZones, hasMoreZones, loadMoreZones } = useEncounters()
const { locale, setLocale, t } = useLocale()
const { stars } = useGithubStars()

const { close } = useRarityTooltip()
onMounted(() => {
  document.addEventListener('click', close)
  ensureLoaded(mode.value)
})
onUnmounted(() => document.removeEventListener('click', close))
</script>

<template>
  <div class="min-h-screen overflow-x-hidden text-night-200">
    <NuxtRouteAnnouncer />

    <header class="flex flex-col gap-3 border-b border-night-800/80 px-6 py-4 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
      <div>
        <h1 class="font-display text-xl font-bold tracking-tight text-night-50 sm:text-2xl">
          <span class="text-amber-400" aria-hidden="true">✦</span> {{ t.appTitle }}
        </h1>
        <p class="text-sm text-night-500">{{ t.appSubtitle }}</p>
      </div>

      <div class="flex flex-wrap items-center gap-2 sm:shrink-0 sm:gap-3">
        <RotationCaveHover />

        <a
          href="https://github.com/virgill-e/PokeMMO-Shiny-Dex"
          target="_blank"
          rel="noopener"
          class="rounded border border-night-700 bg-night-900 px-3 py-1.5 text-sm font-semibold text-amber-400 hover:bg-night-800"
        >
          {{ githubStarsLabel(locale, stars) }}
        </a>

        <div class="flex overflow-hidden rounded border border-night-700 text-sm">
          <button
            type="button"
            class="px-3 py-1.5"
            :class="locale === 'fr' ? 'bg-amber-500 text-night-900 font-semibold' : 'bg-night-800 text-night-400 hover:bg-night-700'"
            @click="setLocale('fr')"
          >
            FR
          </button>
          <button
            type="button"
            class="px-3 py-1.5"
            :class="locale === 'en' ? 'bg-amber-500 text-night-900 font-semibold' : 'bg-night-800 text-night-400 hover:bg-night-700'"
            @click="setLocale('en')"
          >
            EN
          </button>
        </div>
      </div>
    </header>

    <div class="flex gap-2 px-6 pt-4">
      <button
        type="button"
        class="flex-1 rounded-lg border px-4 py-3 text-left transition"
        :class="mode === 'hordes' ? 'border-amber-400/70 bg-amber-400/10 shadow-[0_0_24px_-8px_rgb(251_191_36/0.6)]' : 'border-night-800 bg-night-900/70 hover:border-night-700 hover:bg-night-800/70'"
        @click="setMode('hordes')"
      >
        <p class="font-display text-lg font-semibold" :class="mode === 'hordes' ? 'text-amber-300' : 'text-night-100'">{{ t.modeHordes }}</p>
        <p class="text-xs text-night-500">{{ t.modeHordesHint }}</p>
      </button>
      <button
        type="button"
        class="flex-1 rounded-lg border px-4 py-3 text-left transition"
        :class="mode === 'singles' ? 'border-amber-400/70 bg-amber-400/10 shadow-[0_0_24px_-8px_rgb(251_191_36/0.6)]' : 'border-night-800 bg-night-900/70 hover:border-night-700 hover:bg-night-800/70'"
        @click="setMode('singles')"
      >
        <p class="font-display text-lg font-semibold" :class="mode === 'singles' ? 'text-amber-300' : 'text-night-100'">{{ t.modeSingles }}</p>
        <p class="text-xs text-night-500">{{ t.modeSinglesHint }}</p>
      </button>
    </div>

    <main class="flex flex-col gap-4 p-6">
      <FilterBar />

      <p v-if="loading" class="py-12 text-center text-night-500">
        {{ t.loading }}
      </p>

      <p v-else-if="zones.length === 0" class="py-12 text-center text-night-500">
        {{ t.noResults }}
      </p>

      <div v-else class="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <ZoneCard v-for="zone in visibleZones" :key="`${zone.region}-${zone.location}`" :zone="zone" />
      </div>

      <div v-if="!loading && hasMoreZones" class="flex flex-col items-center gap-2 py-4">
        <button
          type="button"
          class="rounded border border-night-700 px-4 py-2 text-sm text-night-300 hover:bg-night-800"
          @click="loadMoreZones"
        >
          {{ t.loadMore }}
        </button>
        <p class="text-xs text-night-500">{{ visibleZones.length }} / {{ zones.length }}</p>
      </div>
    </main>

    <footer class="border-t border-night-800 px-6 py-4 text-center text-xs text-night-500">
      <p>
        {{ t.footerData }} <a href="https://pokemmohub.com" target="_blank" rel="noopener" class="underline hover:text-night-300">PokeMMO Hub</a> ·
        {{ t.footerSprites }} <a href="https://pokeapi.co" target="_blank" rel="noopener" class="underline hover:text-night-300">PokeAPI</a>
      </p>
      <p class="mt-1">
        {{ t.footerContact }}
        <a href="https://virgill-e.com/#contact" target="_blank" rel="noopener" class="underline hover:text-night-300">virgill-e.com</a>
      </p>
      <p class="mt-1">
        <a href="https://github.com/virgill-e/PokeMMO-Shiny-Dex" target="_blank" rel="noopener" class="underline hover:text-night-300">{{ t.footerStar }}</a>
      </p>
    </footer>
  </div>
</template>
