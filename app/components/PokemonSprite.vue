<script setup lang="ts">
import { spriteUrl } from '~/utils/types'

// `shiny` overrides the global sprite toggle; `size` is a Tailwind size class.
const props = withDefaults(defineProps<{ pokemonId: number, pokemonName: string, shiny?: boolean, size?: string }>(), {
  shiny: undefined,
  size: 'h-12 w-12',
})
const globalShiny = useShiny()

const src = computed(() => spriteUrl(props.pokemonId, props.shiny ?? globalShiny.value))
const failed = ref(false)
watch(src, () => { failed.value = false })
</script>

<template>
  <div class="flex shrink-0 items-center justify-center rounded-md bg-zinc-800/60" :class="size">
    <img
      v-if="!failed"
      :src="src"
      :alt="pokemonName"
      width="48"
      height="48"
      loading="lazy"
      class="h-full w-full image-render-pixel"
      @error="failed = true"
    >
    <span v-else class="text-[10px] text-zinc-400">?</span>
  </div>
</template>

<style scoped>
.image-render-pixel {
  image-rendering: pixelated;
}
</style>
