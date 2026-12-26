// Definitions: the reusable kinds of thing (DATA-MODEL.md 1).
// Shared with the game (imported there via @shared/types): types only, keep tools-only fields out
// (see ARCHITECTURE.md 5).

import type { Kind, RandomRoll } from './core'
import type { Currency } from './currency'
import type { ArmorDef, WeaponDef } from './gear'
import type { Interaction } from './interactions'

// What a thing looks like on the map. Composed into every def.
export interface Glyph {
	symbol: string // 1-2 characters
	color: string // Tailwind text-* class
	bg: string // Tailwind bg-* class
}

// _id is not declared here: it is server-generated and comes with the stored document.
export interface BaseDef {
	id?: string // legacy, display only
	kind: Kind
	name: string
	description?: string
	glyph: Glyph // the backfill when there is no sprite
	spriteId?: string // a sprite's _id; drawn instead of the glyph (DATA-MODEL.md 1.2)
	tags?: string[] // tag values, for filtering; not shown to the player (DATA-MODEL.md 1.7)
}

export interface ContainerSpec {
	capacity: number
	maxDepth?: number // total nesting levels, counting itself; absent, 0 or 1 = no nesting
}

// Light given off: a square of `radius` cells each way (DATA-MODEL.md 13).
export interface LightSpec {
	radius: number
}

// A light a character carries, lit by using the item (DATA-MODEL.md 13.4).
export interface ItemLightSpec extends LightSpec {
	minutes: number // how long it burns
	isRefillable?: boolean // absent = false: removed when burnt out, not left empty
}

// Terrain. Stored in tile_defs.
export interface TileDef extends BaseDef {
	kind: 'terrain'
	moveCost: number
	isWalkable?: boolean
	encounterRate?: number // the chance an encounter happens on a step; what appears is decided elsewhere ([Combat 8])
	// Tall and solid: it blocks sight and light (DATA-MODEL.md 13.2); absent = false.
	blocksView?: boolean
}

// An object's second look, switched to by SWITCH_LOOK (DATA-MODEL.md 14.2). A
// field left out keeps the def's own value, so a false here is meaningful.
export interface AltLook {
	name?: string
	description?: string
	spriteId?: string // a sprite's _id
	isSolid?: boolean
	blocksView?: boolean
	light?: LightSpec
}

// Objects (isSolid) and spaces (!isSolid). Stored in entities.
export interface ObjectDef extends BaseDef {
	kind: 'object'
	isSolid: boolean
	// absent = false. The game draws what is below it (the next thing in the
	// stack, or the terrain); the zone builder outlines it. Say, a random
	// encounter space that looks like the ground.
	isInvisible?: boolean
	// Moving things (DATA-MODEL.md 9). Both flags: absent = false.
	isMoveable?: boolean // the party can push it
	isStackable?: boolean // things may be pushed on top of it
	weight?: number // as on an item; required when isMoveable
	// A bed the party can rest in (DATA-MODEL.md 11.1). A space; absent = false.
	isRestable?: boolean
	// Tall and solid: it blocks sight and light (DATA-MODEL.md 13.2); absent = false.
	blocksView?: boolean
	// A fixed light, such as a fireplace; it never runs out. Absent = no light.
	light?: LightSpec
	moveCost?: number // spaces only; defaults to 1
	numberOfUses?: number // absent = unlimited
	container?: ContainerSpec
	interactions?: Interaction[]
	altLook?: AltLook
}

// What one is worth: an amount of one currency, never a mix (DATA-MODEL.md 8).
export interface ItemValue {
	amount: number // whole number, 1 or more; absent value = 0
	currency: Currency
}

// What every thing the player can carry has: items, weapons and armor extend it.
export interface CarriedDef extends BaseDef {
	weight: number // the base weight of one; a pile is weight x quantity. At most 2 decimals
	maxQuantity?: number // how many fit in one pile; absent = only one. Not numberOfUses
	numberOfUses?: number // absent = unlimited
	isQuestItem?: boolean // absent = false. The game protects it from being dropped or deleted by accident
	value?: ItemValue // absent = 0. A quest item has none: it can't be sold
	interactions?: Interaction[] // on USE
}

// What a missile weapon shoots; the weapon's `type` decides which (DATA-MODEL.md 28).
export type AmmoType = 'arrow' | 'bolt' | 'stone'

// Things that go in the inventory. Stored in items.
// Weapons and armor (gear.ts) are stored there too, told apart by `kind`.
export interface ItemDef extends CarriedDef {
	kind: 'item'
	isCurrency?: boolean // absent = false. `id` names the currency (DATA-MODEL.md 8)
	// Absent = false. Resting away from a bed uses one up (DATA-MODEL.md 11.1).
	isFood?: boolean
	container?: ContainerSpec
	light?: ItemLightSpec // absent = not a light
	litSpriteId?: string // a sprite's _id; drawn while it is lit
	// A quiver or pouch: its count is the quantity, up to maxQuantity, and it
	// takes a quality like a weapon (DATA-MODEL.md 28). Absent = not ammo.
	ammoType?: AmmoType
}

// How common a monster is in random encounters, most common first
// (DATA-MODEL.md 1.3, [Monsters 10]). The weights are the game's.
export type MonsterRarity =
	'common' | 'uncommon' | 'scarce' | 'rare' | 'very rare' | 'ultra rare'

// One way a monster attacks (DATA-MODEL.md 28).
export interface MonsterAttack {
	name: string
	damage: RandomRoll // base damage when it hits, as on a weapon
	range?: number // feet, in steps of 10; absent = melee
}

// Monsters (DATA-MODEL.md 1.3): solid, placed in a zone and bumped to fight,
// or spawned at runtime. No attributes and no gear. Stored in monsters.
export interface MonsterDef extends BaseDef {
	kind: 'monster'
	level: number // whole number, 0 or more
	hp: number // a set number, not dice
	defenseValue: number // whole number, 0 or more, no ceiling (as on armor)
	removalChance: number // 0 to 100: the chance it leaves after the party flees
	attacks: MonsterAttack[] // at least one (DATA-MODEL.md 28)
	initiative?: number // base for the turn order, 1d6 is added each round; absent = 6
	// Where its group starts, in feet, in steps of 10; absent = 10, melee
	// (DATA-MODEL.md 27)
	distance?: number
	// 0 to 100: the chance its group closes 10' in a round; needed past 10'
	advanceChance?: number
	xp: number // experience for beating it, a set whole number; no default
	rarity: MonsterRarity // how often it turns up in random encounters; no default
	numberAppearing: RandomRoll
	terrainIds?: string[] // terrain defs (_id) it can turn up on in the open world; absent = none
	isUnique?: boolean // absent = false. Only ever one; numberAppearing is ignored
	// What one of them carries, dice per currency; absent = none (DATA-MODEL.md 8)
	currency?: Partial<Record<Currency, RandomRoll>>
	// Its individual treasure: a loot table's _id, rolled for each one beaten
	// (DATA-MODEL.md 10); absent = none
	lootTableId?: string
}

// Always walkable; the destination is set per placement. Stored in entities.
export interface PortalDef extends BaseDef {
	kind: 'portal'
	twoWay: boolean // not used yet: every placement has one destination
	interactions?: Interaction[] // normally on WALK
}

// What a merchant is, which decides what a placement of it may carry
// (DATA-MODEL.md 24). A trainer may join; not decided.
// The rooms an innkeeper may offer (DATA-MODEL.md 24.3); each has a base price
// in code (`ROOMS`, lib/constants/merchants.ts).
export type RoomType = 'barn' | 'standard' | 'suite'

// What a barkeep may serve (DATA-MODEL.md 24.4); each has a base price in code
// (`DRINKS` and `MEALS`, lib/constants/merchants.ts). Drinks are alcohol only.
export type DrinkType = 'beer' | 'ale' | 'mead' | 'wine' | 'spirits'
export type MealType = 'peasant' | 'plain' | 'hearty' | 'fine'

export type MerchantType =
	'trader' | 'blacksmith' | 'bowyer' | 'armorer' | 'innkeeper' | 'barkeep'

// Someone the player trades with (DATA-MODEL.md 24). An entity of its own, not
// an object: the stock, prices and currency are set per placement, so the def
// holds only what it is. Stored in merchants.
export interface MerchantDef extends BaseDef {
	kind: 'merchant'
	merchantType: MerchantType
}

export type Def =
	TileDef | ObjectDef | ItemDef | WeaponDef | ArmorDef | MonsterDef | PortalDef
