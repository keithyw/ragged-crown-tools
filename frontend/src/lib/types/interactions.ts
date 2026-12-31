// Interactions: conditions, actions and when they fire (DATA-MODEL.md 4).
// Shared with the game (imported there via @shared/types): types only, keep tools-only fields out
// (see ARCHITECTURE.md 5).

import type { Destination, Kind } from './core'
import type { Qualifiers } from './gear'

// Flags (DATA-MODEL.md 4.9). `flagType` is where a flag lives, not the type of
// its value: ZONE (also when absent) is the object's own entry in its zone's
// flags, GLOBAL is one map for the whole game.
export type FlagType = 'GLOBAL' | 'ZONE'
export type FlagValue = boolean | string | number

// A single check. NOT, ALL and ANY combine them (below).
export type ConditionLeaf =
	| { type: 'HAS_ITEM'; itemId: string; amount: number; custom?: never }
	| { type: 'HAS_ITEM'; custom: true; slot: string }
	| { type: 'FLAG_SET'; flag: string; flagType?: FlagType }
	// Whether this placement's own set encounter (SPAWN_MONSTER) has been won
	// (DATA-MODEL.md 10). No name: the mark is per placement uid, so two nests
	// from one def never share it.
	| { type: 'ENCOUNTER_BEATEN' }
	// Whether this NPC (its _id, DATA-MODEL.md 22) is a member of the party.
	| { type: 'NPC_IN_PARTY'; npcId: string }
	// A non-weapon skill check (DATA-MODEL.md 17.1). The character rolls against
	// `targetNumber`; without one, having the skill is enough. A custom one
	// leaves the number to each placement.
	| {
			type: 'SKILL_CHECK'
			skillId: string
			targetNumber?: number
			custom?: never
	  }
	| { type: 'SKILL_CHECK'; skillId: string; custom: true; slot: string }

// The boolean operators (DATA-MODEL.md 4.3). NOT wraps a single check, never a
// group, and groups go at most two deep (the schema holds both limits).
export type ConditionNot = { type: 'NOT'; condition: ConditionLeaf }
type Group<Member> = { type: 'ALL' | 'ANY'; conditions: Member[] }
export type ConditionGroup = Group<
	ConditionLeaf | ConditionNot | Group<ConditionLeaf | ConditionNot>
>
export type Condition = ConditionLeaf | ConditionNot | ConditionGroup

// The numeric stats of a character that MODIFY_ATTRIBUTE can change
// (DATA-MODEL.md 4.4). Mirrors the game's PlayerCharacter, plus xp, which the
// game doesn't have yet.
export type CharacterStat =
	| 'strength'
	| 'dexterity'
	| 'intelligence'
	| 'wisdom'
	| 'personality'
	| 'speed'
	| 'constitution'
	| 'hp'
	| 'sp'
	| 'xp'
	| 'level'
export type StatBar = 'current' | 'max'
export type StatTarget = 'character' | 'party'

// One thing a GIVE_ITEM hands over ([Interactions 18]).
export interface GiveEntry {
	// Its giveLimit count is kept by it. Absent only on a give stored before
	// lists, until it is next saved.
	uid?: string
	itemId: string
	amount?: number
	qualifiers?: Qualifiers // weapons and armor; blank = rolled on pickup
	chance?: number // 0-100, percent per trigger; absent = always gives
	giveLimit?: number // times it may give; absent = unlimited
	target?: StatTarget // absent = character; party = each gets the full amount
}

// What a give holds, on an action or a placement's value. The tools save
// `items`; the single-item fields are how a give was stored before lists and
// are only ever read.
export interface GiveFields extends Partial<Omit<GiveEntry, 'uid'>> {
	items?: GiveEntry[]
}

// Fields beyond SPAWN and TELEPORT are provisional (DATA-MODEL.md 4.4).
// `custom: true` means the value is left to each placement (a custom NPC's
// dialog, a chest's contents), so the action carries no value fields at all
// (DATA-MODEL.md 4.6). Its `slot` is a stable id that the placement's
// customValues are keyed by. Defs stored before slots existed lack it until
// their next save, so code reading stored defs checks for it.
export type Action =
	| { type: 'SHOW_DIALOG'; text: string; custom?: never }
	| { type: 'SHOW_DIALOG'; custom: true; slot: string }
	| ({ type: 'GIVE_ITEM'; custom?: never } & GiveFields)
	| { type: 'GIVE_ITEM'; custom: true; slot: string }
	| { type: 'TAKE_ITEM'; itemId: string; amount?: number; custom?: never }
	| { type: 'TAKE_ITEM'; custom: true; slot: string }
	| {
			type: 'SET_FLAG'
			flag: string
			flagType?: FlagType
			value?: FlagValue // absent = true
	  }
	| {
			type: 'SPAWN'
			defKind: Kind
			defId: string
			quantity?: number
			qualifiers?: Qualifiers // weapons and armor; blank = rolled on pickup
			custom?: never
	  }
	| { type: 'SPAWN'; custom: true; slot: string }
	// A barrier's set encounter ([Combat 7]). Always custom: the groups, which
	// one to show and whether to hide it are filled in per placement.
	| { type: 'SPAWN_MONSTER'; custom: true; slot: string }
	// A random encounter space ([Combat 12]): rolls the zone's difficulty
	// configuration's chance and pool. Always custom: whether it repeats is
	// filled in per placement.
	| { type: 'RANDOM_ENCOUNTER'; custom: true; slot: string }
	// Removes another object from this zone (the quest giver clears the trees).
	// Always custom: the target is picked on the placement.
	| { type: 'REMOVE_OBJECT'; custom: true; slot: string }
	// Pays the player ([Currency 6]). Always custom: which currencies, how much
	// of each and who receives are filled in per placement.
	| { type: 'GIVE_CURRENCY'; custom: true; slot: string }
	// Rolls a loot table into the give menu (a lair's treasure, DATA-MODEL.md
	// 10). Always custom: the table is picked per placement.
	| { type: 'GIVE_LOOT'; custom: true; slot: string }
	| { type: 'REMOVE_SELF' }
	// Switches this placement to its def's altLook (DATA-MODEL.md 14.2). Objects
	// only, and one way.
	| { type: 'SWITCH_LOOK' }
	// Item uses only (DATA-MODEL.md 14). LIGHT lights the item being used;
	// REFILL_LIGHT lets the player pick a refillable light in the same pack.
	| { type: 'LIGHT' }
	| { type: 'REFILL_LIGHT' }
	| { type: 'TELEPORT'; destination: Destination }
	| { type: 'PLAY_SOUND'; sound: string }
	| {
			type: 'MODIFY_ATTRIBUTE'
			attribute: CharacterStat
			amount: number // negative allowed
			bar?: StatBar // hp and sp only; absent = current
			target?: StatTarget // absent = character
	  }

export interface Interaction {
	id: string
	on: InteractionType
	conditions?: Condition[]
	hint?: string // shown when the conditions fail (DATA-MODEL.md 4.7)
	actions: Action[]
	// Run when the interaction's SKILL_CHECK roll fails; nothing else falls
	// through to the next interaction.
	failActions?: Action[]
	limit?: number // times it can run; absent = unlimited, 1 = once
}

export type InteractionType =
	| 'WALK'
	| 'ENTER' // portals only: the gate on entering (DATA-MODEL.md 1.3)
	| 'TALK'
	| 'PICKUP'
	| 'DROP'
	| 'USE'
	| 'OPEN'
	| 'SEARCH'
	| 'CLOSE'
	| 'BUMP_INTERACT'
