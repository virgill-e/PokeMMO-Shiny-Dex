<script setup lang="ts">
// One-shot sweep of sparkles across the screen when shiny sprites are turned
// on, like the star burst on a shiny encounter in the games. Skipped when the
// user prefers reduced motion.
const shiny = useShiny()

interface Star { id: number, left: number, top: number, size: number, delay: number, color: string }

const COLORS = ['#ffffff', '#fef3c7', '#fde68a', '#fcd34d']
const COUNT = 28
const DURATION_MS = 1800

const stars = ref<Star[]>([])
let burst = 0
let timer: ReturnType<typeof setTimeout> | undefined

function play() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

  burst++
  stars.value = Array.from({ length: COUNT }, (_, i) => {
    const left = ((i + Math.random()) / COUNT) * 100
    return {
      id: burst * COUNT + i,
      left,
      top: 8 + Math.random() * 84,
      size: 10 + Math.random() * 14,
      // Wave from left to right, with a little jitter.
      delay: (left / 100) * 0.6 + Math.random() * 0.15,
      color: COLORS[Math.floor(Math.random() * COLORS.length)]!,
    }
  })

  clearTimeout(timer)
  timer = setTimeout(() => { stars.value = [] }, DURATION_MS)
}

watch(shiny, (on) => { if (on) play() })
onBeforeUnmount(() => clearTimeout(timer))
</script>

<template>
  <div v-if="stars.length" class="pointer-events-none fixed inset-0 z-50 overflow-hidden" aria-hidden="true">
    <svg
      v-for="s in stars"
      :key="s.id"
      class="sparkle absolute"
      :style="{ left: `${s.left}%`, top: `${s.top}%`, width: `${s.size}px`, height: `${s.size}px`, animationDelay: `${s.delay}s`, color: s.color }"
      viewBox="0 0 24 24"
    >
      <path d="M12 0c.6 6.2 5.8 11.4 12 12-6.2.6-11.4 5.8-12 12-.6-6.2-5.8-11.4-12-12C6.2 11.4 11.4 6.2 12 0z" fill="currentColor" />
    </svg>
  </div>
</template>

<style scoped>
.sparkle {
  opacity: 0;
  transform: translate(-50%, -50%) scale(0);
  filter: drop-shadow(0 0 4px rgb(253 230 138 / 0.8));
  animation: sparkle 0.9s ease-out forwards;
}

@keyframes sparkle {
  0% { opacity: 0; transform: translate(-50%, -50%) scale(0) rotate(0deg); }
  35% { opacity: 1; transform: translate(-50%, -50%) scale(1) rotate(45deg); }
  100% { opacity: 0; transform: translate(-50%, -80%) scale(0.3) rotate(160deg); }
}
</style>
