import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { buildDex, canBreed, createPlanner, familyOf, findPossibilities, planFinds, planSteps, popcount, unbracedOdds } from '../app/utils/breeding.ts'
import type { BreedNode, OwnedMon, Plan, PlanNode, Sex } from '../app/utils/breeding.ts'

const data = JSON.parse(readFileSync(new URL('../public/data/breeding.json', import.meta.url), 'utf8'))
const dex = buildDex(data)

const HP = 1, ATK = 2, DEF = 4, SPA = 8, SPD = 16, SPE = 32
const GIBLE = 443, GARCHOMP = 445, DITTO = 132, CHANSEY = 113, HAPPINY = 440, TAUROS = 128, MAGNEMITE = 81, MAGNETON = 82, CHARIZARD = 6, BULBASAUR = 1, RIOLU = 447

function mon(speciesId: number, sex: Sex, mask = 0, nature: string | null = null, moves: number[] = []): OwnedMon {
  return { speciesId, sex, mask, nature, moves }
}
function plan(base: number, mask: number, nature: string | null = null, moves: number[] = [], owned: OwnedMon[] = [], options = {}) {
  return createPlanner(dex, owned, false).plan({ base, mask, nature, moves }, options)
}
const nameOf = (id: number) => dex.species.get(id)!.name

// Independent check of the breeding rules on every breed of a plan.
function verify(p: Plan, owned: OwnedMon[], want: { mask: number, nature: string | null, moves: number[] }) {
  const used: number[] = []
  const asMon = (x: PlanNode) => mon(x.kind === 'owned' ? x.speciesId : x.base, x.sex as Sex)
  function walk(n: PlanNode) {
    if (n.kind === 'owned') {
      used.push(n.index)
      assert.equal(n.mask, owned[n.index]!.mask)
      assert.equal(n.nature, owned[n.index]!.nature)
      return
    }
    if (n.kind === 'find') return
    walk(n.a)
    walk(n.b)
    check(n)
  }
  function check(n: BreedNode) {
    if (n.a.sex === 'any' || n.b.sex === 'any') {
      // Either way round, but only between two free parents.
      assert.ok(n.a.sex === n.b.sex && n.a.groups && n.b.groups)
      n = { ...n, a: { ...n.a, sex: 'f' }, b: { ...n.b, sex: 'm' } } as BreedNode
    }
    assert.ok(canBreed(dex, asMon(n.a), asMon(n.b)), `incompatible parents ${JSON.stringify([asMon(n.a), asMon(n.b)])}`)
    const mother = familyOf(dex, asMon(n.a).speciesId).ditto || n.b.sex === 'f' ? n.b : n.a
    assert.equal(n.base, mother.base, 'egg follows the mother')
    let sure = n.a.mask & n.b.mask
    for (const [item, parent] of [[n.itemA, n.a], [n.itemB, n.b]] as const) {
      if (item?.type === 'brace') {
        assert.ok(parent.mask & (1 << item.stat), 'Power item on a parent without that 31')
        sure |= 1 << item.stat
      }
      if (item?.type === 'everstone') assert.equal(parent.nature, n.nature)
    }
    if (n.nature) assert.ok(n.itemA?.type === 'everstone' || n.itemB?.type === 'everstone')
    assert.equal(n.mask, sure)
    for (const m of n.moves) assert.ok(n.a.moves.includes(m) || n.b.moves.includes(m))
    // Whatever the free species, both parents share an egg group.
    if (n.b.sex === 'm') {
      const groups = (x: PlanNode) => x.groups ?? familyOf(dex, asMon(x).speciesId).groups
      const [ga, gb] = [groups(n.a), groups(n.b)]
      if (n.a.groups) assert.ok(n.a.groups.every(g => gb.includes(g)), 'free mother, incompatible father')
      if (n.b.groups) assert.ok(n.b.groups.every(g => ga.includes(g)), 'free father, incompatible mother')
    }
    // The egg takes its mother's species: they are free together or not at all.
    if (mother === familyOf(dex, asMon(n.a).speciesId)) assert.deepEqual(n.groups, n.a.groups)
  }
  walk(p.root)
  assert.equal(new Set(used).size, used.length, 'an owned Pokemon is used twice')
  assert.equal(p.root.mask & want.mask, want.mask)
  if (want.nature) assert.equal(p.root.nature, want.nature)
  for (const m of want.moves) assert.ok(p.root.moves.includes(m))
}

test('odds match the wiki table', () => {
  assert.equal(unbracedOdds(0, false), 0.25)
  assert.ok(Math.abs(unbracedOdds(1, false) - 0.2) < 1e-9)
  assert.equal(unbracedOdds(2, false), 0.125)
  for (const n of [0, 1, 2]) assert.equal(unbracedOdds(n, true), 0.5)
})

test('compatibility', () => {
  assert.ok(canBreed(dex, mon(GARCHOMP, 'f'), mon(CHARIZARD, 'm')))
  assert.ok(!canBreed(dex, mon(GARCHOMP, 'f'), mon(CHARIZARD, 'f')))
  assert.ok(!canBreed(dex, mon(GARCHOMP, 'm'), mon(CHANSEY, 'f')))
  assert.ok(canBreed(dex, mon(MAGNEMITE, 'n'), mon(MAGNETON, 'n')))
  assert.ok(!canBreed(dex, mon(MAGNEMITE, 'n'), mon(137, 'n')))
  assert.ok(canBreed(dex, mon(MAGNEMITE, 'n'), mon(DITTO, 'n')))
  assert.ok(!canBreed(dex, mon(DITTO, 'n'), mon(DITTO, 'n')))
  assert.ok(!canBreed(dex, mon(144, 'n'), mon(DITTO, 'n')))
})

test('standard trees have the known sizes', () => {
  const sizes: [number, string | null, number][] = [[HP | ATK, null, 2], [HP | ATK | DEF, null, 4], [HP | ATK | DEF | SPE, null, 8], [63 & ~SPA, null, 16], [63, null, 32], [63 & ~SPA, 'jolly', 32]]
  for (const [mask, nature, parents] of sizes) {
    const p = plan(GIBLE, mask, nature)!
    assert.equal(p.finds, parents)
    assert.equal(p.breeds, parents - 1)
    verify(p, [], { mask, nature, moves: [] })
    assert.equal(planFinds(p).reduce((n, f) => n + f.count, 0), parents)
    assert.equal(planSteps(p).reduce((n, s) => n + s.count, 0), parents - 1)
  }
})

test('one female of the species is enough', () => {
  for (const [base, groups] of [[4, ['monster', 'dragon']], [HAPPINY, ['fairy']]] as const) {
    const p = plan(base, 63 & ~SPA, 'jolly')!
    const finds = planFinds(p)
    const pinned = finds.filter(f => !f.node.groups)
    assert.deepEqual(pinned.map(f => [f.count, f.node.base, f.node.sex]), [[1, base, 'f']])
    for (const f of finds.slice(1)) assert.deepEqual(f.node.groups, groups)
    assert.equal(finds.reduce((n, f) => n + f.count, 0), 32)
  }
  // Male-only and genderless species have no such shortcut.
  assert.ok(planFinds(plan(TAUROS, ATK | SPE | HP)!).every(f => !f.node.groups))
  assert.ok(planFinds(plan(MAGNEMITE, SPA | SPE | HP)!).every(f => !f.node.groups))
})

test('the plan starts from the female you have, whatever her IVs', () => {
  const want = { mask: 63 & ~SPA, nature: 'jolly', moves: [] }
  const females = [mon(4, 'f'), mon(4, 'f', SPA), mon(4, 'f', SPE), mon(4, 'f', 0, 'jolly'), mon(CHARIZARD, 'f', DEF | SPD)]
  for (const female of females) {
    const p = plan(4, want.mask, want.nature, [], [female])!
    verify(p, [female], want)
    assert.deepEqual(p.used, [0])
    assert.ok(planFinds(p).every(f => f.node.groups), 'still asks for a female of the species')
  }
})

test('an owned father narrows the egg groups of his branch', () => {
  // Tropius (monster, plant) can't breed with a Dragon-only species.
  const owned = [mon(357, 'm', HP | ATK)]
  const p = plan(4, HP | ATK | DEF | SPE, null, [], owned)!
  assert.equal(p.used.length, 1)
  verify(p, owned, { mask: HP | ATK | DEF | SPE, nature: null, moves: [] })
})

test('owned parents replace whole branches', () => {
  const want = { mask: 63 & ~SPA, nature: null, moves: [] }
  const owned = [mon(GARCHOMP, 'f', HP | ATK | DEF)]
  const p = plan(GIBLE, want.mask, null, [], owned)!
  assert.equal(p.finds, 12)
  verify(p, owned, want)

  const full = [mon(GIBLE, 'f', HP | ATK), mon(CHARIZARD, 'm', ATK | DEF)]
  const q = plan(GIBLE, HP | ATK | DEF, null, [], full)!
  assert.equal(q.finds, 0)
  assert.equal(q.breeds, 1)
  verify(q, full, { mask: 7, nature: null, moves: [] })
})

test('a target already owned needs no breed', () => {
  const p = plan(GIBLE, ATK, null, [], [mon(GIBLE, 'm', ATK | SPE)])!
  assert.equal(p.breeds, 0)
  assert.equal(p.root.kind, 'owned')
})

test('special gender ratios', () => {
  const chansey = plan(HAPPINY, HP | DEF | SPD)!
  assert.equal(chansey.finds, 4)
  verify(chansey, [], { mask: HP | DEF | SPD, nature: null, moves: [] })
  verify(plan(TAUROS, ATK | SPE | HP)!, [], { mask: ATK | SPE | HP, nature: null, moves: [] })
  verify(plan(MAGNEMITE, SPA | SPE, 'modest')!, [], { mask: SPA | SPE, nature: 'modest', moves: [] })
  assert.equal(plan(144, HP), null)
  assert.equal(plan(DITTO, HP), null)
})

test('every breedable family gets a valid plan', () => {
  for (const f of dex.families.values()) {
    if (!f.breedable || f.ditto) continue
    const p = plan(f.base, ATK | SPE, 'jolly')
    assert.ok(p, `no plan for ${nameOf(f.base)}`)
    verify(p, [], { mask: ATK | SPE, nature: 'jolly', moves: [] })
  }
})

test('egg moves are planned through the father', () => {
  const missing: string[] = []
  for (const f of dex.families.values()) {
    if (!f.breedable) continue
    for (const move of f.eggMoves.keys()) {
      const label = `${nameOf(f.base)} ${data.moves[move].name}`
      const p = plan(f.base, ATK | SPE, null, [move])
      if (!p) { missing.push(label); continue }
      verify(p, [], { mask: ATK | SPE, nature: null, moves: [move] })
      // Female-only families whose own members are the only ones to know the move
      // have no father to pass it: the plan must say so.
      const hasFather = f.eggMoves.get(move)!.some(g => !['f', 'n'].includes(familyOf(dex, g.id).sexes))
      if (f.sexes !== 'n') assert.equal(p.uncertain, !hasFather, label)
    }
  }
  console.log('egg moves without a plan:', missing.length, missing.join(', '))
  assert.ok(missing.length < 20)
})

test('several egg moves with IVs and a nature', () => {
  const moves = [...dex.families.get(RIOLU)!.eggMoves.keys()].slice(0, 3)
  const want = { mask: ATK | SPE | HP, nature: 'adamant', moves }
  verify(plan(RIOLU, want.mask, want.nature, moves)!, [], want)
})

test('possibilities only use owned Pokemon and beat them', () => {
  const owned = [mon(GARCHOMP, 'f', HP | ATK, 'jolly'), mon(GIBLE, 'm', ATK | SPE), mon(CHARIZARD, 'm', HP | DEF), mon(CHANSEY, 'f', HP)]
  const results = findPossibilities(dex, owned, false)
  const gible = results.find(r => r.base === GIBLE)!
  assert.ok(gible.options.length)
  assert.equal(popcount(gible.options[0]!.target.mask), 3)
  for (const r of results) {
    for (const p of r.options) {
      assert.equal(p.plan.finds, 0)
      assert.ok(p.plan.breeds > 0)
      verify(p.plan, owned, p.target)
    }
  }
  assert.deepEqual(findPossibilities(dex, [], false), [])
})

// Compares against every order of breeding the owned Pokemon, on small sets.
test('possibilities find the best reachable IV count', () => {
  let seed = 7
  const rand = (n: number) => { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor(seed / 65536) % n }
  const only = (x: number, y: number) => {
    const list = [0, 1, 2, 3, 4, 5].filter(k => x & ~y & (1 << k))
    return list.length ? list : [-1]
  }
  function brute(pool: OwnedMon[], family: number): number {
    let best = 0
    for (const a of pool) {
      for (const b of pool) {
        if (a === b || !canBreed(dex, a, b)) continue
        const base = familyOf(dex, a.speciesId)
        // `a` is the parent giving the species.
        if (base.ditto || (a.sex === 'm' && b.sex === 'f')) continue
        const rest = pool.filter(x => x !== a && x !== b)
        for (const x of only(a.mask, b.mask)) {
          for (const y of only(b.mask, a.mask)) {
            const mask = (a.mask & b.mask) | (x < 0 ? 0 : 1 << x) | (y < 0 ? 0 : 1 << y)
            if (base.base === family) best = Math.max(best, popcount(mask))
            for (const sex of (base.sexes === 'both' ? ['m', 'f'] : [base.sexes]) as Sex[]) best = Math.max(best, brute([...rest, mon(base.base, sex, mask)], family))
          }
        }
      }
    }
    return best
  }
  let behind = 0
  let cases = 0
  for (let round = 0; round < 60; round++) {
    const species = [GIBLE, CHARIZARD, GIBLE, DITTO]
    const owned = Array.from({ length: 4 }, () => {
      const id = species[rand(4)]!
      return mon(id, id === DITTO ? 'n' : rand(2) ? 'm' : 'f', rand(64) & rand(64))
    })
    for (const base of [GIBLE, 4]) {
      const relatives = owned.filter(o => familyOf(dex, o.speciesId).base === base)
      if (!relatives.length) continue
      const truth = brute(owned, base)
      const mine = findPossibilities(dex, owned, false).find(r => r.base === base)?.options[0]
      const had = Math.max(0, ...relatives.map(o => popcount(o.mask)))
      const got = mine ? popcount(mine.target.mask) : 0
      cases++
      assert.ok(got <= truth, 'claims more than possible')
      if (truth > had && got < truth) behind++
    }
  }
  console.log(`best IV count missed in ${behind}/${cases} random cases`)
  assert.ok(behind / cases < 0.03)
})

test('stays fast with a large box', () => {
  const sexes: Sex[] = ['m', 'f']
  const owned = Array.from({ length: 20 }, (_, i) => mon([GIBLE, CHARIZARD, BULBASAUR, 131][i % 4]!, sexes[(i >> 2) % 2]!, (i * 37 + 11) % 64 & (i * 53 + 5) % 64, i % 5 ? null : 'jolly'))
  let t = performance.now()
  verify(plan(GIBLE, 63, 'jolly', [], owned)!, owned, { mask: 63, nature: 'jolly', moves: [] })
  const goal = performance.now() - t
  t = performance.now()
  findPossibilities(dex, owned, false)
  const all = performance.now() - t
  console.log(`goal ${goal.toFixed()} ms, possibilities ${all.toFixed()} ms`)
  assert.ok(goal < 2000 && all < 4000)
})
