<script setup lang="ts">
// Combobox over every Pokemon that can breed. Picking one emits `select` and
// clears the field, ready for the next.
const props = defineProps<{ placeholder: string, noDitto?: boolean, disabled?: boolean }>()
const emit = defineEmits<{ (e: 'select', speciesId: number): void }>()

const { b, dex, speciesName, family } = useBreeding()

const MAX_RESULTS = 8
const id = useId()
const query = ref('')
const open = ref(false)
const active = ref(0)
const input = ref<HTMLInputElement>()

function normalize(s: string) {
  return s.normalize('NFD').replace(/[\u0300-\u036F]/g, '').toLowerCase()
}

const results = computed(() => {
  const q = normalize(query.value.trim())
  if (!q || !dex.value) return []
  const matches: { id: number, name: string, rank: number }[] = []
  for (const s of dex.value.species.values()) {
    const f = family(s.id)
    if (!f.breedable || (props.noDitto && f.ditto)) continue
    const at = [s.nameFr, s.name].map(n => normalize(n).indexOf(q)).filter(i => i >= 0)
    if (at.length) matches.push({ id: s.id, name: speciesName(s.id), rank: Math.min(...at) > 0 ? 1 : 0 })
  }
  return matches.sort((x, y) => x.rank - y.rank || x.id - y.id).slice(0, MAX_RESULTS)
})

watch(query, () => { active.value = 0; open.value = true })

function choose(speciesId: number | undefined) {
  if (!speciesId) return
  emit('select', speciesId)
  query.value = ''
  nextTick(() => { open.value = false })
}

function onKeydown(e: KeyboardEvent) {
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault()
    const n = results.value.length
    if (!open.value) open.value = true
    else if (n) active.value = (active.value + (e.key === 'ArrowDown' ? 1 : n - 1)) % n
  } else if (e.key === 'Enter') {
    e.preventDefault()
    if (open.value) choose(results.value[active.value]?.id)
  } else if (e.key === 'Escape') {
    open.value = false
  }
}

defineExpose({ focus: () => input.value?.focus() })
</script>

<template>
  <div class="relative">
    <input
      ref="input"
      v-model="query"
      type="text"
      role="combobox"
      autocomplete="off"
      class="form-control h-10 disabled:opacity-50"
      :placeholder="placeholder"
      :aria-label="placeholder"
      :aria-expanded="open && query !== ''"
      :aria-controls="`${id}-list`"
      :aria-activedescendant="open && results.length ? `${id}-${active}` : undefined"
      :disabled="disabled || !dex"
      @keydown="onKeydown"
      @focus="open = true"
      @click="open = true"
      @blur="open = false"
    >
    <ul
      v-show="open && query.trim()"
      :id="`${id}-list`"
      role="listbox"
      class="absolute inset-x-0 top-full z-30 mt-1 overflow-hidden rounded-md border border-zinc-700 bg-zinc-900 py-1 shadow-xl"
    >
      <!-- mousedown, not click: it must fire before the input's blur. -->
      <li
        v-for="(r, i) in results"
        :id="`${id}-${i}`"
        :key="r.id"
        role="option"
        :aria-selected="i === active"
        class="flex cursor-pointer items-center gap-2 px-2 py-1 text-sm"
        :class="i === active ? 'bg-zinc-800 text-zinc-50' : 'text-zinc-300'"
        @mousedown.prevent="choose(r.id)"
        @mousemove="active = i"
      >
        <PokemonSprite :pokemon-id="r.id" :pokemon-name="''" :shiny="false" size="h-8 w-8" />
        {{ r.name }}
      </li>
      <li v-if="!results.length" class="px-3 py-2 text-sm text-zinc-400">{{ b.noSpecies }}</li>
    </ul>
  </div>
</template>
