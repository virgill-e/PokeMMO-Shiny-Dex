import { BREEDING_TEXT, NATURES } from '~/i18n/breeding'
import { buildDex, familyOf } from '~/utils/breeding'
import { eggGroupLabel } from '~/i18n/translations'
import type { BreedingData, BreedingTarget, Dex, EggMoveGiver, FamilyPossibilities, FindNode, OwnedMon, Plan, PlanNode, Sex } from '~/utils/breeding'

export type BreedingMode = 'goal' | 'box'

export interface OwnedEntry extends OwnedMon {
  key: number
}

export interface BreedingProject {
  mode: BreedingMode
  shiny: boolean
  target: { speciesId: number | null, mask: number, nature: string | null, moves: number[] }
  owned: OwnedEntry[]
}

export const MAX_OWNED = 24
export const MAX_EGG_MOVES = 4

// Browser-only module state: a Dex holds Maps, which useState can't serialize,
// and the server never loads it.
const data = shallowRef<BreedingData | null>(null)
const dex = shallowRef<Dex | null>(null)
let loadPromise: Promise<void> | null = null
let worker: Worker | null = null
let lastRequest = 0
let nextKey = 1

function load() {
  loadPromise ??= $fetch<BreedingData>('/data/breeding.json')
    .then((d) => {
      data.value = d
      dex.value = buildDex(d)
    })
    .catch((error) => {
      loadPromise = null
      throw error
    })
  return loadPromise
}

function getWorker() {
  if (!worker) {
    worker = new Worker(new URL('../workers/breeding.ts', import.meta.url), { type: 'module' })
    worker.postMessage({ type: 'data', data: data.value })
  }
  return worker
}

// Resolves to undefined when a newer request replaced this one.
function ask<T>(request: object): Promise<T | undefined> {
  const id = ++lastRequest
  const w = getWorker()
  return new Promise((resolve, reject) => {
    function done() {
      w.removeEventListener('message', onMessage)
      w.removeEventListener('error', onError)
    }
    function onMessage(event: MessageEvent<{ id: number, result?: T, error?: string }>) {
      if (event.data.id !== id) return
      done()
      if (id !== lastRequest) resolve(undefined)
      else if (event.data.error) reject(new Error(event.data.error))
      else resolve(event.data.result)
    }
    function onError(event: ErrorEvent) {
      done()
      worker = null
      reject(new Error(event.message))
    }
    w.addEventListener('message', onMessage)
    w.addEventListener('error', onError)
    // Strips Vue's reactive proxies, which can't be posted to a worker.
    w.postMessage(JSON.parse(JSON.stringify({ ...request, id })))
  })
}

function emptyTarget(): BreedingProject['target'] {
  return { speciesId: null, mask: 0, nature: null, moves: [] }
}

export function useBreeding() {
  const { locale } = useLocale()
  const project = useState<BreedingProject>('breeding-project', () => ({ mode: 'goal', shiny: false, target: emptyTarget(), owned: [] }))
  const b = computed(() => BREEDING_TEXT[locale.value])

  function speciesName(id: number) {
    const s = dex.value?.species.get(id)
    return s ? (locale.value === 'fr' ? s.nameFr : s.name) : ''
  }
  function moveName(id: number) {
    const m = data.value?.moves[id]
    return m ? (locale.value === 'fr' ? m.nameFr : m.name) : ''
  }
  function natureName(id: string) {
    return NATURES.find(n => n.id === id)?.[locale.value] ?? id
  }
  function family(speciesId: number) {
    return familyOf(dex.value!, speciesId)
  }
  // First stage of the family able to breed (Pikachu for Pichu's family).
  function breedingStage(base: number) {
    return dex.value!.families.get(base)!.members.find(id => !dex.value!.species.get(id)!.eggGroups.includes('cannot breed')) ?? base
  }

  // Who can fill a slot that asks for egg moves, cheapest to reach first.
  function giversFor(node: FindNode): EggMoveGiver[] {
    if (!node.moves.length) return []
    const own = dex.value!.families.get(node.base)!
    const lists = node.moves.map(id => own.eggMoves.get(id) ?? [])
    return lists[0]!
      .filter((g) => {
        const f = family(g.id)
        if (node.role === 'line' && f !== own) return false
        if (node.role === 'mate' && (f.sexes === 'f' || f.sexes === 'n')) return false
        return lists.every(list => list.some(x => x.id === g.id))
      })
      .sort((x, y) => Number(!!x.how) - Number(!!y.how) || (x.level ?? 0) - (y.level ?? 0))
  }
  // The species to show for a slot of a plan.
  function nodeSpecies(node: PlanNode): number {
    if (node.kind === 'owned') return node.speciesId
    if (node.kind === 'breed') return node.base
    return giversFor(node)[0]?.id ?? breedingStage(node.base)
  }
  function nodeName(node: PlanNode) {
    return node.groups ? b.value.anyOfGroups(node.groups.map(g => eggGroupLabel(locale.value, g))) : speciesName(nodeSpecies(node))
  }

  function addOwned(speciesId: number, mask = 0) {
    if (project.value.owned.length >= MAX_OWNED) return
    const sexes = sexesOf(dex.value!.species.get(speciesId)!.gender)
    project.value.owned.unshift({ key: nextKey++, speciesId, sex: sexes === 'both' ? 'f' : sexes, mask, nature: null, moves: [] })
  }
  function duplicateOwned(key: number) {
    const i = project.value.owned.findIndex(o => o.key === key)
    if (i < 0 || project.value.owned.length >= MAX_OWNED) return
    const o = project.value.owned[i]!
    project.value.owned.splice(i + 1, 0, { ...o, moves: [...o.moves], key: nextKey++ })
  }
  function removeOwned(key: number) {
    project.value.owned = project.value.owned.filter(o => o.key !== key)
  }
  function setTargetSpecies(speciesId: number | null) {
    project.value.target.speciesId = speciesId
    project.value.target.moves = []
  }

  // Egg moves an owned Pokemon may know: its family's own, and those it can
  // hand over to another family.
  function knownMoveOptions(speciesId: number) {
    const own = family(speciesId)
    const ids = new Set(own.eggMoves.keys())
    for (const f of dex.value!.families.values()) {
      for (const [move, givers] of f.eggMoves) if (givers.some(g => own.members.includes(g.id))) ids.add(move)
    }
    return [...ids].sort((x, y) => moveName(x).localeCompare(moveName(y)))
  }

  // The whole project fits in the URL, so it survives a reload and can be
  // shared, like the encounter filters.
  function toQuery() {
    const p = project.value
    const traits = (o: { mask: number, nature: string | null, moves: number[] }) => [o.mask, o.nature ?? '', o.moves.join('.')].join('-')
    const query = new URLSearchParams()
    if (p.mode === 'box') query.set('mode', 'box')
    if (p.shiny) query.set('shiny', '1')
    if (p.target.speciesId) query.set('goal', `${p.target.speciesId}-${traits(p.target)}`)
    if (p.owned.length) query.set('own', p.owned.map(o => `${o.speciesId}${o.sex}-${traits(o)}`).join('_'))
    return query.toString()
  }

  function fromQuery(search: string) {
    const query = new URLSearchParams(search)
    if (![...query.keys()].some(k => ['mode', 'shiny', 'goal', 'own'].includes(k))) return
    const canUse = (id: number) => dex.value!.species.has(id) && family(id).breedable
    const traits = (mask = '', nature = '', moves = '') => ({
      mask: (Number(mask) || 0) & ALL_IVS,
      nature: NATURES.some(n => n.id === nature) ? nature : null,
      moves: moves.split('.').map(Number).filter(id => data.value!.moves[id]).slice(0, MAX_EGG_MOVES),
    })
    const next: BreedingProject = { mode: query.get('mode') === 'box' ? 'box' : 'goal', shiny: query.get('shiny') === '1', target: emptyTarget(), owned: [] }
    const [goal, ...goalTraits] = (query.get('goal') ?? '').split('-')
    if (canUse(Number(goal)) && !family(Number(goal)).ditto) {
      const parsed = traits(...goalTraits)
      next.target = { speciesId: Number(goal), ...parsed, moves: parsed.moves.filter(id => family(Number(goal)).eggMoves.has(id)) }
    }
    for (const part of (query.get('own') ?? '').split('_').slice(0, MAX_OWNED)) {
      const [who = '', ...rest] = part.split('-')
      const match = /^(\d+)([mfn])$/.exec(who)
      if (!match || !canUse(Number(match[1]))) continue
      const speciesId = Number(match[1])
      const sexes = sexesOf(dex.value!.species.get(speciesId)!.gender)
      next.owned.push({ key: nextKey++, speciesId, sex: sexes === 'both' ? (match[2] === 'm' ? 'm' : 'f') : sexes as Sex, ...traits(...rest) })
    }
    project.value = next
  }

  return {
    project, b, data, dex, load,
    speciesName, moveName, natureName, family, breedingStage, giversFor, nodeSpecies, nodeName, knownMoveOptions,
    addOwned, duplicateOwned, removeOwned, setTargetSpecies,
    toQuery, fromQuery,
    askPlan: (target: BreedingTarget) => ask<Plan | null>({ type: 'plan', owned: project.value.owned, shiny: project.value.shiny, target }),
    askPossibilities: () => ask<FamilyPossibilities[]>({ type: 'possibilities', owned: project.value.owned, shiny: project.value.shiny }),
  }
}
