import type { Currency } from './currency'
import type { Qualifiers } from './gear'
import type { Attribute } from './race'

// A document of the `npcs` collection (DATA-MODEL.md 22): a character the
// designer authors in full, which the player can recruit ([NPCs 3]). Shared
// with the game (listed in shared.ts): types only, nothing tools-only.

// The game's own values (`GenderType` in its player.ts).
export type Gender = 'male' | 'female' | 'non-binary'

// A class the NPC has, with its own level and XP (owner, 2026-12-21): a
// multi-class character's XP is split evenly between its classes, and a
// trainer levels up one class at a time, so the levels can differ.
export interface NpcClass {
	classId: string // a class's _id
	level: number
	xp: number
}

// A skill the NPC knows, and its points. Nothing uses the points yet.
export interface NpcSkill {
	skillId: string // a skill's _id
	points: number
}

// Where a piece can be equipped: the same values as the game's EquipmentSlot
// (DATA-MODEL.md 7). One slot per armor `type`, except 10 rings and 2
// earrings; `hand1` and `hand2` hold weapons and lights, `ammo` a quiver.
export type EquipmentSlot =
	| 'head'
	| 'chest'
	| 'legs'
	| 'hands'
	| 'wrists'
	| 'feet'
	| 'shoulders'
	| 'belt'
	| 'cloak'
	| 'shield'
	| 'neck'
	| 'brooch'
	| `ring${1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10}`
	| `earring${1 | 2}`
	| 'hand1'
	| 'hand2'
	| 'ammo'

// One thing the NPC carries: an item, weapon or armor def, as an inventory
// entry is in the game. `slot` marks it equipped; the game turns the slots
// into its equipment map when the NPC is recruited.
export interface NpcGear {
	uid: string // generated
	itemId: string // the def's _id
	quantity?: number // only when the def has a maxQuantity
	qualifiers?: Qualifiers // weapons and armor; blank = rolled on recruiting
	slot?: EquipmentSlot // absent = carried, not equipped
}

export interface Npc {
	id: string // business key
	name: string
	description: string
	tags?: string[] // the shared list (DATA-MODEL.md 1.7)
	gender: Gender
	raceId: string // a race's _id
	classes?: NpcClass[] // the tools require at least one
	age: number // in years
	hp: number // the max; a recruit joins at full
	sp: number // the max
	attributes: Record<Attribute, number> // no creation limits
	skills?: NpcSkill[]
	deityId?: string // a deity's _id
	spellIds?: string[] // spells' _ids; only with a class that casts (DATA-MODEL.md 22)
	inventory?: NpcGear[]
	currency?: Partial<Record<Currency, number>> // coins they join with
}
