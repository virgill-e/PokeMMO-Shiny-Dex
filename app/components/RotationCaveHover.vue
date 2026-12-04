<script setup lang="ts">
import { TYPE_LABELS } from '~/i18n/translations'
import { ROTATION_CAVE_SHEET_URL } from '~/composables/useRotationCave'
import type { RotationCaveEntry } from '~/composables/useRotationCave'

const { locale, t } = useLocale()
const { data, error, loading, load } = useRotationCave()
const { translate: translatePokemonName } = usePokemonNamesFr()

const open = ref(false)

onMounted(load)

function pokemonName(englishName: string) {
  return locale.value === 'fr' ? translatePokemonName(englishName) : englishName
}

const typeLabel = computed(() => {
  if (!data.value) return ''
  return TYPE_LABELS[locale.value][data.value.typeName.toUpperCase()] ?? data.value.typeName
})

const TIER_COLORS = [
  'bg-fuchsia-900 text-fuchsia-200',
  'bg-rose-900 text-rose-200',
  'bg-orange-900 text-orange-200',
  'bg-amber-900 text-amber-200',
  'bg-lime-900 text-lime-200',
  'bg-emerald-900 text-emerald-200',
  'bg-sky-900 text-sky-200',
  'bg-violet-900 text-violet-200',
]

function tierClass(tier: number | null) {
  if (tier === null) return 'bg-zinc-800 text-zinc-400'
  return TIER_COLORS[Math.min(Math.max(Math.round(tier), 0), TIER_COLORS.length - 1)]
}

const sections = computed<{ label: string, entries: RotationCaveEntry[] }[]>(() => {
  if (!data.value) return []
  return [
    { label: t.value.rotationSingles, entries: data.value.singles },
    { label: t.value.rotationRareSingles, entries: data.value.rareSingles },
    { label: t.value.rotationHordes, entries: data.value.hordes },
  ].filter(s => s.entries.length > 0)
})
</script>

<template>
  <div class="group relative">
    <button
      type="button"
      class="inline-flex h-8 items-center rounded-md border border-zinc-800 px-3 text-sm text-zinc-300 hover:border-zinc-700 hover:text-zinc-100"
      @click="open = !open"
    >
      {{ t.rotationCaveLabel }}
    </button>

    <div
      class="absolute left-0 top-full z-20 mt-1 w-72 rounded-lg border border-zinc-800 bg-zinc-900 p-3 text-left shadow-xl group-hover:block sm:left-auto sm:right-0"
      :class="open ? 'block' : 'hidden'"
    >
      <p v-if="loading" class="text-sm text-zinc-400">{{ t.rotationLoading }}</p>
      <template v-else-if="error || !data">
        <p class="text-sm text-zinc-400">{{ t.rotationError }}</p>
        <a :href="ROTATION_CAVE_SHEET_URL" target="_blank" rel="noopener" class="mt-1 inline-block text-sm text-zinc-400 underline hover:text-zinc-300">
          {{ t.rotationSheetLink }}
        </a>
      </template>

      <template v-else>
        <div class="mb-2 flex items-center justify-between gap-2 border-b border-zinc-800 pb-2">
          <p class="font-semibold text-zinc-100">{{ typeLabel }}</p>
          <span class="rounded border border-emerald-800 px-1.5 py-0.5 text-[10px] font-medium uppercase text-emerald-300">{{ t.rotationCaveActive }}</span>
        </div>

        <div v-for="section in sections" :key="section.label" class="mb-2 last:mb-0">
          <p class="mb-1 text-[10px] uppercase tracking-wide text-zinc-400">{{ section.label }}</p>
          <div v-for="entry in section.entries" :key="entry.name" class="flex items-center justify-between gap-2 py-0.5 text-sm">
            <span class="text-zinc-200">{{ pokemonName(entry.name) }}</span>
            <span class="rounded px-1.5 py-0.5 text-[10px] font-semibold" :class="tierClass(entry.tier)">{{ entry.tier ?? '?' }}</span>
          </div>
        </div>

        <p class="mt-2 border-t border-zinc-800 pt-2 text-[10px] text-zinc-400">
          {{ t.rotationCredit }}
          <a :href="data.sourceUrl" target="_blank" rel="noopener" class="underline hover:text-zinc-300">{{ data.credit }}</a>
        </p>
      </template>
    </div>
  </div>
</template>
