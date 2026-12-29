<script setup lang="ts">
import { resultCountLabel } from '~/i18n/translations'
import type { EncounterMode } from '~/utils/types'

const { mode, setMode, loading, ensureLoaded, zones, visibleZones, hasMoreZones, loadMoreZones, sortBy, resultCount, resetFilters } = useEncounters()
const { locale, t } = useLocale()

useHead({ title: () => t.value.appTitle })
onMounted(() => ensureLoaded(mode.value))

const MODES = computed<{ value: EncounterMode, label: string, hint: string }[]>(() => [
  { value: 'hordes', label: t.value.modeHordes, hint: t.value.modeHordesHint },
  { value: 'singles', label: t.value.modeSingles, hint: t.value.modeSinglesHint },
])
</script>

<template>
  <div class="mx-auto max-w-screen-2xl px-4 py-6 sm:px-6 lg:grid lg:grid-cols-[17rem_minmax(0,1fr)] lg:items-start lg:gap-8">
    <!-- Scrolls with the page: a sticky, internally scrolling panel taller
         than the viewport rubber-banded before handing scroll to the page. -->
    <aside class="mb-6 lg:mb-0">
      <FilterBar />
    </aside>

    <main class="min-w-0">
      <div class="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div class="inline-flex rounded-md border border-zinc-800 bg-zinc-900 p-0.5" role="tablist">
          <button
            v-for="m in MODES"
            :key="m.value"
            type="button"
            role="tab"
            :aria-selected="mode === m.value"
            :title="m.hint"
            class="h-8 rounded px-3 text-sm transition-colors"
            :class="mode === m.value ? 'bg-amber-400/15 font-medium text-amber-300' : 'text-zinc-400 hover:text-zinc-100'"
            @click="setMode(m.value)"
          >
            {{ m.label }}
          </button>
        </div>

        <div class="flex items-center gap-3">
          <span class="text-sm tabular-nums text-zinc-400">{{ resultCountLabel(locale, resultCount) }}</span>
          <label class="flex items-center gap-2 text-sm text-zinc-400">
            <span class="hidden sm:inline">{{ t.labelSort }}</span>
            <select v-model="sortBy" class="form-select w-auto" :aria-label="t.labelSort">
              <option value="zone">{{ t.sortZone }}</option>
              <option value="expAvgDesc">{{ t.sortExpAvgDesc }}</option>
              <option value="expDesc">{{ t.sortExpDesc }}</option>
              <option value="expAsc">{{ t.sortExpAsc }}</option>
              <option value="levelDesc">{{ t.sortLevelDesc }}</option>
              <option value="levelAsc">{{ t.sortLevelAsc }}</option>
            </select>
          </label>
        </div>
      </div>

      <p class="mb-4 text-xs leading-relaxed text-zinc-400">
        {{ mode === 'hordes' ? t.legendHordes : t.legendSingles }}
        <span class="text-zinc-500" aria-hidden="true">·</span>
        {{ t.legendCommon }}
      </p>

      <p v-if="loading" class="rounded-lg border border-zinc-800 py-16 text-center text-sm text-zinc-400">
        {{ t.loading }}
      </p>

      <div v-else-if="zones.length === 0" class="rounded-lg border border-dashed border-zinc-800 py-16 text-center">
        <p class="text-sm text-zinc-400">{{ t.noResults }}</p>
        <button
          type="button"
          class="mt-3 rounded-md border border-zinc-800 px-3 py-1.5 text-sm text-zinc-200 hover:border-zinc-700"
          @click="resetFilters"
        >
          {{ t.resetFilters }}
        </button>
      </div>

      <div v-else class="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <ZoneCard v-for="zone in visibleZones" :key="`${zone.region}-${zone.location}`" :zone="zone" />
      </div>

      <div v-if="!loading && hasMoreZones" class="flex flex-col items-center gap-2 py-6">
        <button
          type="button"
          class="rounded-md border border-zinc-800 px-4 py-2 text-sm text-zinc-200 hover:border-zinc-700"
          @click="loadMoreZones"
        >
          {{ t.loadMore }}
        </button>
        <p class="text-xs tabular-nums text-zinc-400">{{ visibleZones.length }} / {{ zones.length }}</p>
      </div>
    </main>
  </div>
</template>
