// Zones and what is placed on them (DATA-MODEL.md 2 and 3).
// Shared with the game (imported there via @shared/types): types only, keep tools-only fields out
// (see ARCHITECTURE.md 5).

import type { Destination, Kind, Position } from './core'
import type { Currency } from './currency'
import type { DrinkType, MealType, RoomType, TileDef } from './defs'
import type { Qualifiers } from './gear'
import type {
	FlagType,
	GiveFields,
	Interaction,
	StatTarget,
} from './interactions'

export type Direction = 'north' | 'south' | 'east' | 'west'

// "x,y", x first, no spaces. Only build it with cellKey(x, y).
export type CellKey = `${number},${number}`

// One instance of a def on the map.
export interface Placement {
	uid: string // stable id for this instance (runtime state refers to it)
	defKind: Kind // with defId, a composite key: kind says which collection
	defId: string // the def's _id
	quantity?: number // items with a maxQuantity
	qualifiers?: Qualifiers // weapons and armor; blank = rolled on pickup
	interactions?: Interaction[] // per-instance overrides, checked before the def's
	contents?: Placement[] // containers; depth-limited
	destination?: Destination // portals only
	customValues?: Record<string, CustomValue> // keyed by the def's slot ids
	flagName?: string // its entry's key in the zone's flags; absent = uid. Unique in the zone
	// Merchants only (DATA-MODEL.md 24.1, [Merchants 5]).
	stock?: string // an item pool's _id; every entry is offered
	isFixedStock?: boolean // absent = false, never stored `false`: the pool's set quantities, no roll
	priceAdjustment?: number // whole percent, may be negative; absent = 0, never stored 0. Applies to sales and purchases
	maxCurrency?: number // most gold held at a time, whole number; the merchant converts coin
	// Innkeepers only (24.3): the rooms offered. `priceAdjustment` and `maxCurrency` apply too.
	rooms?: RoomType[]
	// Innkeepers only (24.3): this inn offers Create Character. Absent = false, never stored `false`.
	canCreateCharacters?: boolean
	// Innkeepers only (24.3): nobody can be dropped from the party here. Absent = false, never stored `false`.
	noDismiss?: boolean
	// Innkeepers only (24.3): the NPCs who can be recruited here ([NPCs 4]).
	recruits?: Recruit[]
	// Barkeeps only (24.4): what is served and the rumors for sale. `priceAdjustment` (drinks and
	// meals, not rumors) and `maxCurrency` apply too.
	drinks?: DrinkType[]
	meals?: MealType[]
	rumors?: Rumor[]
	// Trainers only (24.5): everything a trainer does is set per placement. `priceAdjustment`
	// (skill prices) applies too.
	name?: string // replaces the def's name
	greeting?: string // said when the player interacts
	classIds?: string[] // the classes it trains
	skillIds?: string[] // the skills it offers, each belonging to one of those classes
	maxLevel?: number // the highest level it trains to
}

// An NPC an innkeeper offers for recruiting (DATA-MODEL.md 24.3), once the
// global flag is set.
export interface Recruit {
	npcId: string // an NPC's _id
	flag: string // a global flag's name
}

// A rumor a barkeep sells (DATA-MODEL.md 24.4). The player sees the title in the
// list and the text once it is bought. Not marked true or false: that is the
// designer's business.
export interface Rumor {
	uid: string // generated; the game remembers which rumors were heard by it
	title: string // short, shown before buying
	text: string // the message shown on buying
	price?: { amount: number; currency: Currency } // absent = free
}

// One monster group of an encounter ([Combat 7], [Combat 1]): a monster def
// and how many. A blank `count` is rolled from the def's numberAppearing (a
// unique monster is always one).
export interface EncounterGroup {
	defId: string // a monster def's _id
	count?: number
}

// A placement's value for one of its def's custom slots (DATA-MODEL.md 4.6):
// the def declares the slot, the placement fills it in. Every field may be
// blank, so unfinished work still saves; finding blanks is zone validation.
export type CustomValue =
	| { type: 'SHOW_DIALOG'; text?: string }
	| {
			type: 'TAKE_ITEM' | 'HAS_ITEM'
			itemId?: string
			amount?: number
	  }
	| { type: 'SKILL_CHECK'; targetNumber?: number } // the skill is on the def
	| ({ type: 'GIVE_ITEM' } & GiveFields) // as on the action
	| {
			type: 'SPAWN'
			defKind?: Kind
			defId?: string
			quantity?: number
			qualifiers?: Qualifiers
	  }
	| {
			type: 'GIVE_CURRENCY'
			amounts?: Partial<Record<Currency, number>> // whole numbers, 1 or more
			target?: StatTarget // absent = character; party = each gets the full amount
	  }
	| {
			type: 'REMOVE_OBJECT'
			targetUid?: string // the uid of an object placement in this zone
	  }
	| {
			type: 'GIVE_LOOT'
			tableId?: string // a loot table's _id (loot_tables, kind 'loot')
	  }
	| {
			type: 'RANDOM_ENCOUNTER'
			repeatable?: boolean // absent = false: the space is gone after its roll
	  }
	| {
			type: 'SPAWN_MONSTER'
			groups?: EncounterGroup[]
			showAs?: number // index into groups: whose sprite the barrier shows
			hideSprite?: boolean // absent = false; the barrier keeps its own look
			// absent = false: a win removes the barrier. True keeps it (a nest
			// to search afterwards, DATA-MODEL.md 10).
			keepOnWin?: boolean
			// absent = false: a flee may make the barrier leave (the monsters'
			// removalChance). True: it never does, only a win clears it (a forced
			// fight, such as an ambush that guards treasure).
			stayOnFlee?: boolean
			fleeText?: string // shown after a flee, so the player knows they're still there
			// Set to true on a win only, never on a flee ([Interactions 31]).
			winFlag?: { flag: string; flagType?: FlagType }
	  }

export interface MoveResult {
	canMove: boolean
	nextPos: Position
	targetTile?: TileDef
	blockReason?: string
}

// Where a zone's random encounters come from (DATA-MODEL.md 2.5).
export type RandomEncounters = 'none' | 'terrain' | 'config'

export interface Zone {
	id: string
	name: string
	dimensions?: { width: number; height: number }
	difficultyId: string // a difficulty configuration's _id; it holds the level ([Tools 26])
	randomEncounters?: RandomEncounters // absent = none ([Tools 29])
	canRest?: boolean // absent = true; only false is stored (DATA-MODEL.md 11.1)
	isDark?: boolean // absent = false; only light shows (DATA-MODEL.md 13)
	startingPosition?: Position
	terrain: string[][] // terrain def _ids, indexed [y][x]
	placements?: Partial<Record<CellKey, Placement[]>> // each cell bottom to top
	edgeExits?: Partial<Record<Direction, Destination>>
}
