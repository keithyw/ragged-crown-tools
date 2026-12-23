// Loot (DATA-MODEL.md 10, Trello [Currency 14], [Currency 15]). Item pools and
// loot tables, both in `loot_tables`, told apart by `kind`. Shared with the
// game (listed in shared.ts), which rolls them ([Currency 18]): types only.

import type { RandomRoll } from './core'
import type { Currency } from './currency'
import type { Qualifiers } from './gear'

// An inclusive whole-number range: "4-8".
export interface Range {
	min: number
	max: number
}

// One line of a pool: an item, or another pool ("any weapon" is one line).
// Exactly one of itemId and poolId.
export interface PoolEntry {
	weight: number // whole number, 1 or more; its odds are weight / total
	itemId?: string // an item, weapon or armor def's _id
	poolId?: string // another pool's _id; a pool never contains itself
	amount?: Range // any item (a merchant's stock, a drop); absent = 1
	qualifiers?: Qualifiers // weapons and armor; blank = rolled from the zone
}

// A named, weighted list: "Magic items" (potions common, a relic at 1).
export interface ItemPool {
	id: string
	name: string
	kind: 'pool'
	entries: PoolEntry[]
}

// One currency of a table: dice, and how often it drops at all.
export type LootCoin = RandomRoll & { chance?: number } // chance absent = always

// One draw from a pool: "Magic items, 30%, 1-1".
export interface LootDraw {
	poolId: string
	chance?: number // whole-number percentage; absent = always
	count: Range // how many picks
}

// What a source drops: coins, and draws from pools.
export interface LootTable {
	id: string
	name: string
	kind: 'loot'
	currency?: Partial<Record<Currency, LootCoin>>
	draws?: LootDraw[]
}

export type LootDoc = ItemPool | LootTable
