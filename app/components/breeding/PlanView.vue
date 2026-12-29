<script setup lang="ts">
import { BRACE_LABELS } from '~/i18n/breeding'
import { eggGroupLabel } from '~/i18n/translations'
import { planFinds, planSteps } from '~/utils/breeding'
import type { BreedNode, EggMoveGiver, FindNode, Plan } from '~/utils/breeding'
import { IV_COLORS } from '~/utils/types'

const props = defineProps<{ plan: Plan, speciesId: number }>()

const { locale } = useLocale()
const { project, b, dex, speciesName, moveName, natureName, nodeSpecies, nodeName, giversFor, addOwned } = useBreeding()
const encounters = useEncounters()

const root = computed(() => props.plan.root)
const steps = computed(() => planSteps(props.plan))
const generations = computed(() => Math.max(0, ...steps.value.map(s => s.generation)))
const finds = computed(() => planFinds(props.plan))
const items = computed(() => [
  ...props.plan.braces.map((n, i) => ({ label: BRACE_LABELS[locale.value][i]!, count: n, color: IV_COLORS[i]! })),
  { label: b.value.everstone, count: props.plan.everstones, color: '#e4e4e7' },
].filter(i => i.count))

// The tree needs width: small screens start on the step list.
const view = ref<'tree' | 'steps'>('tree')
onMounted(() => { if (!window.matchMedia('(min-width: 768px)').matches) view.value = 'steps' })

const selected = shallowRef<BreedNode | null>(null)
watch(root, (node) => { selected.value = node.kind === 'breed' ? node : null }, { immediate: true })

const MAX_GIVERS = 3
function giverLabel(g: EggMoveGiver) {
  const how = g.how ? b.value.how[g.how] : b.value.level(g.level ?? 1)
  return `${[g.id, ...(g.via ?? [])].map(speciesName).join(' ← ')} (${how})`
}
function giversLabel(node: FindNode) {
  const givers = giversFor(node)
  const shown = givers.slice(0, MAX_GIVERS).map(giverLabel).join(', ')
  return givers.length > MAX_GIVERS ? `${shown} ${b.value.others(givers.length - MAX_GIVERS)}` : shown
}

type EncounterLink = { label: string, mode: 'hordes' | 'singles', pokemon?: string, egg?: string }

// Where to look: the closest family member listed in the encounter finder, or
// everything of the egg group when the species is free.
function wildLinks(node: FindNode): EncounterLink[] {
  if (node.groups) {
    return node.groups.map(egg => ({ label: eggGroupLabel(locale.value, egg), mode: 'hordes', egg }))
  }
  const id = nodeSpecies(node)
  const family = dex.value!.families.get(dex.value!.species.get(id)!.base)!
  const candidates = [id, ...family.members].map(m => dex.value!.species.get(m)!)
  for (const mode of ['hordes', 'singles'] as const) {
    const found = candidates.find(s => s.wild.includes(mode))
    if (found) return [{ label: b.value.whereToFind, mode, pokemon: speciesName(found.id) }]
  }
  return []
}
function showEncounters(link: EncounterLink) {
  encounters.resetFilters()
  encounters.search.value = link.pokemon ?? ''
  encounters.eggGroup.value = link.egg ?? 'all'
  encounters.setMode(link.mode)
}

function linkTarget(link: EncounterLink) {
  return { path: '/', query: { mode: link.mode, pokemon: link.pokemon, egg: link.egg } }
}

// Imposed species first, then one block per set of egg groups.
const findSections = computed(() => {
  const sections = new Map<string, { groups?: string[], finds: { node: FindNode, count: number }[] }>()
  for (const f of finds.value) {
    const key = f.node.groups?.join() ?? ''
    if (!sections.has(key)) sections.set(key, { groups: f.node.groups, finds: [] })
    sections.get(key)!.finds.push(f)
  }
  return [...sections.values()]
})

// The one female the species comes from. Any will do: clicking what yours has
// adds her to the list, and the plan is rebuilt around her.
function isMother(node: FindNode, count: number) {
  return count === 1 && node.role === 'line' && node.sex === 'f' && !node.groups && !node.moves.length && project.value.owned.length < MAX_OWNED
}

const freeNote = computed(() => {
  const free = finds.value.filter(f => f.node.groups)
  if (!free.length) return ''
  return [
    b.value.freeSpeciesNote,
    free.some(f => f.node.sex === 'any') && b.value.eitherSexNote,
    free.some(f => f.node.groups!.length > 1) && b.value.sameGroupNote,
  ].filter(Boolean).join(' ')
})
</script>

<template>
  <section class="space-y-4">
    <div class="flex flex-wrap items-center gap-x-6 gap-y-4 rounded-lg border border-zinc-800 bg-zinc-900 p-4">
      <PokemonSprite :pokemon-id="speciesId" :pokemon-name="speciesName(speciesId)" :shiny="project.shiny" size="h-20 w-20" />
      <div class="min-w-[13rem] flex-1">
        <h2 class="text-xl font-semibold text-zinc-50">{{ speciesName(speciesId) }}</h2>
        <p class="mb-2 text-sm text-zinc-300">
          {{ [root.nature && natureName(root.nature), ...root.moves.map(moveName)].filter(Boolean).join(' · ') || b.anyNature }}
        </p>
        <BreedingIvStrip class="max-w-xs" :mask="root.mask" :odds="root.kind === 'breed' ? root.odds : undefined" />
      </div>
      <dl v-if="root.kind === 'breed'" class="flex gap-6 text-sm text-zinc-400">
        <div v-for="stat in [{ n: plan.breeds, label: b.breeds(plan.breeds) }, { n: plan.finds, label: b.finds(plan.finds) }, { n: plan.used.length, label: b.usedCount(plan.used.length) }]" :key="stat.label">
          <dt class="sr-only">{{ stat.label }}</dt>
          <dd aria-hidden="true"><span class="block text-2xl font-semibold tabular-nums text-zinc-50">{{ stat.n }}</span>{{ stat.label.replace(/^\d+ /, '') }}</dd>
        </div>
      </dl>
      <div v-else class="max-w-xs text-sm">
        <p class="font-medium text-zinc-100">{{ root.kind === 'owned' ? b.alreadyOwned : b.oneFind }}</p>
        <p class="text-zinc-400">{{ root.kind === 'owned' ? b.alreadyOwnedHint : b.oneFindHint }}</p>
      </div>
    </div>

    <template v-if="root.kind !== 'owned'">
      <div class="grid gap-4 xl:grid-cols-[minmax(0,1fr)_17rem]">
        <div class="rounded-lg border border-zinc-800 p-4">
          <h3 class="mb-3 text-sm font-semibold text-zinc-100">{{ b.toFind }}</h3>
          <p v-if="!finds.length" class="text-sm text-zinc-400">{{ b.nothingToFind }}</p>
          <div v-for="(section, s) in findSections" v-else :key="s" :class="s ? 'mt-3 border-t border-zinc-800/70 pt-3' : ''">
            <div v-if="section.groups" class="mb-2 flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm">
              <p class="mr-auto text-zinc-100">{{ nodeName(section.finds[0]!.node) }}<span class="text-zinc-400">, {{ b.anySpecies }}</span></p>
              <p class="flex flex-wrap gap-x-2 text-xs text-zinc-400">
                <span>{{ b.whereToFind }}{{ b.colon }}</span>
                <NuxtLink v-for="link in wildLinks(section.finds[0]!.node)" :key="link.label" class="text-zinc-300 underline underline-offset-2 hover:text-zinc-50" :to="linkTarget(link)" @click="showEncounters(link)">{{ link.label }}</NuxtLink>
              </p>
            </div>
            <ul class="divide-y divide-zinc-800/70">
              <li v-for="({ node, count }, i) in section.finds" :key="i" class="flex flex-wrap items-center gap-x-3 gap-y-2 py-2 first:pt-0 last:pb-0">
                <span class="w-7 text-right text-sm font-semibold tabular-nums text-zinc-100">{{ count }}×</span>
                <BreedingNodeSprite :node="node" size="h-9 w-9" />
                <div class="flex-1 text-sm" :class="node.groups && !node.nature ? 'min-w-[1.5rem]' : 'min-w-[7rem]'">
                  <p class="text-zinc-100">
                    <template v-if="!node.groups">{{ nodeName(node) }}</template>
                    {{ ' ' }}<BreedingSexMark v-if="node.groups || node.sex !== 'any'" :sex="node.sex" />
                    <span v-if="node.nature" class="text-zinc-300"> · {{ natureName(node.nature) }}</span>
                  </p>
                  <p v-if="node.moves.length" class="text-xs text-zinc-400">
                    <span class="text-emerald-300">{{ b.knows }} {{ node.moves.map(moveName).join(', ') }}</span>{{ b.colon }}{{ giversLabel(node) }}
                  </p>
                </div>
                <BreedingIvStrip v-if="isMother(node, count)" editable class="w-48" :mask="node.mask" @update:mask="addOwned(nodeSpecies(node), $event ^ node.mask)" />
                <BreedingIvStrip v-else-if="node.mask" class="w-48" :mask="node.mask" />
                <span v-else class="w-48 text-xs text-zinc-400">{{ b.freeIvs }}</span>
                <span class="text-xs sm:w-20" :class="node.groups && 'hidden sm:block'">
                  <template v-if="!node.groups">
                    <NuxtLink v-for="link in wildLinks(node)" :key="link.label" class="text-zinc-300 underline underline-offset-2 hover:text-zinc-50" :to="linkTarget(link)" @click="showEncounters(link)">{{ link.label }}</NuxtLink>
                  </template>
                </span>
                <p v-if="isMother(node, count)" class="basis-full text-xs leading-relaxed text-zinc-300">
                  {{ b.ownMother(nodeName(node)) }}
                  <button type="button" class="py-1 underline underline-offset-2 hover:text-zinc-50" @click="addOwned(nodeSpecies(node))">{{ b.ownMotherPlain }}</button>
                </p>
              </li>
            </ul>
          </div>
          <p v-if="freeNote" class="mt-3 border-t border-zinc-800/70 pt-3 text-xs leading-relaxed text-zinc-300">{{ freeNote }}</p>
        </div>

        <div class="rounded-lg border border-zinc-800 p-4">
          <h3 class="mb-3 text-sm font-semibold text-zinc-100">{{ b.items }}</h3>
          <p v-if="!items.length" class="text-sm text-zinc-400">{{ b.noItems }}</p>
          <ul v-else class="space-y-1.5 text-sm">
            <li v-for="item in items" :key="item.label" class="flex items-center gap-2">
              <span class="h-2.5 w-2.5 rounded-full" :style="{ background: item.color }" aria-hidden="true" />
              <span class="flex-1 text-zinc-300">{{ item.label }}</span>
              <span class="font-semibold tabular-nums text-zinc-100">{{ item.count }}</span>
            </li>
          </ul>
        </div>
      </div>

      <template v-if="root.kind === 'breed'">
        <div class="flex flex-wrap items-center justify-between gap-3 pt-2">
          <div class="inline-flex rounded-md border border-zinc-800 bg-zinc-900 p-0.5" role="tablist">
            <button
              v-for="v in (['tree', 'steps'] as const)"
              :key="v"
              type="button"
              role="tab"
              :aria-selected="view === v"
              class="h-8 rounded px-3 text-sm transition-colors"
              :class="view === v ? 'bg-zinc-700/70 font-medium text-zinc-50' : 'text-zinc-400 hover:text-zinc-100'"
              @click="view = v"
            >
              {{ b[v] }}
            </button>
          </div>
          <p class="text-xs text-zinc-400">{{ b.parentsUsed }} {{ b.chanceNote }}</p>
        </div>

        <template v-if="view === 'tree'">
          <BreedingStepCard v-if="selected" :node="selected" class="md:sticky md:top-3 md:z-10 md:shadow-xl md:shadow-zinc-950">
            {{ b.selected }}
          </BreedingStepCard>
          <div class="rounded-lg border border-zinc-800">
            <div class="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-zinc-800 px-4 py-2 text-xs text-zinc-400">
              <span class="flex items-center gap-1.5"><i class="h-3 w-4 rounded-sm border border-amber-400/70 bg-amber-400/10" />{{ b.legendOwned }}</span>
              <span class="flex items-center gap-1.5"><i class="h-3 w-4 rounded-sm border border-dashed border-zinc-600" />{{ b.legendFind }}</span>
              <span class="flex items-center gap-1.5"><i class="h-3 w-4 rounded-sm border border-zinc-700 bg-zinc-900" />{{ b.legendBred }}</span>
              <span class="ml-auto hidden md:inline">{{ b.selectHint }}</span>
            </div>
            <div class="overflow-x-auto p-4">
              <BreedingTreeNode :node="root" :selected="selected" @select="selected = $event" />
            </div>
          </div>
        </template>

        <ol v-else class="space-y-3">
          <li v-for="(step, i) in steps" :key="i">
            <BreedingStepCard :node="step.node" :count="step.count">
              {{ i + 1 }}. {{ b.generation(step.generation, generations) }}
            </BreedingStepCard>
          </li>
        </ol>

        <p v-if="speciesId !== root.base" class="text-sm text-zinc-300">{{ b.evolveFinal(speciesName(root.base), speciesName(speciesId)) }}</p>
      </template>
    </template>
  </section>
</template>
