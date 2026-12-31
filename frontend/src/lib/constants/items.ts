// What an item's uses may hold (DATA-MODEL.md 13.4 and 14, [Interactions 20]).
// The item editor offers only these, and the item form and the MCP both check,
// as they do for currency items. Relative imports only, if any are added: the
// MCP runs this through tsx.
import type { Condition } from '../types/interactions'
import { conditionLeaves } from '../utils/conditions'

// The actions that mean something only on an item being used.
export const ITEM_ONLY_ACTIONS: string[] = ['LIGHT', 'REFILL_LIGHT']

// Everything an item use can do.
export const ITEM_USE_ACTIONS: string[] = [
	'MODIFY_ATTRIBUTE',
	...ITEM_ONLY_ACTIONS,
]

// Why an ammo item can't be saved as it is, or undefined (DATA-MODEL.md 28):
// its count is its quantity, so it has to pile.
export function ammoProblem(def: {
	ammoType?: string
	maxQuantity?: number
}): string | undefined {
	return def.ammoType && def.maxQuantity === undefined
		? 'Ammo needs a Max Quantity'
		: undefined
}

// Why a def's interactions or light can't be saved as they are.
export function itemUseProblems(def: {
	kind: string
	light?: object
	litSpriteId?: string
	interactions?: {
		on: string
		conditions?: Condition[]
		actions: { type: string }[]
		failActions?: { type: string }[]
	}[]
}): { path: string; message: string }[] {
	const problems: { path: string; message: string }[] = []
	const add = (path: string, message: string) =>
		problems.push({ path, message })

	def.interactions?.forEach((it, i) => {
		const path = `interactions.${i}`
		if (def.kind !== 'item') {
			for (const key of ['actions', 'failActions'] as const) {
				it[key]?.forEach((a, j) => {
					if (ITEM_ONLY_ACTIONS.includes(a.type)) {
						add(`${path}.${key}.${j}`, `Only an item's use can ${a.type}`)
					}
				})
			}
			return
		}
		if (it.on !== 'USE') {
			add(`${path}.on`, 'An item can only have uses (on: USE)')
		}
		// A carried item has no placement to read these from.
		it.conditions?.forEach((c, j) => {
			const unreadable = conditionLeaves(c).some(
				(leaf) =>
					('custom' in leaf && leaf.custom) ||
					leaf.type.startsWith('ENCOUNTER_') ||
					leaf.type === 'NPC_IN_PARTY' ||
					leaf.type === 'SKILL_CHECK',
			)
			if (unreadable) {
				add(
					`${path}.conditions.${j}`,
					'An item use has no placement, so it takes no custom, encounter, NPC or skill condition',
				)
			}
		})
		it.actions.forEach((a, j) => {
			if (!ITEM_USE_ACTIONS.includes(a.type)) {
				add(
					`${path}.actions.${j}`,
					`An item use can't ${a.type} (allowed: ${ITEM_USE_ACTIONS.join(', ')})`,
				)
			} else if (a.type === 'LIGHT' && !def.light) {
				add(`${path}.actions.${j}`, 'LIGHT needs the item to have a light')
			}
		})
	})
	if (def.litSpriteId && !def.light) {
		add('litSpriteId', 'A lit sprite needs a light')
	}
	return problems
}
