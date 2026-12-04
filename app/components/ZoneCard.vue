<script setup lang="ts">
import type { Zone, ZoneEntry } from '~/utils/types'
import { SEASON_ICONS, ENCOUNTER_TYPE_LABELS, ENCOUNTER_TYPE_ICONS, EV_STAT_LABELS, abilityLabel, eggGroupLabel } from '~/i18n/translations'

const props = defineProps<{ zone: Zone }>()

const { locale, t } = useLocale()
const { isFavorite, toggleFavorite } = useFavorites()

const favorite = computed(() => isFavorite(props.zone.region, props.zone.locationKey))

function entryAbilities(entry: ZoneEntry) {
  const list = entry.abilities.map(name => ({ name, hidden: false }))
  if (entry.hiddenAbility) list.push({ name: entry.hiddenAbility, hidden: true })
  return list
}
</script>

<template>
  <div class="overflow-hidden rounded-xl border border-night-800 bg-night-900/80 backdrop-blur-sm transition-colors hover:border-night-700">
    <div class="flex items-start justify-between gap-2 border-b border-night-800 bg-night-800/40 px-4 py-2.5">
      <div>
        <h2 class="font-display text-lg font-semibold text-night-50">
          {{ zone.location }}
        </h2>
        <p class="text-xs text-night-500">{{ zone.region }}</p>
      </div>

      <button
        type="button"
        class="shrink-0 text-lg leading-none"
        :class="favorite ? 'text-amber-400' : 'text-night-500 hover:text-night-300'"
        :title="favorite ? t.favoriteRemove : t.favoriteAdd"
        :aria-label="favorite ? t.favoriteRemove : t.favoriteAdd"
        @click="toggleFavorite(zone.region, zone.locationKey)"
      >
        {{ favorite ? '★' : '☆' }}
      </button>
    </div>

    <ul class="divide-y divide-night-800">
      <li
        v-for="entry in zone.entries"
        :key="`${entry.pokemonId}-${entry.hordeSize}-${entry.encounterType}`"
        class="flex flex-col gap-2 px-4 py-2 sm:flex-row sm:items-center sm:gap-3"
      >
        <div class="flex flex-1 flex-wrap items-center gap-3">
          <PokemonSprite :pokemon-id="entry.pokemonId" :pokemon-name="entry.pokemonName" />

          <div class="min-w-[9rem] flex-1">
            <p class="font-medium text-night-100">{{ entry.pokemonName }}</p>
            <div class="mt-1 flex flex-wrap gap-1">
              <TypeBadge v-for="tp in entry.types" :key="tp" :type="tp" />
            </div>
            <p class="mt-1 text-xs text-night-400">
              <span v-for="(ab, i) in entryAbilities(entry)" :key="ab.name">
                <span v-if="i > 0">, </span>{{ abilityLabel(locale, ab.name) }}<span v-if="ab.hidden">{{ t.hiddenAbilitySuffix }}</span>
              </span>
            </p>
            <p v-if="entry.eggGroups.length" class="mt-0.5 text-xs text-night-500">
              🥚 {{ entry.eggGroups.map(eg => eggGroupLabel(locale, eg)).join(', ') }}
            </p>
          </div>

          <span class="whitespace-nowrap rounded-full bg-night-800 px-2 py-0.5 text-xs text-night-300">
            {{ ENCOUNTER_TYPE_ICONS[entry.encounterType] ?? '❔' }} {{ ENCOUNTER_TYPE_LABELS[locale][entry.encounterType] ?? entry.encounterType }}
          </span>

          <span
            v-if="entry.hordeSize"
            class="rounded-full px-2 py-0.5 text-xs font-semibold"
            :class="entry.hordeSize === 5 ? 'bg-rose-900 text-rose-200' : 'bg-sky-900 text-sky-200'"
          >
            Horde x{{ entry.hordeSize }}
          </span>

          <span
            v-if="entry.hordeSize && entry.evYields.length"
            class="whitespace-nowrap rounded-full bg-emerald-900 px-2 py-0.5 text-xs font-semibold text-emerald-200"
          >
            <span v-for="(ev, i) in entry.evYields" :key="ev.stat">
              <span v-if="i > 0">, </span>+{{ ev.amount }} {{ EV_STAT_LABELS[locale][ev.stat] }}
            </span>
          </span>

          <span class="text-xs text-night-400">
            {{ t.levelPrefix }} {{ entry.minLevel }}–{{ entry.maxLevel }}
          </span>

          <span
            v-if="entry.expEstimate"
            class="whitespace-nowrap rounded-full bg-violet-900 px-2 py-0.5 text-xs font-semibold text-violet-200"
            :title="t.expTooltip"
          >
            ~{{ entry.expEstimate.toLocaleString(locale) }} EXP
          </span>
        </div>

        <div class="grid gap-x-2 gap-y-0.5 text-xs" style="grid-template-columns: 1.25rem repeat(3, 3rem)">
          <span />
          <span class="text-center text-[9px] uppercase tracking-wide text-night-500">{{ t.rarityMorning }}</span>
          <span class="text-center text-[9px] uppercase tracking-wide text-night-500">{{ t.rarityDay }}</span>
          <span class="text-center text-[9px] uppercase tracking-wide text-night-500">{{ t.rarityNight }}</span>

          <template v-for="sr in entry.seasonRarities" :key="sr.season">
            <span :title="sr.season">{{ SEASON_ICONS[sr.season] }}</span>
            <RarityCell :zone="zone" :entry="entry" :season="sr.season" time-of-day="morning" :value="sr.rarity.morning" />
            <RarityCell :zone="zone" :entry="entry" :season="sr.season" time-of-day="day" :value="sr.rarity.day" />
            <RarityCell :zone="zone" :entry="entry" :season="sr.season" time-of-day="night" :value="sr.rarity.night" />
          </template>
        </div>
      </li>
    </ul>
  </div>
</template>
