<script setup lang="ts">
defineProps<{ title: string, text: string }>()
</script>

<template>
  <div class="rounded-lg border border-dashed border-zinc-800 px-6 py-16 text-center">
    <p class="font-medium text-zinc-100">{{ title }}</p>
    <p class="mx-auto mt-1 max-w-md text-balance text-sm text-zinc-400">{{ text }}</p>
    <slot />
  </div>
</template>
