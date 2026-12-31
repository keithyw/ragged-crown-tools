// Why an object def can't be saved as it is, or undefined ([Tools 31]). The
// object form and the MCP both ask, as they do for currency items. Relative
// imports only, if any are added: the MCP runs this through tsx.
export function moveWeightProblem(def: {
	isMoveable?: boolean
	weight?: number
}): string | undefined {
	return def.isMoveable && def.weight === undefined
		? 'A moveable object needs a weight'
		: undefined
}

// Actions only an object def can run (DATA-MODEL.md 14.2).
export const OBJECT_ONLY_ACTIONS: string[] = ['SWITCH_LOOK']

// Why a def can't switch to a second look as it is, or undefined. Asked by the
// object form and the MCP.
export function secondLookProblem(def: {
	kind?: string
	altLook?: unknown
	interactions?: {
		actions: { type: string }[]
		failActions?: { type: string }[]
	}[]
}): string | undefined {
	const switches = def.interactions?.some((i) =>
		[...i.actions, ...(i.failActions ?? [])].some(
			(a) => a.type === 'SWITCH_LOOK',
		),
	)
	if (!switches) return undefined
	if (def.kind !== 'object') return 'Only an object has a second look'
	return def.altLook
		? undefined
		: 'An interaction switches to the second look, so fill in some of it'
}
