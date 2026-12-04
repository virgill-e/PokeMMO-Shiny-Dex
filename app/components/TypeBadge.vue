<script setup lang="ts">
import { TYPE_COLORS } from '~/utils/types'
import { TYPE_LABELS } from '~/i18n/translations'

defineProps<{ type: string }>()

const { locale } = useLocale()
</script>

<template>
  <span
    class="rounded px-1.5 py-px text-[10px] font-semibold uppercase tracking-wide text-white"
    :class="TYPE_COLORS[type] ?? 'bg-zinc-500'"
  >
    {{ TYPE_LABELS[locale][type] ?? type }}
  </span>
</template>
