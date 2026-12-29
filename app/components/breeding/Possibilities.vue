<script setup lang="ts">
import { popcount } from '~/utils/breeding'
import type { FamilyPossibilities, Possibility } from '~/utils/breeding'

defineProps<{ results: FamilyPossibilities[] }>()
const emit = defineEmits<{ (e: 'open', possibility: Possibility): void }>()

const { project, b, dex, speciesName, moveName, natureName } = useBreeding()

const MAX_ROWS = 3
const expanded = ref(new Set<number>())
function rows(r: FamilyPossibilities) {
  return expanded.value.has(r.base) ? r.options : r.options.slice(0, MAX_ROWS)
}

// Name the card after what the egg ends up as: Garchomp rather than Gible,
// but Eevee when it could be any of seven.
function finals(base: number) {
  return dex.value!.families.get(base)!.finals
}
function title(base: number) {
  const list = finals(base)
  return speciesName(list.length === 1 ? list[0]! : base)
}
</script>

<template>
  <section>
    <h2 class="mb-3 flex items-baseline gap-3 text-base font-semibold text-zinc-50">
      {{ b.resultsTitle }} <span class="text-sm font-normal text-zinc-400">{{ b.families(results.length) }}</span>
    </h2>
    <ul class="grid gap-4 xl:grid-cols-2">
      <li v-for="r in results" :key="r.base" class="flex flex-col rounded-lg border border-zinc-800 bg-zinc-900">
        <div class="flex items-center gap-3 p-4 pb-3">
          <PokemonSprite :pokemon-id="finals(r.base).length === 1 ? finals(r.base)[0]! : r.base" :pokemon-name="title(r.base)" :shiny="project.shiny" size="h-16 w-16" />
          <div class="min-w-0">
            <h3 class="truncate text-lg font-semibold text-zinc-50">{{ title(r.base) }}</h3>
            <div v-if="finals(r.base).length > 1" class="flex flex-wrap items-center gap-x-1 text-xs text-zinc-400">
              {{ b.canBecome }}
              <PokemonSprite v-for="id in finals(r.base)" :key="id" class="!bg-transparent" :pokemon-id="id" :pokemon-name="speciesName(id)" :shiny="project.shiny" size="h-7 w-7" />
            </div>
          </div>
        </div>

        <button
          v-for="(p, i) in rows(r)"
          :key="i"
          type="button"
          class="group grid gap-x-4 gap-y-2 border-t border-zinc-800 px-4 py-3 text-left transition-colors hover:bg-zinc-800/50 sm:grid-cols-[minmax(0,1fr)_14rem] sm:items-center"
          @click="emit('open', p)"
        >
          <span class="min-w-0 text-sm">
            <span class="font-medium text-zinc-100">
              {{ [b.ofThirtyOne(popcount(p.target.mask)), p.target.nature && natureName(p.target.nature), ...p.target.moves.map(moveName)].filter(Boolean).join(' · ') }}
            </span>
            <span class="block text-xs text-zinc-400">{{ b.breeds(p.plan.breeds) }}, {{ b.fromOwned(p.plan.used.length) }}</span>
          </span>
          <BreedingIvStrip :mask="p.plan.root.mask" :odds="p.plan.root.kind === 'breed' ? p.plan.root.odds : undefined" />
        </button>

        <button
          v-if="rows(r).length < r.options.length"
          type="button"
          class="border-t border-zinc-800 px-4 py-2 text-left text-xs text-zinc-300 hover:text-zinc-50"
          @click="expanded.add(r.base)"
        >
          {{ b.moreCombinations(r.options.length - MAX_ROWS) }}
        </button>
      </li>
    </ul>
  </section>
</template>
