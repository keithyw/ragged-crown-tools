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
