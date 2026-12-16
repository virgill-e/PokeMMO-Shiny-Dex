<script setup lang="ts">
import { SEASONS, REGIONS, POKEMON_TYPES, EV_STATS, EGG_GROUPS } from '~/utils/types'
import { REGION_LABELS, SEASON_LABELS, TYPE_LABELS, EV_STAT_LABELS, abilityLabel, eggGroupLabel, showResultsLabel } from '~/i18n/translations'

const { mode, hordeSize, season, region, location, locationOptions, search, pokemonType, ability, abilityOptions, evStat, eggGroup, timeOfDay, guaranteedOnly, favoritesOnly, resetFilters, resultCount } = useEncounters()
const { locale, t } = useLocale()
const shiny = useShiny()

// Below lg the panel is a full-height drawer over the results, with a
// "Show N zones" button so the effect of each filter stays visible. From lg
// up it is a static sidebar and `open` is unused.
const open = ref(false)
const toggleButton = ref<HTMLButtonElement>()
const closeButton = ref<HTMLButtonElement>()

function close() {
  open.value = false
  nextTick(() => toggleButton.value?.focus())
}

const panel = ref<HTMLElement>()

// Escape closes; Tab stays inside the drawer while it is open.
function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape') return close()
  if (e.key !== 'Tab' || !panel.value) return
  const focusable = [...panel.value.querySelectorAll<HTMLElement>('button, input, select')].filter(el => el.offsetParent !== null)
  const first = focusable[0]
  const last = focusable[focusable.length - 1]
  if (e.shiftKey && document.activeElement === first) {
    e.preventDefault()
    last?.focus()
  } else if (!e.shiftKey && document.activeElement === last) {
    e.preventDefault()
    first?.focus()
  }
}

// Lock the page behind the drawer, and drop the drawer if the window grows
// past lg (the sidebar takes over).
let desktop: MediaQueryList | undefined
function onBreakpoint(e: MediaQueryListEvent) {
  if (e.matches) open.value = false
}
onMounted(() => {
  desktop = window.matchMedia('(min-width: 1024px)')
  desktop.addEventListener('change', onBreakpoint)
})
onBeforeUnmount(() => {
  desktop?.removeEventListener('change', onBreakpoint)
  document.documentElement.style.overflow = ''
  document.removeEventListener('keydown', onKeydown)
})

watch(open, (isOpen) => {
  document.documentElement.style.overflow = isOpen ? 'hidden' : ''
  if (isOpen) {
    document.addEventListener('keydown', onKeydown)
    nextTick(() => closeButton.value?.focus())
  } else {
    document.removeEventListener('keydown', onKeydown)
  }
})

// Filters currently narrowing the results (display toggles like shiny
// sprites don't count), shown on the mobile toggle and gating "Reset".
const activeCount = computed(() => [
  mode.value === 'hordes' && hordeSize.value !== 'all',
  season.value !== 'all',
  region.value !== 'all',
  timeOfDay.value !== 'all',
  location.value !== '',
  search.value !== '',
  pokemonType.value !== 'all',
  ability.value !== 'all',
  eggGroup.value !== 'all',
  mode.value === 'hordes' && evStat.value !== 'all',
  mode.value === 'hordes' && guaranteedOnly.value,
  favoritesOnly.value,
].filter(Boolean).length)

const HORDE_OPTIONS = [
  { value: 'all', label: () => t.value.all },
  { value: 3, label: () => '×3' },
  { value: 5, label: () => '×5' },
] as const
</script>

<template>
  <div>
    <button
      ref="toggleButton"
      type="button"
      class="flex w-full items-center justify-between rounded-md border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm font-medium text-zinc-100 lg:hidden"
      :aria-expanded="open"
      aria-controls="filter-panel"
      @click="open = true"
    >
      <span>
        {{ t.labelFilters }}
        <span v-if="activeCount" class="ml-1 rounded bg-amber-400/15 px-1.5 py-0.5 text-xs font-medium text-amber-300">{{ activeCount }}</span>
      </span>
      <svg class="h-4 w-4 text-zinc-400" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true">
        <path d="M2.5 4.5h11M4.5 8h7M6.5 11.5h3" />
      </svg>
    </button>

    <div v-if="open" class="fixed inset-0 z-40 bg-black/60 lg:hidden" aria-hidden="true" @click="close" />

    <div
      id="filter-panel"
      ref="panel"
      class="rounded-lg border border-zinc-800 bg-zinc-900 lg:block"
      :class="open ? 'fixed inset-x-0 bottom-0 top-10 z-50 flex flex-col rounded-b-none border-x-0 border-b-0 lg:static lg:rounded-b-lg lg:border' : 'max-lg:hidden'"
      :role="open ? 'dialog' : undefined"
      :aria-modal="open ? 'true' : undefined"
      aria-labelledby="filter-panel-title"
    >
      <div class="flex items-center justify-between gap-3 border-b border-zinc-800 px-4 py-3">
        <h2 id="filter-panel-title" class="text-sm font-semibold text-zinc-100">{{ t.labelFilters }}</h2>
        <button
          v-if="activeCount"
          type="button"
          class="ml-auto text-xs font-medium text-zinc-400 hover:text-zinc-100 max-lg:hidden"
          @click="resetFilters"
        >
          {{ t.reset }}
        </button>
        <button
          ref="closeButton"
          type="button"
          class="-m-1.5 rounded p-1.5 text-zinc-400 hover:text-zinc-100 lg:hidden"
          :aria-label="t.closeFilters"
          @click="close"
        >
          <svg class="h-5 w-5" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true">
            <path d="M4 4l8 8M12 4l-8 8" />
          </svg>
        </button>
      </div>

      <div class="divide-y divide-zinc-800 max-lg:min-h-0 max-lg:flex-1 max-lg:overflow-y-auto max-lg:overscroll-contain">
        <section class="space-y-4 p-4">
          <h3 class="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">{{ t.groupSearch }}</h3>
          <div>
            <label for="filter-pokemon" class="form-label">{{ t.labelPokemon }}</label>
            <input id="filter-pokemon" v-model="search" type="search" :placeholder="t.pokemonPlaceholder" class="form-control" :class="{ 'is-active': search !== '' }">
          </div>
          <div>
            <label for="filter-location" class="form-label">{{ t.labelLocation }}</label>
            <input id="filter-location" v-model="location" type="search" list="location-options" :placeholder="t.locationPlaceholder" class="form-control" :class="{ 'is-active': location !== '' }">
            <datalist id="location-options">
              <option v-for="loc in locationOptions" :key="loc" :value="loc" />
            </datalist>
          </div>
        </section>

        <section class="space-y-4 p-4">
          <h3 class="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">{{ t.groupEncounter }}</h3>

          <div v-if="mode === 'hordes'">
            <span id="filter-horde-label" class="form-label">{{ t.labelHorde }}</span>
            <div class="grid grid-cols-3 rounded-md border border-zinc-800 bg-zinc-950 p-0.5" role="radiogroup" aria-labelledby="filter-horde-label">
              <button
                v-for="opt in HORDE_OPTIONS"
                :key="opt.value"
                type="button"
                role="radio"
                :aria-checked="hordeSize === opt.value"
                class="h-8 rounded text-sm transition-colors"
                :class="hordeSize === opt.value ? 'bg-amber-400/15 font-medium text-amber-300' : 'text-zinc-400 hover:text-zinc-100'"
                @click="hordeSize = opt.value"
              >
                {{ opt.label() }}
              </button>
            </div>
          </div>

          <div class="grid grid-cols-2 gap-3 lg:grid-cols-1">
            <div>
              <label for="filter-season" class="form-label">{{ t.labelSeason }}</label>
              <select id="filter-season" v-model="season" class="form-select" :class="{ 'is-active': season !== 'all' }">
                <option value="all">{{ t.all }}</option>
                <option v-for="s in SEASONS" :key="s" :value="s">{{ SEASON_LABELS[locale][s] }}</option>
              </select>
            </div>
            <div>
              <label for="filter-time" class="form-label">{{ t.labelTimeOfDay }}</label>
              <select id="filter-time" v-model="timeOfDay" class="form-select" :class="{ 'is-active': timeOfDay !== 'all' }">
                <option value="all">{{ t.timeOfDayAll }}</option>
                <option value="allday">{{ t.timeOfDayAllDay }}</option>
                <option value="morning">{{ t.optionMorning }}</option>
                <option value="day">{{ t.optionDay }}</option>
                <option value="night">{{ t.optionNight }}</option>
              </select>
            </div>
          </div>

          <div>
            <label for="filter-region" class="form-label">{{ t.labelRegion }}</label>
            <select id="filter-region" v-model="region" class="form-select" :class="{ 'is-active': region !== 'all' }">
              <option value="all">{{ t.all }}</option>
              <option v-for="r in REGIONS" :key="r" :value="r">{{ REGION_LABELS[locale][r] }}</option>
            </select>
          </div>
        </section>

        <section class="space-y-4 p-4">
          <h3 class="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">{{ t.groupPokemon }}</h3>

          <div class="grid grid-cols-2 gap-3 lg:grid-cols-1">
            <div>
              <label for="filter-type" class="form-label">{{ t.labelType }}</label>
              <select id="filter-type" v-model="pokemonType" class="form-select" :class="{ 'is-active': pokemonType !== 'all' }">
                <option value="all">{{ t.all }}</option>
                <option v-for="tp in POKEMON_TYPES" :key="tp" :value="tp">{{ TYPE_LABELS[locale][tp] }}</option>
              </select>
            </div>
            <div v-if="mode === 'hordes'">
              <label for="filter-ev" class="form-label">{{ t.labelEvYield }}</label>
              <select id="filter-ev" v-model="evStat" class="form-select" :class="{ 'is-active': evStat !== 'all' }">
                <option value="all">{{ t.all }}</option>
                <option v-for="st in EV_STATS" :key="st" :value="st">{{ EV_STAT_LABELS[locale][st] }}</option>
              </select>
            </div>
          </div>

          <div>
            <label for="filter-ability" class="form-label">{{ t.labelAbility }}</label>
            <select id="filter-ability" v-model="ability" class="form-select" :class="{ 'is-active': ability !== 'all' }">
              <option value="all">{{ t.all }}</option>
              <option v-for="ab in abilityOptions" :key="ab" :value="ab">{{ abilityLabel(locale, ab) }}</option>
            </select>
          </div>

          <div>
            <label for="filter-egg" class="form-label">{{ t.labelEggGroup }}</label>
            <select id="filter-egg" v-model="eggGroup" class="form-select" :class="{ 'is-active': eggGroup !== 'all' }">
              <option value="all">{{ t.all }}</option>
              <option v-for="eg in EGG_GROUPS" :key="eg" :value="eg">{{ eggGroupLabel(locale, eg) }}</option>
            </select>
          </div>
        </section>

        <section class="space-y-3 p-4">
          <h3 class="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">{{ t.groupDisplay }}</h3>
          <Checkbox v-if="mode === 'hordes'" v-model="guaranteedOnly">{{ t.guaranteedOnly }}</Checkbox>
          <Checkbox v-model="favoritesOnly">{{ t.favoritesOnly }}</Checkbox>
          <Checkbox v-model="shiny">{{ t.shinyToggle }}</Checkbox>
        </section>
      </div>

      <div class="flex gap-2 border-t border-zinc-800 p-3 lg:hidden">
        <button
          v-if="activeCount"
          type="button"
          class="h-10 rounded-md border border-zinc-800 px-4 text-sm text-zinc-200 hover:border-zinc-700"
          @click="resetFilters"
        >
          {{ t.reset }}
        </button>
        <button
          type="button"
          class="h-10 flex-1 rounded-md bg-amber-400 px-4 text-sm font-semibold tabular-nums text-zinc-950 hover:bg-amber-300"
          @click="close"
        >
          {{ showResultsLabel(locale, resultCount.zones) }}
        </button>
      </div>
    </div>
  </div>
</template>
