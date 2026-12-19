import type { CharacterStat } from './interactions'

// A document of the `races` collection (DATA-MODEL.md 15). The game reads
// races to set a new character's attributes and age, so this file is shared
// (listed in shared.ts): types only, nothing tools-only.

// The seven attributes a race sets up. hp, sp, xp and level are not attributes.
export type Attribute = Exclude<CharacterStat, 'hp' | 'sp' | 'xp' | 'level'>

// Creation only: a character can go past min and max later. Anything left out
// is the standard (base 10, 3 to 18), so a new attribute needs no change to
// stored races.
export interface RaceAttribute {
	base?: number // absent = 10
	min?: number // absent = 3
	max?: number // absent = 18
}

export interface Race {
	id: string // business key, e.g. HALFLING
	name: string
	description: string
	tags?: string[] // the shared list (DATA-MODEL.md 1.7), hidden from the player
	attributes?: Partial<Record<Attribute, RaceAttribute>> // left out = the standard
	startingAge: { min: number; max: number }
	traitIds?: string[] // traits' _ids: what the race is born with
	skillIds?: string[] // skills' _ids, known from the start; they beat a prohibited tag
}
