<script setup lang="ts">
import { canBreed } from '~/utils/breeding'
import type { FamilyPossibilities, Plan, Possibility } from '~/utils/breeding'
import type { BreedingMode } from '~/composables/useBreeding'

const { project, b, dex, load, family, addOwned, setTargetSpecies, toQuery, fromQuery, askPlan, askPossibilities } = useBreeding()
const { t } = useLocale()

useHead({ title: () => `Breeding · ${t.value.appTitle}` })

const MODES = computed<{ value: BreedingMode, label: string }[]>(() => [
  { value: 'goal', label: b.value.modeGoal },
  { value: 'box', label: b.value.modeBox },
])

const loadFailed = ref(false)
const failed = ref(false)
const computing = ref(false)
const plan = shallowRef<Plan | null>(null)
const possibilities = shallowRef<FamilyPossibilities[]>([])
const opened = shallowRef<Possibility | null>(null)
// Owned Pokemon the current plan uses, by key: the plan only knows positions
// in the list it was computed from.
const usedKeys = shallowRef(new Set<number>())
const settled = ref(false)

const target = computed(() => project.value.target)
const hasCriteria = computed(() => target.value.mask > 0 || !!target.value.nature || target.value.moves.length > 0)
const wantsPlan = computed(() => project.value.mode === 'goal' && !!target.value.speciesId && hasCriteria.value)
const wantsBox = computed(() => project.value.mode === 'box' && project.value.owned.length > 0)

function isLonely(key: number) {
  if (!dex.value || project.value.mode !== 'box' || project.value.owned.length < 2) return false
  const mon = project.value.owned.find(o => o.key === key)!
  return !project.value.owned.some(o => o !== mon && canBreed(dex.value!, o, mon))
}

async function compute() {
  if (!dex.value) return
  failed.value = false
  if (!wantsPlan.value && !wantsBox.value) {
    plan.value = null
    possibilities.value = []
    opened.value = null
    usedKeys.value = new Set()
    settled.value = false
    return
  }
  const keys = project.value.owned.map(o => o.key)
  computing.value = true
  try {
    if (wantsPlan.value) {
      const { speciesId, mask, nature, moves } = target.value
      const result = await askPlan({ base: family(speciesId!).base, mask, nature, moves })
      if (result === undefined) return
      plan.value = result
      usedKeys.value = new Set(result?.used.map(i => keys[i]!))
    } else {
      const result = await askPossibilities()
      if (result === undefined) return
      possibilities.value = result
      opened.value = null
      usedKeys.value = new Set()
    }
    computing.value = false
    settled.value = true
  } catch {
    failed.value = true
    computing.value = false
  }
}

function open(p: Possibility) {
  opened.value = p
  usedKeys.value = new Set(p.plan.used.map(i => project.value.owned[i]?.key ?? -1))
  window.scrollTo({ top: 0 })
}
function closeOpened() {
  opened.value = null
  usedKeys.value = new Set()
}
function makeTarget(p: Possibility) {
  project.value.target = { speciesId: finalSpecies(p.target.base), mask: p.target.mask, nature: p.target.nature, moves: [...p.target.moves] }
  project.value.mode = 'goal'
}
function finalSpecies(base: number) {
  const { finals } = dex.value!.families.get(base)!
  return finals.length === 1 ? finals[0]! : base
}

function showExample() {
  // Garchomp, 5x31 without Sp. Atk, Jolly, with a 3x31 Gabite to start from.
  setTargetSpecies(445)
  Object.assign(target.value, { mask: 55, nature: 'jolly' })
  if (!project.value.owned.length) {
    addOwned(444)
    project.value.owned[0]!.mask = 35
  }
}

let timer: ReturnType<typeof setTimeout> | undefined
// Watchers created after an await aren't tied to the component: stop them by hand.
const scope = effectScope()
async function start() {
  loadFailed.value = false
  try {
    await load()
  } catch {
    loadFailed.value = true
    return
  }
  if (!scope.active) return
  fromQuery(window.location.search)
  scope.run(watchProject)
  compute()
}

function watchProject() {
  watch(project, () => {
    const query = toQuery()
    history.replaceState(history.state, '', query ? `${window.location.pathname}?${query}` : window.location.pathname)
  }, { deep: true, immediate: true })
  watch([() => project.value.mode, () => JSON.stringify([project.value.shiny, project.value.owned, target.value])], ([mode], [before]) => {
    // Results of the other mode would be wrong here: drop them at once.
    if (mode !== before) {
      settled.value = false
      plan.value = null
      possibilities.value = []
      opened.value = null
    }
    clearTimeout(timer)
    timer = setTimeout(compute, 150)
  })
}
// Not before hydration is over: restoring the project from the URL earlier
// would leave tabs and checkboxes showing the server's default state.
onMounted(() => onNuxtReady(start))
onBeforeUnmount(() => {
  clearTimeout(timer)
  scope.stop()
})
</script>

<template>
  <div class="mx-auto max-w-screen-2xl px-4 py-6 sm:px-6 lg:grid lg:grid-cols-[22rem_minmax(0,1fr)] lg:items-start lg:gap-8">
    <aside class="mb-8 space-y-4 lg:mb-0">
      <div class="grid grid-cols-2 rounded-md border border-zinc-800 bg-zinc-900 p-0.5" role="tablist">
        <button
          v-for="m in MODES"
          :key="m.value"
          type="button"
          role="tab"
          :aria-selected="project.mode === m.value"
          class="min-h-9 rounded px-2 py-1 text-sm transition-colors"
          :class="project.mode === m.value ? 'bg-amber-400/15 font-medium text-amber-300' : 'text-zinc-400 hover:text-zinc-100'"
          @click="project.mode = m.value"
        >
          {{ m.label }}
        </button>
      </div>

      <div>
        <Checkbox v-model="project.shiny"><span class="text-zinc-200">{{ b.shiny }}</span></Checkbox>
        <p v-if="project.shiny" class="mt-1 pl-6 text-xs text-zinc-400">{{ b.shinyHint }}</p>
      </div>

      <section v-if="project.mode === 'goal'" class="rounded-lg border border-zinc-800 bg-zinc-900 p-4">
        <h2 class="mb-3 text-sm font-semibold text-zinc-100">{{ b.target }}</h2>
        <BreedingTargetForm />
      </section>

      <section class="rounded-lg border border-zinc-800 bg-zinc-900 p-4">
        <h2 class="text-sm font-semibold text-zinc-100">
          {{ b.owned }}
          <span v-if="project.owned.length" class="ml-1 font-normal tabular-nums text-zinc-400">{{ project.owned.length }}</span>
          <span v-else-if="project.mode === 'goal'" class="ml-1 font-normal text-zinc-400">({{ b.ownedOptional }})</span>
        </h2>
        <p class="mb-3 mt-1 text-xs text-zinc-400">{{ project.mode === 'goal' ? b.ownedHintGoal : b.ownedHintBox }}</p>
        <BreedingSpeciesSearch :placeholder="b.addPokemon" :disabled="project.owned.length >= MAX_OWNED" @select="addOwned($event)" />
        <p v-if="project.owned.length >= MAX_OWNED" class="mt-2 text-xs text-zinc-300">{{ b.ownedFull }}</p>
        <ul v-if="dex && project.owned.length" class="mt-3 space-y-2">
          <BreedingOwnedCard v-for="mon in project.owned" :key="mon.key" :mon="mon" :used="usedKeys.has(mon.key)" :lonely="isLonely(mon.key)" />
        </ul>
      </section>
    </aside>

    <main class="min-w-0" :aria-busy="computing">
      <div v-if="loadFailed || failed" class="rounded-lg border border-red-400/40 px-6 py-16 text-center" role="alert">
        <p class="text-sm text-zinc-200">{{ loadFailed ? b.loadError : b.computeError }}</p>
        <button type="button" class="mt-3 rounded-md border border-zinc-700 px-3 py-1.5 text-sm text-zinc-100 hover:border-zinc-500" @click="loadFailed ? start() : compute()">
          {{ b.retry }}
        </button>
      </div>

      <p v-else-if="!dex || (computing && !settled)" class="rounded-lg border border-zinc-800 py-16 text-center text-sm text-zinc-400">
        {{ dex ? b.computing : b.loading }}
      </p>

      <div v-else-if="settled" class="transition-opacity" :class="computing && 'opacity-60'">
        <template v-if="project.mode === 'goal'">
          <BreedingPlanView v-if="plan" :plan="plan" :species-id="target.speciesId!" />
          <BreedingMessage v-else :title="b.noPlanTitle" :text="b.noPlan" />
        </template>
        <template v-else-if="opened">
          <div class="mb-4 flex flex-wrap items-center justify-between gap-3">
            <button type="button" class="text-sm text-zinc-300 hover:text-zinc-50" @click="closeOpened">← {{ b.back }}</button>
            <button type="button" class="rounded-md border border-zinc-700 px-3 py-1.5 text-sm text-zinc-100 hover:border-zinc-500" @click="makeTarget(opened)">{{ b.makeTarget }}</button>
          </div>
          <BreedingPlanView :plan="opened.plan" :species-id="finalSpecies(opened.target.base)" />
        </template>
        <BreedingPossibilities v-else-if="possibilities.length" :results="possibilities" @open="open" />
        <BreedingMessage v-else :title="b.noResultTitle" :text="b.noResult" />
      </div>

      <BreedingMessage v-else-if="project.mode === 'box'" :title="b.emptyBoxTitle" :text="b.emptyBox" />
      <BreedingMessage v-else-if="target.speciesId" :title="b.emptyCriteriaTitle" :text="b.emptyCriteria" />
      <BreedingMessage v-else :title="b.emptyGoalTitle" :text="b.emptyGoal">
        <button type="button" class="mt-4 rounded-md border border-zinc-700 px-3 py-1.5 text-sm text-zinc-100 hover:border-zinc-500" @click="showExample">{{ b.tryExample }}</button>
      </BreedingMessage>
    </main>
  </div>
</template>
