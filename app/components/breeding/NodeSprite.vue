<script setup lang="ts">
import type { PlanNode } from '~/utils/breeding'

// Sprite of a Pokemon in a plan, or a plain egg when any species of the egg
// group does: a sprite there would read as a requirement.
defineProps<{ node: PlanNode, size: string }>()

const { project, nodeName, nodeSpecies } = useBreeding()
</script>

<template>
  <div v-if="node.groups" class="flex shrink-0 items-center justify-center rounded-md bg-zinc-800/60 text-zinc-400" :class="size" role="img" :aria-label="nodeName(node)">
    <svg viewBox="0 0 24 24" class="h-3/5 w-3/5" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round" aria-hidden="true">
      <path d="M12 3c3.6 0 6.5 5.6 6.5 10.2A6.6 6.6 0 0 1 12 20.5a6.6 6.6 0 0 1-6.5-7.3C5.5 8.6 8.4 3 12 3Z" />
      <path d="m5.8 12.5 3-2 3.2 2.5 3.2-2.5 3 2" />
    </svg>
  </div>
  <PokemonSprite v-else :pokemon-id="nodeSpecies(node)" :pokemon-name="nodeName(node)" :shiny="project.shiny" :size="size" />
</template>
