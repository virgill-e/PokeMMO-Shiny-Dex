<script setup lang="ts">
import type { BreedNode, PlanNode } from '~/utils/breeding'

// Pedigree, final Pokemon on the left and its ancestors branching right.
// Recursive: Nuxt registers this component under its own name.
const props = defineProps<{ node: PlanNode, selected: PlanNode | null, parent?: BreedNode }>()
const emit = defineEmits<{ (e: 'select', node: BreedNode): void }>()

const { b, natureName, nodeName } = useBreeding()

const origin = computed(() => ({ owned: b.value.legendOwned, find: b.value.legendFind, breed: b.value.legendBred })[props.node.kind])
const KIND_CLASS = {
  owned: 'border-amber-400/70 bg-amber-400/10',
  find: 'border-dashed border-zinc-600 bg-transparent',
  breed: 'border-zinc-700 bg-zinc-900',
}

// A parent that wasn't bred has no breed of its own: show the one it goes into.
function pick() {
  const target = props.node.kind === 'breed' ? props.node : props.parent
  if (target) emit('select', target)
}
</script>

<template>
  <div class="flex items-center">
    <button
      type="button"
      class="my-0.5 flex h-9 w-[8.5rem] shrink-0 items-center gap-1.5 rounded-md border pl-1 pr-2 transition-colors hover:border-zinc-400"
      :class="[KIND_CLASS[node.kind], selected === node && 'ring-2 ring-zinc-100']"
      :aria-pressed="selected === node"
      :title="`${nodeName(node)}, ${origin}`"
      @click="pick"
    >
      <BreedingNodeSprite class="!bg-transparent" :node="node" size="h-7 w-7" />
      <span class="sr-only">{{ origin }}</span>
      <span class="flex w-6 justify-center text-sm leading-none" :class="node.sex === 'any' && 'text-[11px]'"><BreedingSexMark :sex="node.sex" /></span>
      <BreedingIvStrip mini :mask="node.mask" />
      <span v-if="node.nature" class="ml-auto text-[10px] font-semibold text-zinc-200" :title="natureName(node.nature)">N</span>
      <span v-if="node.moves.length" class="text-[10px] font-semibold text-emerald-300" :class="!node.nature && 'ml-auto'">+{{ node.moves.length }}</span>
    </button>

    <div v-if="node.kind === 'breed'" class="branches">
      <div v-for="(child, i) in [node.a, node.b]" :key="i" class="branch">
        <BreedingTreeNode :node="child" :selected="selected" :parent="node" @select="emit('select', $event)" />
      </div>
    </div>
  </div>
</template>

<style scoped>
.branches {
  position: relative;
  padding-left: 0.75rem;
}

/* Stem from the child to the fork. */
.branches::before {
  position: absolute;
  top: 50%;
  left: 0;
  width: 0.75rem;
  border-top: 1px solid theme('colors.zinc.600');
  content: '';
}

.branch {
  position: relative;
  padding-left: 0.75rem;
}

/* Half of the fork, down (or up) to the middle of each parent. */
.branch::before {
  position: absolute;
  left: 0;
  width: 0.75rem;
  height: 50%;
  border-left: 1px solid theme('colors.zinc.600');
  content: '';
}

.branch:first-child::before {
  bottom: 0;
  border-top: 1px solid theme('colors.zinc.600');
  border-top-left-radius: 4px;
}

.branch:last-child::before {
  top: 0;
  border-bottom: 1px solid theme('colors.zinc.600');
  border-bottom-left-radius: 4px;
}
</style>
