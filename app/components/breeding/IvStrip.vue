<script setup lang="ts">
import { IV_LONG, IV_SHORT } from '~/i18n/breeding'
import { maskHas } from '~/utils/breeding'
import { IV_COLORS } from '~/utils/types'

// The six IVs, always in the same order and colours, everywhere in the
// breeding pages: stacked strips can be compared column by column.
const props = withDefaults(defineProps<{
  mask: number
  odds?: number[]
  // Stat passed by the held Power item, outlined.
  braced?: number | null
  editable?: boolean
  mini?: boolean
}>(), { odds: undefined, braced: null })
const emit = defineEmits<{ (e: 'update:mask', mask: number): void }>()

const { locale } = useLocale()
const { b } = useBreeding()

const cells = computed(() => IV_SHORT[locale.value].map((short, i) => {
  const chance = props.odds?.[i] ?? (maskHas(props.mask, i) ? 1 : 0)
  const color = IV_COLORS[i]!
  return {
    short,
    long: IV_LONG[locale.value][i]!,
    chance,
    percent: `${+(chance * 100).toFixed(1)}%`,
    style: chance === 1
      ? { background: color, borderColor: color, color: '#09090b' }
      : chance > 0
        ? { background: `repeating-linear-gradient(135deg, ${color}38 0 4px, transparent 4px 8px)`, borderColor: `${color}80`, color }
        : {},
  }
}))

const summary = computed(() => {
  const sure = cells.value.filter(c => c.chance === 1).map(c => c.long)
  const maybe = cells.value.filter(c => c.chance > 0 && c.chance < 1).map(c => `${c.long} ${c.percent}`)
  return `IV 31${b.value.colon}${[...sure, ...maybe].join(', ') || '—'}`
})
</script>

<template>
  <div v-if="editable" class="grid grid-cols-6 gap-1">
    <button
      v-for="(cell, i) in cells"
      :key="i"
      type="button"
      class="h-10 rounded border border-zinc-700 bg-zinc-950 text-xs font-semibold text-zinc-400 transition-colors hover:border-zinc-500 hover:text-zinc-200"
      :style="cell.style"
      :aria-pressed="cell.chance === 1"
      :aria-label="`${cell.long} 31`"
      @click="emit('update:mask', mask ^ (1 << i))"
    >
      {{ cell.short }}
    </button>
  </div>

  <div v-else-if="mini" class="flex gap-px" role="img" :aria-label="summary">
    <span v-for="(cell, i) in cells" :key="i" class="h-3 w-1.5 rounded-[1px] border border-transparent bg-zinc-700/70" :style="cell.style" />
  </div>

  <div v-else class="grid grid-cols-6 gap-1" role="img" :aria-label="summary">
    <span
      v-for="(cell, i) in cells"
      :key="i"
      class="flex h-7 items-center justify-center rounded border border-zinc-800 text-[11px] font-semibold tabular-nums text-zinc-500"
      :class="braced === i && 'outline outline-2 outline-offset-1 outline-zinc-100'"
      :style="cell.style"
    >
      {{ cell.chance > 0 && cell.chance < 1 ? cell.percent : cell.short }}
    </span>
  </div>
</template>
