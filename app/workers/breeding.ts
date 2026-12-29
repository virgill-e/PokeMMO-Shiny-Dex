// Runs the planner off the main thread: with ~20 owned Pokemon a search takes
// close to a second, which would freeze typing and scrolling.
import { buildDex, createPlanner, findPossibilities } from '../utils/breeding'
import type { BreedingData, BreedingTarget, Dex, OwnedMon } from '../utils/breeding'

export type BreedingRequest =
  | { type: 'data', data: BreedingData }
  | { type: 'plan', id: number, owned: OwnedMon[], shiny: boolean, target: BreedingTarget }
  | { type: 'possibilities', id: number, owned: OwnedMon[], shiny: boolean }

let dex: Dex | null = null

self.onmessage = (event: MessageEvent<BreedingRequest>) => {
  const request = event.data
  if (request.type === 'data') {
    dex = buildDex(request.data)
    return
  }
  try {
    const result = request.type === 'plan'
      ? createPlanner(dex!, request.owned, request.shiny).plan(request.target)
      : findPossibilities(dex!, request.owned, request.shiny)
    self.postMessage({ id: request.id, result })
  } catch (error) {
    self.postMessage({ id: request.id, error: String(error) })
  }
}
