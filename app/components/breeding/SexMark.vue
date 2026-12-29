<script setup lang="ts">
import type { PlanNode } from '~/utils/breeding'

// `any`: one of the pair is female and the other male, whichever way round.
defineProps<{ sex: PlanNode['sex'] }>()
</script>

<template>
  <span v-if="sex === 'any'" class="whitespace-nowrap"><span class="text-pink-300">♀</span><span class="text-zinc-500">/</span><span class="text-sky-300">♂</span></span>
  <span v-else-if="sex !== 'n'" :class="sex === 'f' ? 'text-pink-300' : 'text-sky-300'">{{ sex === 'f' ? '♀' : '♂' }}</span>
</template>
