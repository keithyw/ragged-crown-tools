// The merchant types behind `MerchantType` (lib/types/defs.ts), with what the
// designer sees. What each type's placement may carry is settled as each type
// is built (DATA-MODEL.md 24).
//
// The schema file imports this one by a relative path (not '@/'), because the
// MCP runs it through tsx (ARCHITECTURE.md 6.1).
import type { MerchantType } from '../types/defs'

type AllListed<U, L extends readonly U[]> = [Exclude<U, L[number]>] extends [
	never,
]
	? true
	: false

export const MERCHANT_TYPES = [
	'trader',
	'blacksmith',
	'bowyer',
	'armorer',
	'innkeeper',
	'barkeep',
] as const satisfies readonly MerchantType[]
export const merchantTypesComplete: AllListed<
	MerchantType,
	typeof MERCHANT_TYPES
> = true

export const MERCHANT_TYPE_LABELS: Record<MerchantType, string> = {
	trader: 'Trader (general store)',
	blacksmith: 'Blacksmith',
	bowyer: 'Bowyer',
	armorer: 'Armorer',
	innkeeper: 'Innkeeper',
	barkeep: 'Barkeep',
}

// What a merchant type may sell ([Merchants 5], DATA-MODEL.md 24). A trader
// sells anything; a specialist only its own goods, and buys only those. An
// innkeeper and a barkeep have no stock (not designed, [Merchants 7],
// [Merchants 8]). Returns why a def doesn't suit, or undefined when it does.
//
// Relative import: the MCP runs this through tsx.
export const merchantStockProblem = (
	type: MerchantType,
	def: { kind: string; isMissile?: boolean },
): string | undefined => {
	const carried = ['item', 'weapon', 'armor'].includes(def.kind)
	if (!carried) return 'only an item, weapon or armor can be stocked'
	switch (type) {
		case 'trader':
			return undefined
		case 'blacksmith':
			return def.kind === 'weapon' && !def.isMissile
				? undefined
				: 'a blacksmith sells melee weapons'
		case 'bowyer':
			return def.kind === 'weapon' && def.isMissile
				? undefined
				: 'a bowyer sells missile weapons'
		case 'armorer':
			return def.kind === 'armor' ? undefined : 'an armorer sells armor'
		default:
			return `a ${type} has no stock`
	}
}
