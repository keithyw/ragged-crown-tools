import { z } from 'zod'
// Relative, and not the barrels, on purpose: the MCP runs schema files through
// tsx, which can't resolve a runtime `@/` import (ARCHITECTURE.md 6.1).
import { RACE_STANDARD } from '../lib/constants/race'
import type { Race } from '../lib/types/race'
import { tagListSchema } from './tagSchema'

// Drops the keys that are undefined; an object with none left becomes absent.
const compact = <T extends Record<string, unknown>>(o: T): T | undefined => {
	const kept = Object.entries(o).filter(([, v]) => v !== undefined)
	return kept.length > 0 ? (Object.fromEntries(kept) as T) : undefined
}

// An optional list of _ids: repeats are dropped, and an empty list is stored as
// absent. The MCP checks each _id exists.
const idList = z
	.array(z.string())
	.transform((v) => (v.length > 0 ? [...new Set(v)] : undefined))
	.optional()

const whole = z.number().int().min(1, 'At least 1')

// A blank field, or one equal to the standard, is stored as absent, and an
// attribute with nothing left is dropped, so it stays the standard
// (DATA-MODEL.md 15). The forms start from the standard, so this is what keeps
// a stored race to the differences.
const attributeSchema = z
	.object({
		base: whole.optional(),
		min: whole.optional(),
		max: whole.optional(),
	})
	.transform((a) =>
		compact({
			base: a.base === RACE_STANDARD.base ? undefined : a.base,
			min: a.min === RACE_STANDARD.min ? undefined : a.min,
			max: a.max === RACE_STANDARD.max ? undefined : a.max,
		}),
	)
	.optional()

export const raceSchema = z
	.object({
		id: z
			.string()
			.trim()
			.min(1, 'ID is required')
			.regex(/^[A-Za-z0-9_-]+$/, 'Letters, numbers, - and _ only'),
		name: z.string().trim().min(1, 'Name is required'),
		description: z.string().trim().min(1, 'Description is required'),
		tags: tagListSchema.optional(),
		attributes: z
			.object({
				strength: attributeSchema,
				dexterity: attributeSchema,
				intelligence: attributeSchema,
				wisdom: attributeSchema,
				personality: attributeSchema,
				speed: attributeSchema,
				constitution: attributeSchema,
			})
			.transform(compact)
			.optional(),
		startingAge: z
			.object({
				min: whole,
				max: whole,
			})
			.refine((a) => a.min <= a.max, {
				path: ['max'],
				message: 'Must be at least the minimum age',
			}),
		traitIds: idList,
		skillIds: idList,
	})
	.superRefine((race, ctx) => {
		// The numbers a race leaves out are the standard, so check the whole.
		for (const [name, a] of Object.entries(race.attributes ?? {})) {
			const min = a.min ?? RACE_STANDARD.min
			const base = a.base ?? RACE_STANDARD.base
			const max = a.max ?? RACE_STANDARD.max
			if (min > base || base > max) {
				ctx.addIssue({
					code: 'custom',
					path: ['attributes', name, 'base'],
					message: `Needs min (${min}) <= base (${base}) <= max (${max})`,
				})
			}
		}
	}) satisfies z.ZodType<Race>

export type RaceFormData = z.infer<typeof raceSchema>
