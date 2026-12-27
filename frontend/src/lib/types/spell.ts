// A document of the `spells` collection (DATA-MODEL.md 23): what a character
// casts, built from spell effects. Shared with the game (listed in shared.ts):
// types only, nothing tools-only.
import type { RandomRoll } from './core'
import type { SpellEffectTarget } from './spellEffect'

// How much one effect does. The amount is
// (base roll + bonus + perLevel x level + steps) x (timesLevel ? level : 1),
// with the level of the class that casts the spell. `steps` is 1 at level 1 and
// 1 more every `everyLevels` levels after it (+1 at 1-2, +2 at 3-4 for 2).
export interface SpellAmount {
	base?: RandomRoll // absent = a flat amount
	everyLevels?: number
	bonus?: number // a set number added to the roll (1d6 + 2)
	perLevel?: number // added once per caster level
	timesLevel?: boolean // multiplies the total by the caster level; absent = false
}

// One effect of a spell. An effect that needs no number (a teleport) has no
// amount.
export interface SpellEffectUse {
	effectId: string // a spell effect's _id
	amount?: SpellAmount
}

// Minutes (a combat round is one), or the whole fight. Absent = instant.
export type SpellDuration = number | 'combat'

// The light a spell casts around the party. Its radius is as on an item's light
// (DATA-MODEL.md 13). With `everyLevels`, the radius grows by 1 at level 1 and
// every N levels after it, up to `maxRadius`.
export interface SpellLight {
	radius: number
	everyLevels?: number
	maxRadius?: number
}

export interface Spell {
	id: string // business key, e.g. FIREBALL
	name: string
	description: string
	tags?: string[] // the shared list (DATA-MODEL.md 1.7)
	isPrayer?: boolean // power comes from a deity; absent = a spell
	spCost: number // mana per level cast at (`sp`)
	target?: SpellEffectTarget // replaces its effects' targets
	range?: number // a plain number for now
	duration?: SpellDuration
	durationPerLevel?: number // minutes added per level cast at
	light?: SpellLight
	effects: SpellEffectUse[] // at least one
}
