<script setup lang="ts">
import { BRACE_LABELS } from '~/i18n/breeding'
import { IV_COLORS } from '~/utils/types'
import type { BreedNode, HeldItem, PlanNode } from '~/utils/breeding'

// One breed: both parents above, the egg below. The three IV strips share the
// same columns, so each stat reads top to bottom.
const props = defineProps<{ node: BreedNode, count?: number, final?: boolean }>()

const { locale } = useLocale()
const { b, dex, speciesName, moveName, natureName, nodeSpecies, nodeName, breedingStage, family } = useBreeding()

const parents = computed(() => ([[props.node.a, props.node.itemA], [props.node.b, props.node.itemB]] as [PlanNode, HeldItem][]).map(([node, item]) => ({
  node,
  item,
  species: nodeSpecies(node),
  itemLabel: item?.type === 'brace' ? BRACE_LABELS[locale.value][item.stat]! : item ? b.value.everstone : b.value.noItem,
  itemColor: item?.type === 'brace' ? IV_COLORS[item.stat]! : item ? '#e4e4e7' : null,
})))

const notes = computed(() => {
  const out: string[] = []
  for (const p of parents.value) {
    if (p.node.kind !== 'owned' && !p.node.groups && dex.value!.species.get(p.species)!.eggGroups.includes('cannot breed')) {
      const note = b.value.evolveFirst(speciesName(p.species), speciesName(breedingStage(p.node.base)))
      if (!out.includes(note)) out.push(note)
    }
  }
  if (props.node.a.sex === 'any') out.push(b.value.eitherSex)
  const { sex } = props.node
  if ((sex === 'm' || sex === 'f') && family(props.node.base).sexes === 'both') out.push(b.value.chooseSex(sex === 'f' ? '♀' : '♂'))
  if (props.node.uncertainMoves.length) out.push(b.value.uncertain(props.node.uncertainMoves.map(moveName).join(', ')))
  return out
})
</script>

<template>
  <article class="rounded-lg border border-zinc-800 bg-zinc-900">
    <header v-if="$slots.default || (count ?? 1) > 1" class="flex items-center justify-between gap-3 px-4 pt-3 text-xs font-medium text-zinc-400">
      <span><slot /></span>
      <span v-if="(count ?? 1) > 1" class="rounded bg-zinc-800 px-1.5 py-0.5 tabular-nums text-zinc-200">×{{ count }}</span>
    </header>

    <div class="space-y-3 p-4">
      <div v-for="(p, i) in parents" :key="i" class="grid items-center gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,18rem)] sm:gap-4">
        <div class="flex min-w-0 items-center gap-3">
          <BreedingNodeSprite :node="p.node" size="h-10 w-10" />
          <div class="min-w-0 text-sm">
            <p class="truncate font-medium text-zinc-100">
              {{ nodeName(p.node) }} <BreedingSexMark :sex="p.node.sex" />
              <span v-if="p.node.kind !== 'breed'" class="ml-1 text-xs font-normal" :class="p.node.kind === 'owned' ? 'text-amber-300' : 'text-zinc-400'">
                {{ p.node.kind === 'owned' ? b.legendOwned : b.legendFind }}
              </span>
            </p>
            <p class="flex flex-wrap items-center gap-x-1.5 text-xs text-zinc-400">
              <span v-if="p.itemColor" class="h-2 w-2 rounded-full" :style="{ background: p.itemColor }" aria-hidden="true" />
              <span :class="p.item && 'text-zinc-200'">{{ p.item ? `${b.holds} ${p.itemLabel}` : p.itemLabel }}</span>
              <span v-if="p.node.nature">· {{ natureName(p.node.nature) }}</span>
              <span v-if="p.node.moves.length">· {{ p.node.moves.map(moveName).join(', ') }}</span>
            </p>
          </div>
        </div>
        <BreedingIvStrip :mask="p.node.mask" :braced="p.item?.type === 'brace' ? p.item.stat : null" />
      </div>
    </div>

    <div class="grid items-center gap-2 border-t border-zinc-800 bg-zinc-950/40 p-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,18rem)] sm:gap-4">
      <div class="flex min-w-0 items-center gap-3">
        <BreedingNodeSprite :node="node" size="h-10 w-10" />
        <div class="min-w-0 text-sm">
          <p class="truncate font-semibold text-zinc-50">
            {{ b.egg }}{{ b.colon }}{{ node.groups ? b.motherSpecies : speciesName(node.base) }} <BreedingSexMark v-if="node.sex !== 'any'" :sex="node.sex" />
          </p>
          <p v-if="node.nature || node.moves.length" class="text-xs text-zinc-300">
            {{ [node.nature && natureName(node.nature), ...node.moves.map(moveName)].filter(Boolean).join(' · ') }}
          </p>
        </div>
      </div>
      <BreedingIvStrip :mask="node.mask" :odds="node.odds" />
    </div>

    <ul v-if="notes.length" class="space-y-1 border-t border-zinc-800 px-4 py-3 text-xs leading-relaxed text-zinc-300">
      <li v-for="note in notes" :key="note">{{ note }}</li>
    </ul>
  </article>
</template>
