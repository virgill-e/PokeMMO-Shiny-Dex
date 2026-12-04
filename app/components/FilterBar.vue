<script setup lang="ts">
import { SEASONS, REGIONS, POKEMON_TYPES, EV_STATS, EGG_GROUPS } from '~/utils/types'
import { REGION_LABELS, SEASON_LABELS, TYPE_LABELS, EV_STAT_LABELS, abilityLabel, eggGroupLabel } from '~/i18n/translations'

const { mode, hordeSize, season, region, location, locationOptions, search, pokemonType, ability, abilityOptions, evStat, eggGroup, timeOfDay, guaranteedOnly, favoritesOnly, resetFilters } = useEncounters()
const { locale, t } = useLocale()
const shiny = useShiny()

// Collapsed by default on small screens; always shown from lg up.
const open = ref(false)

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
      type="button"
      class="flex w-full items-center justify-between rounded-md border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm font-medium text-zinc-100 lg:hidden"
      :aria-expanded="open"
      aria-controls="filter-panel"
      @click="open = !open"
    >
      <span>
        {{ t.labelFilters }}
        <span v-if="activeCount" class="ml-1 rounded bg-amber-400/15 px-1.5 py-0.5 text-xs font-medium text-amber-300">{{ activeCount }}</span>
      </span>
      <svg class="h-4 w-4 text-zinc-400 transition-transform" :class="{ 'rotate-180': open }" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M4 6l4 4 4-4" />
      </svg>
    </button>

    <div
      id="filter-panel"
      class="mt-3 rounded-lg border border-zinc-800 bg-zinc-900 lg:mt-0 lg:block"
      :class="open ? 'block' : 'hidden'"
    >
      <!-- On mobile the toggle above already says "Filters": only keep this
           row when there is something to reset. -->
      <div class="items-center justify-between border-b border-zinc-800 px-4 py-3" :class="activeCount ? 'flex' : 'hidden lg:flex'">
        <h2 class="text-sm font-semibold text-zinc-100 max-lg:sr-only">{{ t.labelFilters }}</h2>
        <button
          v-if="activeCount"
          type="button"
          class="ml-auto text-xs font-medium text-zinc-400 hover:text-zinc-100"
          @click="resetFilters"
        >
          {{ t.reset }}
        </button>
      </div>

      <div class="divide-y divide-zinc-800">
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
    </div>
  </div>
</template>
