// What a race's attributes fall back to, and the attributes a race sets
// (DATA-MODEL.md 15). The game keeps a copy: keep them in step.
//
// The relative import is for the MCP, which runs schema files through tsx and
// doesn't resolve '@/' (ARCHITECTURE.md 6.1).
import type { Attribute } from '../types/race'

// The seven attributes, in sheet order. `Record` in RACE_STANDARD makes tsc
// fail if one is missing here.
export const ATTRIBUTES: { value: Attribute; label: string }[] = [
	{ value: 'strength', label: 'Strength' },
	{ value: 'dexterity', label: 'Dexterity' },
	{ value: 'intelligence', label: 'Intelligence' },
	{ value: 'wisdom', label: 'Wisdom' },
	{ value: 'personality', label: 'Personality' },
	{ value: 'speed', label: 'Speed' },
	{ value: 'constitution', label: 'Constitution' },
]

// An attribute a race leaves out, or a field of it left blank. Creation only.
export const RACE_STANDARD = { base: 10, min: 3, max: 18 } as const

// What the race forms start from, so the designer changes only what differs.
// The schema drops whatever still equals the standard when it saves.
export const standardAttributes = (): Record<
	Attribute,
	{ base: number; min: number; max: number }
> =>
	Object.fromEntries(
		ATTRIBUTES.map((a) => [a.value, { ...RACE_STANDARD }]),
	) as Record<Attribute, { base: number; min: number; max: number }>
