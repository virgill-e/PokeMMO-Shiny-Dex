// PokeMMO breeding rules and planner. Pure TypeScript with no framework or
// alias import, so `node --test` can load it as is (see tests/breeding.test.ts).
//
// Rules, from the PokeMMO wiki (pokemmo.shoutwiki.com/wiki/Breeding):
// - Both parents are consumed. Each one holds a single item: a Power item
//   passes its IV in one stat, an Everstone passes its nature.
// - An IV shared by both parents is always kept (inherited or averaged).
// - The egg is of the mother's family, or of the parent that isn't Ditto.
// - A shiny only breeds with a shiny, and the egg is then always shiny.

export const IV_STATS = ['hp', 'attack', 'defense', 'spAttack', 'spDefense', 'speed'] as const
export type IvStat = typeof IV_STATS[number]
export const ALL_IVS = 63
export const DITTO = 132

export interface BreedingSpecies {
  id: number
  name: string
  nameFr: string
  base: number
  gender: number
  eggGroups: string[]
  types: string[]
  evolvesTo: number[]
  obtainable: boolean
  wild: ('hordes' | 'singles')[]
}

export interface EggMoveGiver {
  id: number
  via?: number[]
  how?: 'special' | 'item' | 'evolve' | 'prevo'
  level?: number
}

export interface BreedingData {
  species: BreedingSpecies[]
  moves: Record<string, { name: string, nameFr: string, type: string }>
  eggMoves: Record<string, { move: number, givers: EggMoveGiver[] }[]>
}

export type Sex = 'm' | 'f' | 'n'

export interface Family {
  base: number
  members: number[]
  finals: number[]
  groups: string[]
  sexes: 'both' | Sex
  ditto: boolean
  breedable: boolean
  // move id -> who can pass it
  eggMoves: Map<number, EggMoveGiver[]>
}

export interface Dex {
  species: Map<number, BreedingSpecies>
  families: Map<number, Family>
}

// `mask` has bit i set when IV_STATS[i] is 31.
export interface OwnedMon {
  speciesId: number
  sex: Sex
  mask: number
  nature: string | null
  moves: number[]
}

export interface BreedingTarget {
  base: number
  mask: number
  nature: string | null
  moves: number[]
}

export type HeldItem = { type: 'brace', stat: number } | { type: 'everstone' } | null

interface NodeTraits {
  base: number
  sex: Sex | 'any'
  mask: number
  nature: string | null
  moves: number[]
  // Set when the species is free: any one from these egg groups does, as long
  // as both parents share one. `base` is then only a stand-in.
  groups?: string[]
}

export type OwnedNode = NodeTraits & { kind: 'owned', index: number, speciesId: number }
// `role` tells what may fill the slot: a member of the family, any compatible
// male, or a Ditto.
export type FindNode = NodeTraits & { kind: 'find', role: 'line' | 'mate' | 'ditto' }
export type BreedNode = NodeTraits & {
  kind: 'breed'
  a: PlanNode
  b: PlanNode
  itemA: HeldItem
  itemB: HeldItem
  // Odds of a 31 in each stat: 1 when guaranteed, 0 when no parent has it.
  odds: number[]
  // Moves only the mother (or a genderless parent) knows: sources disagree on
  // whether PokeMMO passes those, so the UI asks to check the in-game preview.
  uncertainMoves: number[]
}
export type PlanNode = OwnedNode | FindNode | BreedNode

export interface Plan {
  root: PlanNode
  breeds: number
  finds: number
  used: number[]
  braces: number[]
  everstones: number
  uncertain: boolean
}

export function popcount(n: number) {
  let c = 0
  for (; n; n &= n - 1) c++
  return c
}

export function maskHas(mask: number, stat: number) {
  return (mask & (1 << stat)) !== 0
}

function bits(mask: number) {
  return IV_STATS.map((_, i) => i).filter(i => maskHas(mask, i))
}

export function sexesOf(gender: number): Family['sexes'] {
  if (gender === 0) return 'm'
  if (gender === 254) return 'f'
  if (gender === 255) return 'n'
  return 'both'
}

export function buildDex(data: BreedingData): Dex {
  const species = new Map(data.species.map(s => [s.id, s]))
  const families = new Map<number, Family>()
  for (const s of data.species) {
    let family = families.get(s.base)
    if (!family) {
      family = {
        base: s.base,
        members: [],
        finals: [],
        groups: [],
        sexes: sexesOf(species.get(s.base)!.gender),
        ditto: false,
        breedable: false,
        eggMoves: new Map((data.eggMoves[s.base] ?? []).filter(m => m.givers.length).map(m => [m.move, m.givers])),
      }
      families.set(s.base, family)
    }
    family.members.push(s.id)
    if (!s.evolvesTo.length) family.finals.push(s.id)
    // Babies "cannot breed" but the rest of their family can.
    for (const g of s.eggGroups) if (g !== 'cannot breed' && !family.groups.includes(g)) family.groups.push(g)
    if (s.eggGroups.includes('ditto')) family.ditto = true
  }
  for (const f of families.values()) {
    f.breedable = f.groups.length > 0 && f.members.some(id => species.get(id)!.obtainable)
  }
  return { species, families }
}

export function familyOf(dex: Dex, speciesId: number) {
  return dex.families.get(dex.species.get(speciesId)!.base)!
}

export function shareGroup(a: Family, b: Family) {
  return a.groups.some(g => g !== 'genderless' && g !== 'ditto' && b.groups.includes(g))
}

export function canBreed(dex: Dex, a: OwnedMon, b: OwnedMon) {
  const fa = familyOf(dex, a.speciesId)
  const fb = familyOf(dex, b.speciesId)
  if (!fa.breedable || !fb.breedable || (fa.ditto && fb.ditto)) return false
  if (fa.ditto || fb.ditto) return true
  if (a.sex === 'n' || b.sex === 'n') return a.sex === b.sex && fa.base === fb.base
  return a.sex !== b.sex && shareGroup(fa, fb)
}

// Odds that a 31 held by only one parent, without a Power item, reaches the egg.
// Normal: three IVs are copied from a random parent, Power items included, and
// the others are averaged (an average never gives 31 back). Shiny: two stats
// take the best IV, two the average, and any left is a coin toss.
export function unbracedOdds(braces: number, shiny: boolean) {
  const free = 6 - braces
  if (!shiny) return (3 - braces) / free / 2
  return (2 + (free - 4) / 2) / free
}

interface Solution {
  // Pokemon to find, a 2x31 Ditto counting as two 1x31 and so on.
  cost: number
  uncertain: number
  // Mothers of the target's species to find: scarcer than a free parent, so an
  // owned one is worth an extra breed, even without a single 31.
  mothers: number
  breeds: number
  excess: number
  used: number
  node: PlanNode
}

function better(a: Solution, b: Solution | null) {
  if (!b) return true
  return (a.cost - b.cost || a.uncertain - b.uncertain || a.mothers - b.mothers || a.breeds - b.breeds || a.excess - b.excess) < 0
}

type Role = FindNode['role']

interface SlotOptions {
  root?: boolean
  // On the line of mothers that hands down the target's species.
  main?: boolean
  shallow?: boolean
}

// Past this many slots explored, the search stops comparing alternatives and
// follows the standard tree. Only reached with many overlapping parents.
const SEARCH_BUDGET = 40000

export interface Planner {
  plan: (target: BreedingTarget, options?: { ownedOnly?: boolean, mustBreed?: boolean }) => Plan | null
}

export function createPlanner(dex: Dex, owned: OwnedMon[], shiny: boolean): Planner {
  const mons = owned.map(o => ({ ...o, family: familyOf(dex, o.speciesId) }))
  const everyone = mons.reduce((m, o, i) => (o.family.breedable ? m | (1 << i) : m), 0)

  // Families an owned female can produce a male of, to father the target.
  const femaleFamilies = [...new Set(mons.filter(o => o.sex === 'f' && o.family.sexes === 'both').map(o => o.family))]

  const defaultMates = new Map<number, Family | null>()
  function defaultMate(f: Family) {
    if (!defaultMates.has(f.base)) {
      let mate: Family | null = null
      for (const g of dex.families.values()) {
        if (g.sexes === 'both' && g.breedable && shareGroup(f, g)) { mate = g; break }
      }
      defaultMates.set(f.base, mate)
    }
    return defaultMates.get(f.base)!
  }

  function solveTarget(target: BreedingTarget, ownedOnly: boolean, mustBreed: boolean) {
    const { nature } = target
    const wanted = target.moves
    const memo = new Map<string, Solution | null>()
    let budget = SEARCH_BUDGET

    const moveBits = mons.map(o => wanted.reduce((m, id, i) => (o.moves.includes(id) ? m | (1 << i) : m), 0))
    const movesOf = (mv: number) => wanted.filter((_, i) => mv & (1 << i))

    const reachCache = new Map<number, number>()
    // Owned Pokemon that could appear somewhere in a subtree for this family.
    function reach(f: Family) {
      let r = reachCache.get(f.base)
      if (r === undefined) {
        const around = [f, ...femaleFamilies.filter(g => shareGroup(f, g))]
        r = mons.reduce((m, o, i) => (o.family.ditto || around.some(g => g === o.family || shareGroup(g, o.family)) ? m | (1 << i) : m), 0)
        reachCache.set(f.base, r)
      }
      return r
    }

    function fits(i: number, role: Role, f: Family, sex: Sex | 'any', mask: number, nat: boolean, mv: number) {
      const o = mons[i]!
      if ((o.mask & mask) !== mask || (nat && o.nature !== nature) || (moveBits[i]! & mv) !== mv) return false
      if (role === 'ditto') return o.family.ditto
      if (o.family.ditto) return false
      if (role === 'mate') return o.sex === 'm' && shareGroup(o.family, f)
      return o.family === f && (sex === 'any' || o.sex === sex)
    }

    // Who can carry these moves without having been bred for it.
    function canFindWithMoves(role: Role, f: Family, mv: number) {
      if (!mv) return true
      if (role === 'ditto') return false
      const lists = movesOf(mv).map(id => f.eggMoves.get(id) ?? [])
      return (lists[0] ?? []).some(({ id }) => {
        const entries = lists.map(list => list.find(x => x.id === id))
        if (entries.some(e => !e)) return false
        const g = familyOf(dex, id)
        if (role === 'line') return g === f && entries.every(e => !e!.via)
        return (g === f || shareGroup(g, f)) && g.sexes !== 'f' && g.sexes !== 'n'
      })
    }

    function solve(role: Role, f: Family, sex: Sex | 'any', mask: number, nat: boolean, mv: number, avail: number, opts: SlotOptions = {}): Solution | null {
      if (role === 'line' && sex !== 'any' && f.sexes !== sex && !(f.sexes === 'both' && sex !== 'n')) return null

      let rel = avail & (role === 'ditto' ? everyone : reach(f))
      if (mask || nat || mv) {
        for (let i = 0; i < mons.length; i++) {
          if (!(rel & (1 << i))) continue
          const o = mons[i]!
          // A female with nothing to give can still pass on her species.
          const mother = o.family === f || (o.sex === 'f' && femaleFamilies.includes(o.family))
          if (!(o.mask & mask) && !(nat && o.nature === nature) && !(moveBits[i]! & mv) && !mother) rel &= ~(1 << i)
        }
      }

      const key = `${role}|${f.base}|${sex}|${mask}|${nat ? 1 : 0}|${mv}|${rel}|${opts.root ? 1 : 0}${opts.main ? 1 : 0}${opts.shallow ? 1 : 0}`
      const known = memo.get(key)
      if (known !== undefined) return known
      budget--
      const result = search(role, f, sex, mask, nat, mv, rel, opts)
      memo.set(key, result)
      return result
    }

    function search(role: Role, f: Family, sex: Sex | 'any', mask: number, nat: boolean, mv: number, rel: number, opts: SlotOptions): Solution | null {
      const count = popcount(mask) + (nat ? 1 : 0)
      const asIs = !(opts.root && mustBreed)
      let best: Solution | null = null
      const keep = (s: Solution | null) => { if (s && better(s, best)) best = s }

      if (asIs) {
        for (let i = 0; i < mons.length; i++) {
          if (!(rel & (1 << i)) || !fits(i, role, f, sex, mask, nat, mv)) continue
          const o = mons[i]!
          const excess = popcount(o.mask & ~mask) * 2 + (o.nature && !nat ? 1 : 0) + popcount(moveBits[i]! & ~mv)
          keep({
            cost: 0, uncertain: 0, mothers: 0, breeds: 0, excess, used: 1 << i,
            node: { kind: 'owned', index: i, speciesId: o.speciesId, base: o.family.base, sex: o.sex, mask: o.mask, nature: o.nature, moves: o.moves },
          })
        }
        if (best) return best
      }

      if (asIs && !ownedOnly && (role === 'ditto' || count <= 1) && canFindWithMoves(role, f, mv)) {
        keep({
          cost: count > 1 ? 2 ** (count - 1) : 1, uncertain: 0, mothers: opts.main && sex === 'f' ? 1 : 0, breeds: 0, excess: 0, used: 0,
          node: { kind: 'find', role, base: role === 'ditto' ? DITTO : f.base, sex: role === 'ditto' ? 'n' : role === 'mate' ? 'm' : sex, mask, nature: nat ? nature : null, moves: movesOf(mv) },
        })
      }

      if (role === 'ditto' || opts.shallow || (!mask && !nat && !mv)) return best

      if (ownedOnly) {
        // Cheap rejection: something needed that no owned Pokemon has.
        let ivs = 0
        let natures = false
        let moves = 0
        for (let i = 0; i < mons.length; i++) {
          if (!(rel & (1 << i))) continue
          ivs |= mons[i]!.mask
          natures ||= mons[i]!.nature === nature
          moves |= moveBits[i]!
        }
        if ((ivs & mask) !== mask || (nat && !natures) || (moves & mv) !== mv) return null
      }
      // A single 31 can be found as is: breeding for it only pays with owned parents.
      if (best && !rel) return best

      if (role === 'mate') {
        const sources = f.sexes === 'both' ? [f] : []
        for (const g of femaleFamilies) if (sources.length < 3 && g !== f && shareGroup(f, g)) sources.push(g)
        if (!sources.length) {
          const g = defaultMate(f)
          if (g) sources.push(g)
        }
        for (const g of sources) {
          if (movesOf(mv).every(id => g.eggMoves.has(id))) keep(solve('line', g, 'm', mask, nat, mv, rel))
        }
        return best
      }

      const explore = rel !== 0 && budget > 0
      const hasDitto = mons.some((o, i) => o.family.ditto && rel & (1 << i))

      // Role and sex of both parents, mother (or family member) first.
      const pairs: [Role, Sex | 'any', Role, Sex | 'any'][] = []
      if (f.sexes === 'both' || f.sexes === 'f') pairs.push(['line', 'f', 'mate', 'm'])
      if (f.sexes === 'n') pairs.push(['line', 'n', 'line', 'n'])
      if (f.sexes === 'm') pairs.push(['line', 'm', 'ditto', 'n'])
      else if (hasDitto) {
        if (f.sexes === 'both') pairs.push(['line', 'm', 'ditto', 'n'])
        pairs.push(['line', f.sexes === 'n' ? 'n' : 'f', 'ditto', 'n'])
      }

      // Ways to share the requirements between both parents.
      const splits: { a: number, b: number, natA: boolean, natB: boolean, shallow?: boolean }[] = []
      const stats = bits(mask).reverse()
      if (count <= 1) {
        splits.push({ a: 0, b: mask, natA: false, natB: nat, shallow: true })
        splits.push({ a: mask, b: 0, natA: nat, natB: false, shallow: true })
      } else if (nat) {
        for (const i of stats) {
          const less = mask & ~(1 << i)
          splits.push({ a: mask, b: less, natA: false, natB: true })
          splits.push({ a: less, b: mask, natA: true, natB: false })
        }
      } else {
        for (const i of stats) for (const j of stats) if (i !== j) splits.push({ a: mask & ~(1 << i), b: mask & ~(1 << j), natA: false, natB: false })
      }

      // Moves go through the father first: that works whichever rule applies.
      const moveSplits = [mv]
      if (mv && (explore || popcount(mv) > 1 || f.sexes !== 'both')) {
        for (let sub = (mv - 1) & mv; ; sub = (sub - 1) & mv) {
          moveSplits.push(sub)
          if (!sub) break
        }
      }

      for (const [roleA, sexA, roleB, sexB] of pairs) {
        for (const mvB of moveSplits) {
          if (roleB === 'ditto' && mvB) continue
          const mvA = mv & ~mvB
          const uncertain = sexA === 'm' ? 0 : popcount(mvA) + (sexB === 'n' ? popcount(mvB) : 0)
          let tried = false
          for (const s of splits) {
            // Without owned parents every split of a standard tree costs the same.
            if (tried && !explore) break
            const opt = { shallow: s.shallow }
            const askA = (avail: number) => solve(roleA, f, sexA, s.a, s.natA, mvA, avail, { ...opt, main: opts.main })
            const askB = (avail: number) => solve(roleB, f, sexB, s.b, s.natB, mvB, avail, opt)
            for (const motherFirst of [true, false]) {
              const first = motherFirst ? askA(rel) : askB(rel)
              if (!first) break
              const second = motherFirst ? askB(rel & ~first.used) : askA(rel & ~first.used)
              if (second) {
                tried = true
                const [a, b] = motherFirst ? [first, second] : [second, first]
                keep({
                  cost: a.cost + b.cost,
                  uncertain: a.uncertain + b.uncertain + uncertain,
                  mothers: a.mothers + b.mothers,
                  breeds: a.breeds + b.breeds + 1,
                  excess: a.excess + b.excess,
                  used: a.used | b.used,
                  node: {
                    kind: 'breed', a: a.node, b: b.node, base: f.base, sex, mask, nature: nat ? nature : null, moves: movesOf(mv),
                    itemA: null, itemB: null, odds: [], uncertainMoves: [],
                  },
                })
              }
              if (!first.used) break
            }
          }
        }
      }
      return best
    }

    const family = dex.families.get(target.base)
    if (!family?.breedable || family.ditto) return null
    return solve('line', family, 'any', target.mask, nature !== null, (1 << wanted.length) - 1, everyone, { root: true, main: true })
  }

  return {
    plan(target, options = {}) {
      const solution = solveTarget(target, options.ownedOnly ?? false, options.mustBreed ?? false)
      return solution ? finishPlan(dex, solution.node, shiny) : null
    },
  }
}

// Gives each parent its item, then works out what every egg really gets from
// its actual parents (an owned parent may carry more than the plan asked for).
function finishPlan(dex: Dex, root: PlanNode, shiny: boolean): Plan {
  const plan: Plan = { root, breeds: 0, finds: 0, used: [], braces: [0, 0, 0, 0, 0, 0], everstones: 0, uncertain: false }

  function finish(node: PlanNode): PlanNode {
    if (node.kind === 'owned') {
      plan.used.push(node.index)
      return node
    }
    if (node.kind === 'find') {
      plan.finds++
      return node
    }
    const a = finish(node.a)
    const b = finish(node.b)
    plan.breeds++

    const missing = bits(node.mask & ~(a.mask & b.mask))
    const fromA = missing.filter(i => maskHas(a.mask, i))
    const fromB = missing.filter(i => maskHas(b.mask, i))
    let itemA: HeldItem = fromA.length ? { type: 'brace', stat: fromA[0]! } : null
    let itemB: HeldItem = fromB.length ? { type: 'brace', stat: fromB[0]! } : null
    if (node.nature) {
      if (a.nature === node.nature && !itemA) itemA = { type: 'everstone' }
      else itemB = { type: 'everstone' }
    }

    let braced = 0
    let braceCount = 0
    for (const item of [itemA, itemB]) {
      if (item?.type === 'brace') {
        braced |= 1 << item.stat
        braceCount++
        plan.braces[item.stat]!++
      } else if (item) {
        plan.everstones++
      }
    }
    const sure = (a.mask & b.mask) | braced
    const luck = unbracedOdds(braceCount, shiny)
    const odds = IV_STATS.map((_, i) => (maskHas(sure, i) ? 1 : maskHas(a.mask | b.mask, i) ? luck : 0))

    const inheritable = dex.families.get(node.base)!.eggMoves
    const moves = [...new Set([...a.moves, ...b.moves])].filter(id => inheritable.has(id))
    const father = a.sex === 'm' ? a : b.sex === 'm' ? b : null
    const uncertainMoves = moves.filter(id => !father?.moves.includes(id))
    if (uncertainMoves.some(id => node.moves.includes(id))) plan.uncertain = true

    return { ...node, a, b, itemA, itemB, mask: sure, odds, moves, uncertainMoves }
  }

  plan.root = freeSpecies(dex, finish(root))
  return plan
}

// Only the mother's line decides the species of an egg: one female of the
// target's family is enough, and every other branch can be bred with any
// species of a shared egg group. Egg moves and owned mothers pin a branch to
// its family.
function freeSpecies(dex: Dex, root: PlanNode): PlanNode {
  const groupsOf = (base: number) => dex.families.get(base)!.groups.filter(g => g !== 'genderless' && g !== 'ditto')

  // Groups a father's branch can be bred in, or null when its species is pinned.
  function freeGroups(node: PlanNode, within: string[]): string[] | null {
    if (node.kind === 'owned' || node.moves.length) return null
    if (node.kind === 'find') return within
    let groups = freeGroups(node.a, within)
    if (groups && node.b.sex === 'm') {
      const inside = groups
      const father = groupsOf(node.b.base)
      groups = freeGroups(node.b, inside) ?? inside.filter(g => father.includes(g))
    }
    return groups?.length ? groups : null
  }

  function mark(node: PlanNode, groups: string[] | null): PlanNode {
    if (node.kind === 'owned') return node
    const own = groups ? { groups } : {}
    if (node.kind === 'find') return { ...node, ...own }
    if (groups && node.a.kind === 'find' && node.b.kind === 'find' && node.b.sex === 'm') {
      // Two free parents: which one is the female makes no difference.
      return { ...node, groups, a: { ...node.a, groups, sex: 'any' }, b: { ...node.b, groups, sex: 'any' } }
    }
    const within = groups ?? groupsOf(node.base)
    return {
      ...node,
      ...own,
      a: mark(node.a, groups),
      // Anything but a male here is a Ditto or a genderless relative.
      b: node.b.sex === 'm' ? mark(node.b, freeGroups(node.b, within)) : mark(node.b, null),
    }
  }

  return mark(root, null)
}

export interface Possibility {
  target: BreedingTarget
  plan: Plan
}

export interface FamilyPossibilities {
  base: number
  // Reachable with owned Pokemon only, best first.
  options: Possibility[]
}

function covers(have: { mask: number, nature: string | null, moves: number[] }, want: BreedingTarget) {
  return (have.mask & want.mask) === want.mask && (!want.nature || have.nature === want.nature) && want.moves.every(m => have.moves.includes(m))
}

// Everything the owned Pokemon can lead to, family by family. Only results
// that beat what is already owned are kept.
export function findPossibilities(dex: Dex, owned: OwnedMon[], shiny: boolean): FamilyPossibilities[] {
  const planner = createPlanner(dex, owned, shiny)
  const bySize = Array.from({ length: 64 }, (_, m) => m).sort((a, b) => popcount(b) - popcount(a) || b - a)
  const results: FamilyPossibilities[] = []

  const families = [...new Set(owned.map(o => familyOf(dex, o.speciesId)))].filter(f => f.breedable && !f.ditto)
  for (const family of families) {
    const useful = owned.filter(o => familyOf(dex, o.speciesId) === family || owned.some(p => p !== o && canBreed(dex, o, p)))
    const union = useful.reduce((m, o) => m | o.mask, 0)
    const natures = [null, ...new Set(useful.map(o => o.nature).filter(n => n !== null))]
    const moves = [...new Set(useful.flatMap(o => o.moves))].filter(id => family.eggMoves.has(id)).slice(0, 4)
    const relatives = owned.filter(o => familyOf(dex, o.speciesId) === family)

    const found: Possibility[] = []
    const add = (target: BreedingTarget, plan: Plan) => {
      if (relatives.some(o => covers(o, target)) || found.some(p => covers(p.target, target))) return
      for (let i = found.length - 1; i >= 0; i--) if (covers(target, found[i]!.target)) found.splice(i, 1)
      found.push({ target, plan })
    }

    for (const nature of natures) {
      for (const wanted of moves.length ? [moves, []] : [[]]) {
        // Every combination with the most 31s, shortest first.
        const level: Possibility[] = []
        for (const mask of bySize) {
          if (level[0] && popcount(mask) < popcount(level[0].target.mask)) break
          if ((mask & union) !== mask || (!mask && !nature && !wanted.length)) continue
          const target = { base: family.base, mask, nature, moves: wanted }
          const plan = planner.plan(target, { ownedOnly: true, mustBreed: true })
          if (plan) level.push({ target, plan })
        }
        level.sort((a, b) => a.plan.breeds - b.plan.breeds)
        for (const p of level) add(p.target, p.plan)
      }
    }
    found.sort((a, b) => popcount(b.target.mask) - popcount(a.target.mask) || Number(!!b.target.nature) - Number(!!a.target.nature) || b.target.moves.length - a.target.moves.length || a.plan.breeds - b.plan.breeds)

    if (found.length) results.push({ base: family.base, options: found })
  }

  const score = ({ options: [best] }: FamilyPossibilities) => popcount(best!.target.mask) * 4 + (best!.target.nature ? 2 : 0) + (best!.target.moves.length ? 1 : 0)
  return results.sort((a, b) => score(b) - score(a) || a.base - b.base)
}

// Identical breeds merged, ordered so that every parent comes before its use.
export interface PlanStep {
  node: BreedNode
  count: number
  generation: number
}

function signature(n: PlanNode): string {
  if (n.kind === 'owned') return `o${n.index}`
  // A free species is the same request whether it comes from a male or a female line.
  const species = n.groups ? n.groups.join('/') : n.base
  if (n.kind === 'find') return `f${n.groups ? '' : n.role}${species}${n.sex}${n.mask}${n.nature}${n.moves}`
  return `(${signature(n.a)}+${signature(n.b)})${species}${n.sex}`
}

export function planSteps(plan: Plan): PlanStep[] {
  const steps = new Map<string, PlanStep>()
  function visit(node: PlanNode): number {
    if (node.kind !== 'breed') return 0
    const generation = Math.max(visit(node.a), visit(node.b)) + 1
    const key = signature(node)
    const step = steps.get(key)
    if (step) step.count++
    else steps.set(key, { node, count: 1, generation })
    return generation
  }
  visit(plan.root)
  return [...steps.values()].sort((a, b) => a.generation - b.generation)
}

export function planFinds(plan: Plan): { node: FindNode, count: number }[] {
  const finds = new Map<string, { node: FindNode, count: number }>()
  function visit(node: PlanNode) {
    if (node.kind === 'breed') {
      visit(node.a)
      visit(node.b)
    } else if (node.kind === 'find') {
      const key = signature(node)
      const entry = finds.get(key)
      if (entry) entry.count++
      else finds.set(key, { node, count: 1 })
    }
  }
  visit(plan.root)
  return [...finds.values()].sort((a, b) => Number(!!a.node.groups) - Number(!!b.node.groups) || b.count - a.count)
}
