<script setup lang="ts">
import { displayedRate } from '~/utils/types'
import type { Zone, ZoneEntry, Season, TimeOfDay } from '~/utils/types'

const props = defineProps<{
  zone: Zone
  entry: ZoneEntry
  season: Season
  timeOfDay: TimeOfDay
  value: string
}>()

const { siblingsFor } = useEncounters()
const { toggle, isOpen } = useRarityTooltip()
const { t } = useLocale()

const siblings = computed(() => siblingsFor(props.zone, props.entry, props.season, props.timeOfDay))

// Raw values from the data, made readable: horde shares become a share among
// hordes, and the non-numeric markers get a localized label.
function format(value: string) {
  if (value === '--') return '—'
  if (value === 'Lure') return t.value.rarityLure
  if (value === 'Special') return t.value.raritySpecial
  return displayedRate(value, props.entry.encounterType, !!props.entry.hordeSize)
}

const label = computed(() => format(props.value))
const absent = computed(() => props.value === '--')

const cellId = computed(() =>
  `${props.zone.region}|${props.zone.locationKey}|${props.entry.pokemonId}|${props.entry.hordeSize}|${props.entry.encounterType}|${props.season}|${props.timeOfDay}`,
)

// Center the popup under the middle column, but keep it anchored to the
// outer columns so it can't spill past the edge of the screen/card.
const alignClass = computed(() => {
  if (props.timeOfDay === 'morning') return 'left-0'
  if (props.timeOfDay === 'night') return 'right-0'
  return 'left-1/2 -translate-x-1/2'
})
</script>

<template>
  <div class="group relative text-center">
    <button
      v-if="siblings.length"
      type="button"
      class="cursor-help border-0 bg-transparent p-0 text-zinc-300 underline decoration-dotted decoration-zinc-600 underline-offset-2"
      @click.stop="toggle(cellId)"
    >
      {{ label }}
    </button>
    <span v-else-if="absent" class="text-zinc-600" :title="t.rarityAbsent"><span aria-hidden="true">{{ label }}</span><span class="sr-only">{{ t.rarityAbsent }}</span></span>
    <span v-else class="text-zinc-300">{{ label }}</span>

    <div
      v-if="siblings.length"
      class="absolute top-full z-10 w-52 rounded border border-zinc-700 bg-zinc-950 p-2 text-left normal-case tracking-normal text-zinc-300 shadow-lg group-hover:block"
      :class="[alignClass, isOpen(cellId) ? 'block' : 'hidden']"
      @click.stop
    >
      <p class="mb-1 text-[10px] uppercase tracking-wide text-zinc-400">{{ t.alsoHere }}</p>
      <p v-for="s in siblings" :key="s.pokemonId" class="flex justify-between gap-2 text-xs">
        <span>{{ s.pokemonName }}</span>
        <span class="text-zinc-400">{{ format(s.rate) }}</span>
      </p>
    </div>
  </div>
</template>
