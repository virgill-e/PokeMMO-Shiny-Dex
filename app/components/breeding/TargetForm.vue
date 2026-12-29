<script setup lang="ts">
const { project, b, dex, speciesName, moveName, family, setTargetSpecies } = useBreeding()

const target = computed(() => project.value.target)
const eggMoves = computed(() => (target.value.speciesId && dex.value ? [...family(target.value.speciesId).eggMoves.keys()] : [])
  .sort((x, y) => moveName(x).localeCompare(moveName(y))))

// Bits follow IV_STATS: HP, Atk, Def, SpA, SpD, Spe.
const PRESETS = computed(() => [
  { label: b.value.presetPhysical, mask: ALL_IVS & ~(1 << 3) },
  { label: b.value.presetSpecial, mask: ALL_IVS & ~(1 << 1) },
  { label: '6×31', mask: ALL_IVS },
])

function toggleMove(id: number) {
  const { moves } = target.value
  if (moves.includes(id)) target.value.moves = moves.filter(m => m !== id)
  else if (moves.length < MAX_EGG_MOVES) moves.push(id)
}
</script>

<template>
  <div>
    <BreedingSpeciesSearch v-if="!target.speciesId || !dex" :placeholder="b.searchTarget" no-ditto @select="setTargetSpecies" />

    <template v-else>
      <div class="mb-4 flex items-center gap-3">
        <PokemonSprite :pokemon-id="target.speciesId" :pokemon-name="speciesName(target.speciesId)" :shiny="project.shiny" size="h-16 w-16" />
        <div class="min-w-0">
          <p class="truncate text-lg font-semibold text-zinc-50">{{ speciesName(target.speciesId) }}</p>
          <button type="button" class="py-1.5 text-xs text-zinc-400 underline underline-offset-2 hover:text-zinc-100" @click="setTargetSpecies(null)">
            {{ b.changeTarget }}
          </button>
        </div>
      </div>

      <p class="form-label">{{ b.perfectIvs }}</p>
      <BreedingIvStrip editable :mask="target.mask" @update:mask="target.mask = $event" />
      <div class="mb-4 mt-2 flex flex-wrap gap-1.5">
        <button
          v-for="p in PRESETS"
          :key="p.mask"
          type="button"
          class="rounded border px-2 py-1 text-xs"
          :class="target.mask === p.mask ? 'border-amber-400/50 text-amber-200' : 'border-zinc-800 text-zinc-300 hover:border-zinc-600'"
          @click="target.mask = p.mask"
        >
          {{ p.label }}
        </button>
        <button v-if="target.mask" type="button" class="px-2 py-1 text-xs text-zinc-400 hover:text-zinc-100" @click="target.mask = 0">{{ b.clear }}</button>
      </div>

      <label class="form-label" for="target-nature">{{ b.nature }}</label>
      <BreedingNatureSelect id="target-nature" v-model="target.nature" :empty-label="b.anyNature" />

      <template v-if="eggMoves.length">
        <p class="form-label mt-4">{{ b.eggMoves }} <span class="font-normal text-zinc-500">({{ b.eggMovesLimit }})</span></p>
        <div class="flex flex-wrap gap-1.5">
          <button
            v-for="id in eggMoves"
            :key="id"
            type="button"
            class="rounded border px-2 py-1 text-xs transition-colors disabled:opacity-40"
            :class="target.moves.includes(id) ? 'border-amber-400/50 bg-amber-400/15 text-amber-200' : 'border-zinc-800 text-zinc-300 hover:border-zinc-600'"
            :aria-pressed="target.moves.includes(id)"
            :disabled="!target.moves.includes(id) && target.moves.length >= MAX_EGG_MOVES"
            @click="toggleMove(id)"
          >
            {{ moveName(id) }}
          </button>
        </div>
      </template>
    </template>
  </div>
</template>
