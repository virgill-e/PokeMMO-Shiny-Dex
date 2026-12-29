<script setup lang="ts">
import type { OwnedEntry } from '~/composables/useBreeding'

const props = defineProps<{ mon: OwnedEntry, used: boolean, lonely: boolean }>()

const { project, b, speciesName, moveName, family, knownMoveOptions, duplicateOwned, removeOwned } = useBreeding()

const name = computed(() => speciesName(props.mon.speciesId))
const fixedSex = computed(() => family(props.mon.speciesId).sexes !== 'both' || !['m', 'f'].includes(props.mon.sex))
const moveOptions = computed(() => knownMoveOptions(props.mon.speciesId).filter(id => !props.mon.moves.includes(id)))

// `mon` is an entry of the shared project: edits go through its own ref.
function entry() {
  return project.value.owned.find(o => o.key === props.mon.key)!
}
function addMove(event: Event) {
  const select = event.target as HTMLSelectElement
  const id = Number(select.value)
  if (id && entry().moves.length < MAX_EGG_MOVES) entry().moves.push(id)
  select.value = ''
}
</script>

<template>
  <li class="rounded-lg border bg-zinc-950/40 p-3 transition-colors" :class="used ? 'border-amber-400/50' : 'border-zinc-800'">
    <div class="mb-2 flex items-center gap-2">
      <PokemonSprite :pokemon-id="mon.speciesId" :pokemon-name="name" :shiny="project.shiny" size="h-9 w-9" />
      <p class="min-w-0 flex-1 truncate text-sm font-medium text-zinc-100">
        {{ name }}
        <span v-if="used" class="block text-xs font-normal text-amber-300">{{ b.used }}</span>
      </p>

      <div v-if="!fixedSex" class="flex rounded-md border border-zinc-800">
        <button
          v-for="s in (['f', 'm'] as const)"
          :key="s"
          type="button"
          class="h-8 w-8 rounded text-base leading-none"
          :class="mon.sex === s ? (s === 'f' ? 'bg-pink-400/20 text-pink-300' : 'bg-sky-400/20 text-sky-300') : 'text-zinc-500 hover:text-zinc-200'"
          :aria-pressed="mon.sex === s"
          :aria-label="s === 'f' ? b.female : b.male"
          @click="entry().sex = s"
        >
          {{ s === 'f' ? '♀' : '♂' }}
        </button>
      </div>
      <span v-else class="text-xs text-zinc-400">{{ mon.sex === 'n' ? b.genderless : mon.sex === 'f' ? '♀' : '♂' }}</span>

      <button type="button" class="flex h-8 w-7 items-center justify-center rounded text-zinc-500 hover:text-zinc-100" :aria-label="`${b.duplicate} ${name}`" :title="b.duplicate" @click="duplicateOwned(mon.key)">
        <svg class="h-4 w-4" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" aria-hidden="true"><rect x="5.5" y="5.5" width="8" height="8" rx="1.5" /><path d="M10.5 5.5v-2a1 1 0 0 0-1-1h-6a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2" /></svg>
      </button>
      <button type="button" class="flex h-8 w-7 items-center justify-center rounded text-zinc-500 hover:text-red-300" :aria-label="`${b.remove} ${name}`" :title="b.remove" @click="removeOwned(mon.key)">
        <svg class="h-4 w-4" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" /></svg>
      </button>
    </div>

    <BreedingIvStrip editable :mask="mon.mask" @update:mask="entry().mask = $event" />

    <div class="mt-2 flex gap-2">
      <BreedingNatureSelect class="min-w-0 flex-1" :model-value="mon.nature" :empty-label="b.unknownNature" @update:model-value="entry().nature = $event" />
      <select
        v-if="moveOptions.length && mon.moves.length < MAX_EGG_MOVES"
        class="form-select min-w-0 flex-1 text-zinc-400"
        :aria-label="b.addEggMove"
        @change="addMove"
      >
        <option value="">{{ b.addEggMove }}</option>
        <option v-for="id in moveOptions" :key="id" :value="id">{{ moveName(id) }}</option>
      </select>
    </div>

    <ul v-if="mon.moves.length" class="mt-2 flex flex-wrap gap-1.5">
      <li v-for="id in mon.moves" :key="id">
        <button type="button" class="chip gap-1.5 py-1 text-xs hover:border-zinc-600" :aria-label="`${b.remove} ${moveName(id)}`" @click="entry().moves = entry().moves.filter(m => m !== id)">
          {{ moveName(id) }} <span aria-hidden="true" class="text-zinc-500">×</span>
        </button>
      </li>
    </ul>

    <p v-if="lonely" class="mt-2 text-xs text-zinc-400">{{ b.incompatible }}</p>
  </li>
</template>
