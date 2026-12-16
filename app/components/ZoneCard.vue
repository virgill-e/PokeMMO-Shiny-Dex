<script setup lang="ts">
import { REGION_ACCENTS, ENCOUNTER_TYPE_COLORS } from '~/utils/types'
import type { Zone, ZoneEntry } from '~/utils/types'
import { SEASON_LABELS, SEASON_SHORT_LABELS, REGION_LABELS, ENCOUNTER_TYPE_LABELS, EV_STAT_LABELS, abilityLabel, eggGroupLabel } from '~/i18n/translations'
import type { TimeOfDay } from '~/utils/types'

const props = defineProps<{ zone: Zone }>()

const { locale, t } = useLocale()
const { isFavorite, toggleFavorite } = useFavorites()

const favorite = computed(() => isFavorite(props.zone.region, props.zone.locationKey))

const TIME_KEYS: Record<TimeOfDay, 'optionMorning' | 'optionDay' | 'optionNight'> = { morning: 'optionMorning', day: 'optionDay', night: 'optionNight' }

const avgExpDetail = computed(() => {
  const a = props.zone.avgExp
  if (!a) return ''
  const method = ENCOUNTER_TYPE_LABELS[locale.value][a.encounterType] ?? a.encounterType
  return `${t.value.avgExpTooltip} ${method} · ${SEASON_LABELS[locale.value][a.season]} · ${t.value[TIME_KEYS[a.timeOfDay]]}`
})

function entryAbilities(entry: ZoneEntry) {
  const list = entry.abilities.map(name => ({ name, hidden: false }))
  if (entry.hiddenAbility) list.push({ name: entry.hiddenAbility, hidden: true })
  return list
}
</script>

<template>
  <article class="overflow-hidden rounded-lg border border-zinc-800 bg-zinc-900">
    <div class="h-0.5" :class="REGION_ACCENTS[zone.region]?.bar ?? 'bg-zinc-700'" />
    <header class="flex items-center justify-between gap-2 border-b border-zinc-800 px-4 py-3">
      <div class="flex min-w-0 items-baseline gap-2">
        <h2 class="truncate text-sm font-semibold text-zinc-50">{{ zone.location }}</h2>
        <span class="shrink-0 text-xs font-medium" :class="REGION_ACCENTS[zone.region]?.text ?? 'text-zinc-400'">{{ REGION_LABELS[locale][zone.region] ?? zone.region }}</span>
      </div>

      <span
        v-if="zone.avgExp"
        class="chip ml-auto border-amber-500/25 bg-amber-500/10 font-medium tabular-nums text-amber-300"
        :title="avgExpDetail"
      >
        ≈ {{ zone.avgExp.value.toLocaleString(locale) }} {{ t.avgExpShort }}
        <span class="sr-only">— {{ avgExpDetail }}</span>
      </span>

      <button
        type="button"
        class="-m-1.5 shrink-0 rounded p-1.5"
        :class="favorite ? 'text-amber-400' : 'text-zinc-400 hover:text-zinc-100'"
        :title="favorite ? t.favoriteRemove : t.favoriteAdd"
        :aria-label="favorite ? t.favoriteRemove : t.favoriteAdd"
        :aria-pressed="favorite"
        @click="toggleFavorite(zone.region, zone.locationKey)"
      >
        <svg class="h-4 w-4" viewBox="0 0 16 16" :fill="favorite ? 'currentColor' : 'none'" stroke="currentColor" stroke-width="1.25" stroke-linejoin="round" aria-hidden="true">
          <path d="M8 1.75l1.9 3.86 4.26.62-3.08 3 .73 4.24L8 11.47l-3.81 2 .73-4.24-3.08-3 4.26-.62L8 1.75z" />
        </svg>
      </button>
    </header>

    <ul class="divide-y divide-zinc-800">
      <li
        v-for="entry in zone.entries"
        :key="`${entry.pokemonId}-${entry.hordeSize}-${entry.encounterType}`"
        class="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-start sm:gap-4"
      >
        <div class="flex min-w-0 flex-1 gap-3">
          <PokemonSprite :pokemon-id="entry.pokemonId" :pokemon-name="entry.pokemonName" />

          <div class="min-w-0 flex-1">
            <div class="flex flex-wrap items-center gap-x-2 gap-y-1">
              <p class="text-sm font-medium text-zinc-50">{{ entry.pokemonName }}</p>
              <TypeBadge v-for="tp in entry.types" :key="tp" :type="tp" />
            </div>

            <p class="mt-1 text-xs text-zinc-400">
              <span v-for="(ab, i) in entryAbilities(entry)" :key="ab.name">
                <span v-if="i > 0">, </span>{{ abilityLabel(locale, ab.name) }}<span v-if="ab.hidden">{{ t.hiddenAbilitySuffix }}</span>
              </span>
            </p>
            <p v-if="entry.eggGroups.length" class="text-xs text-zinc-400">
              {{ t.eggGroupsPrefix }} {{ entry.eggGroups.map(eg => eggGroupLabel(locale, eg)).join(', ') }}
            </p>

            <div class="mt-2 flex flex-wrap gap-1.5">
              <span class="chip" :class="ENCOUNTER_TYPE_COLORS[entry.encounterType]">{{ ENCOUNTER_TYPE_LABELS[locale][entry.encounterType] ?? entry.encounterType }}</span>
              <span
                v-if="entry.hordeSize"
                class="chip font-medium"
                :class="entry.hordeSize === 5 ? 'border-rose-500/25 bg-rose-500/10 text-rose-300' : 'border-sky-500/25 bg-sky-500/10 text-sky-300'"
              >
                Horde ×{{ entry.hordeSize }}
              </span>
              <span class="chip tabular-nums">{{ t.levelPrefix }} {{ entry.minLevel }}–{{ entry.maxLevel }}</span>
              <span v-if="entry.hordeSize && entry.evYields.length" class="chip border-emerald-500/25 bg-emerald-500/10 font-medium text-emerald-300" :title="t.evPerHordeTooltip">
                <span v-for="(ev, i) in entry.evYields" :key="ev.stat">
                  <span v-if="i > 0">, </span>+{{ ev.amount * entry.hordeSize }} {{ EV_STAT_LABELS[locale][ev.stat] }}
                </span>
              </span>
              <span v-if="entry.expEstimate" class="chip border-amber-500/25 bg-amber-500/10 font-medium tabular-nums text-amber-300" :title="t.expTooltip">
                ≈ {{ entry.expEstimate.toLocaleString(locale) }} EXP
              </span>
            </div>
          </div>
        </div>

        <table class="ml-[3.75rem] shrink-0 self-start text-xs tabular-nums sm:ml-0">
          <thead>
            <tr class="text-[10px] uppercase tracking-wide text-zinc-400">
              <th class="pr-2 text-left font-normal"><span class="sr-only">{{ t.labelSeason }}</span></th>
              <th class="w-12 pb-1 text-center font-medium">{{ t.rarityMorning }}</th>
              <th class="w-12 pb-1 text-center font-medium">{{ t.rarityDay }}</th>
              <th class="w-12 pb-1 text-center font-medium">{{ t.rarityNight }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="sr in entry.seasonRarities" :key="sr.season">
              <th class="pr-2 text-left font-normal text-zinc-400" :title="SEASON_LABELS[locale][sr.season]">{{ SEASON_SHORT_LABELS[locale][sr.season] }}</th>
              <td><RarityCell :zone="zone" :entry="entry" :season="sr.season" time-of-day="morning" :value="sr.rarity.morning" /></td>
              <td><RarityCell :zone="zone" :entry="entry" :season="sr.season" time-of-day="day" :value="sr.rarity.day" /></td>
              <td><RarityCell :zone="zone" :entry="entry" :season="sr.season" time-of-day="night" :value="sr.rarity.night" /></td>
            </tr>
          </tbody>
        </table>
      </li>
    </ul>
  </article>
</template>
