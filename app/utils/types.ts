export const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'] as const
export type Season = typeof SEASONS[number]

export type HordeSize = 3 | 5

export interface Rarity {
  morning: string
  day: string
  night: string
}

export type EncounterMode = 'hordes' | 'singles'

export const EV_STATS = ['hp', 'attack', 'defense', 'speed', 'spAttack', 'spDefense'] as const
export type EvStat = typeof EV_STATS[number]

export interface EvYield {
  stat: EvStat
  amount: number
}

// PokeMMO egg group keys as found in the data (lowercase), in display order.
export const EGG_GROUPS = [
  'monster', 'water a', 'water b', 'water c', 'bug', 'flying', 'field', 'fairy',
  'plant', 'humanoid', 'mineral', 'chaos', 'dragon', 'ditto', 'genderless', 'cannot breed',
] as const

export const SORT_OPTIONS = ['zone', 'expAvgDesc', 'expDesc', 'expAsc', 'levelDesc', 'levelAsc'] as const
export type SortOption = typeof SORT_OPTIONS[number]

// Estimated EXP for defeating one encounter (the whole horde when there is one),
// using the classic wild-battle formula baseExp * level / 7 at the average level
// of the range. Ignores trainer-side modifiers (Lucky Egg, traded Pokemon, EXP
// Share, level scaling), so it's meant for comparing zones, not exact numbers.
export function estimatedExp(baseExp: number, minLevel: number, maxLevel: number, hordeSize?: HordeSize) {
  const avgLevel = (minLevel + maxLevel) / 2
  return Math.floor(baseExp * avgLevel / 7) * (hordeSize ?? 1)
}

// Horde rarity values (except Sweet Scent, which is already a real chance) are
// a share of the 5% horde slice of the zone's encounter table: 5% means it is
// the only horde there. Returns the share among hordes, in percent.
export const HORDE_TABLE_SHARE = 5

export function displayedRate(value: string, encounterType: string, isHorde: boolean): string {
  const n = Number.parseFloat(value)
  if (!isHorde || encounterType === 'Sweet Scent' || Number.isNaN(n)) return value
  return `${+Math.min(100, n / HORDE_TABLE_SHARE * 100).toFixed(1)}%`
}

// Expected EXP per encounter in a zone's best slot (method + season + time).
export interface AvgExp {
  value: number
  encounterType: string
  season: Season
  timeOfDay: TimeOfDay
}

// hordeSize is only present on records from hordes.json; singles.json records
// don't have it at all (regular wild encounters aren't hordes).
export interface EncounterRecord {
  pokemonId: number
  pokemonName: string
  pokemonNameFr: string
  types: string[]
  abilities: string[]
  hiddenAbility: string | null
  evYields: EvYield[]
  baseExp: number
  eggGroups: string[]
  region: string
  location: string
  locationFr: string
  season: Season
  hordeSize?: HordeSize
  encounterType: string
  minLevel: number
  maxLevel: number
  rarity: Rarity
}

export interface SeasonRarity {
  season: Season
  rarity: Rarity
}

export interface ZoneEntry {
  pokemonId: number
  pokemonName: string
  types: string[]
  abilities: string[]
  hiddenAbility: string | null
  evYields: EvYield[]
  baseExp: number
  eggGroups: string[]
  hordeSize?: HordeSize
  encounterType: string
  seasonRarities: SeasonRarity[]
  minLevel: number
  maxLevel: number
  expEstimate: number
}

export interface Zone {
  region: string
  location: string
  locationKey: string
  entries: ZoneEntry[]
  avgExp: AvgExp | null
}

export type TimeOfDay = 'morning' | 'day' | 'night'

export interface Sibling {
  pokemonId: number
  pokemonName: string
  rate: string
}

// Region keys are the canonical (English) names used throughout the data.
// Fixed display order, independent of locale.
export const REGIONS = ['Kanto', 'Johto', 'Hoenn', 'Sinnoh', 'Unova'] as const

export const POKEMON_TYPES = [
  'NORMAL', 'FIRE', 'WATER', 'ELECTRIC', 'GRASS', 'ICE', 'FIGHTING', 'POISON',
  'GROUND', 'FLYING', 'PSYCHIC', 'BUG', 'ROCK', 'GHOST', 'DRAGON', 'DARK', 'STEEL', 'FAIRY',
] as const

export const TYPE_COLORS: Record<string, string> = {
  NORMAL: 'bg-neutral-400',
  FIRE: 'bg-orange-500',
  WATER: 'bg-blue-500',
  ELECTRIC: 'bg-yellow-400 text-neutral-900',
  GRASS: 'bg-green-500',
  ICE: 'bg-cyan-300 text-neutral-900',
  FIGHTING: 'bg-red-700',
  POISON: 'bg-purple-500',
  GROUND: 'bg-amber-600',
  FLYING: 'bg-indigo-300 text-neutral-900',
  PSYCHIC: 'bg-pink-500',
  BUG: 'bg-lime-500 text-neutral-900',
  ROCK: 'bg-yellow-700',
  GHOST: 'bg-violet-700',
  DRAGON: 'bg-indigo-600',
  DARK: 'bg-neutral-700',
  STEEL: 'bg-slate-400 text-neutral-900',
  FAIRY: 'bg-pink-300 text-neutral-900',
}

// One colour per IV, in IV_STATS order (HP, Atk, Def, SpA, SpD, Spe), close to
// the ones players know from the game.
export const IV_COLORS = ['#4ade80', '#fb7185', '#fb923c', '#e879f9', '#facc15', '#38bdf8']

// Per-region accent, after each region's flagship game colours. Full class
// strings so Tailwind's scanner picks them up.
export const REGION_ACCENTS: Record<string, { bar: string, text: string }> = {
  Kanto: { bar: 'bg-red-500', text: 'text-red-300' },
  Johto: { bar: 'bg-amber-400', text: 'text-amber-300' },
  Hoenn: { bar: 'bg-emerald-500', text: 'text-emerald-300' },
  Sinnoh: { bar: 'bg-sky-500', text: 'text-sky-300' },
  Unova: { bar: 'bg-violet-500', text: 'text-violet-300' },
}

// Tinted chip per encounter method, grouped by terrain (grass, water, rock...).
export const ENCOUNTER_TYPE_COLORS: Record<string, string> = {
  'Grass': 'border-green-500/25 bg-green-500/10 text-green-300',
  'Dark Grass': 'border-green-500/25 bg-green-500/10 text-green-300',
  'Water': 'border-blue-500/25 bg-blue-500/10 text-blue-300',
  'Old Rod': 'border-blue-500/25 bg-blue-500/10 text-blue-300',
  'Good Rod': 'border-blue-500/25 bg-blue-500/10 text-blue-300',
  'Super Rod': 'border-blue-500/25 bg-blue-500/10 text-blue-300',
  'Fishing': 'border-blue-500/25 bg-blue-500/10 text-blue-300',
  'Cave': 'border-orange-500/25 bg-orange-500/10 text-orange-300',
  'Rocks': 'border-orange-500/25 bg-orange-500/10 text-orange-300',
  'Dust Cloud': 'border-orange-500/25 bg-orange-500/10 text-orange-300',
  'Headbutt': 'border-lime-500/25 bg-lime-500/10 text-lime-300',
  'Honey Tree': 'border-yellow-500/25 bg-yellow-500/10 text-yellow-300',
  'Sweet Scent': 'border-pink-500/25 bg-pink-500/10 text-pink-300',
  'Shadow': 'border-violet-500/25 bg-violet-500/10 text-violet-300',
}

export function spriteUrl(pokemonId: number, shiny: boolean) {
  const variant = shiny ? 'shiny/' : ''
  return `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${variant}${pokemonId}.png`
}
