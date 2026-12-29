<script setup lang="ts">
import { IV_SHORT, NATURES } from '~/i18n/breeding'

defineProps<{ modelValue: string | null, emptyLabel: string }>()
defineEmits<{ (e: 'update:modelValue', nature: string | null): void }>()

const { locale } = useLocale()
const { b } = useBreeding()

function effect(n: typeof NATURES[number]) {
  if (n.up === undefined || n.down === undefined) return b.value.neutral
  return `+${IV_SHORT[locale.value][n.up]} −${IV_SHORT[locale.value][n.down]}`
}
</script>

<template>
  <select
    class="form-select"
    :class="modelValue ? 'text-zinc-100' : 'text-zinc-400'"
    :value="modelValue ?? ''"
    :aria-label="b.nature"
    @change="$emit('update:modelValue', ($event.target as HTMLSelectElement).value || null)"
  >
    <option value="">{{ emptyLabel }}</option>
    <option v-for="n in NATURES" :key="n.id" :value="n.id">{{ n[locale] }} ({{ effect(n) }})</option>
  </select>
</template>
