import { z } from 'zod'
// Relative, and not the barrels, on purpose: the MCP runs schema files through
// tsx, which can't resolve a runtime `@/` import (ARCHITECTURE.md 6.1).
import { CLASS_TIERS } from '../lib/constants/characterClass'
import { ATTRIBUTES } from '../lib/constants/race'
import type { CharacterClass } from '../lib/types/characterClass'
import { idListSchema } from './idListSchema'
import { tagListSchema } from './tagSchema'

const minimum = z.number().int().min(1, 'At least 1').optional()

const points = z.number().int().min(0, 'Cannot be negative').optional()

export const characterClassSchema = z
	.object({
		id: z
			.string()
			.trim()
			.min(1, 'ID is required')
			.regex(/^[A-Za-z0-9_-]+$/, 'Letters, numbers, - and _ only'),
		name: z.string().trim().min(1, 'Name is required'),
		description: z.string().trim().min(1, 'Description is required'),
		tier: z.enum(CLASS_TIERS, { error: 'Pick a tier' }),
		connectedIds: idListSchema,
		pointCost: z
			.number({ error: 'Cost is required' })
			.int()
			.min(0, 'Cannot be negative'),
		levelsPerAttackDie: z
			.number({ error: 'Levels per attack die is required' })
			.int()
			.min(1, 'At least 1'),
		xpPercent: z
			.number({ error: 'XP percentage is required' })
			.int()
			.min(1, 'At least 1'),
		hpPerLevel: z
			.number({ error: 'HP per level is required' })
			.int()
			.min(1, 'At least 1'),
		spPerLevel: z.number().int().min(1, 'At least 1').optional(),
		// None chosen is stored as absent.
		spAttribute: z
			.enum(ATTRIBUTES.map((a) => a.value))
			.nullish()
			.transform((v) => v ?? undefined),
		// A blank or 0 pool is dropped. Every class gives some points.
		skillPoints: z
			.object({
				weapons: points,
				academic: points,
				spiritual: points,
				sleightOfHand: points,
				free: points,
			})
			.transform((p): CharacterClass['skillPoints'] =>
				Object.fromEntries(Object.entries(p).filter(([, v]) => v)),
			)
			.refine((p) => Object.keys(p).length > 0, {
				error: 'Give at least one skill point',
				path: ['weapons'],
			}),
		tags: tagListSchema.optional(),
		prohibitedTags: tagListSchema.optional(),
		// A blank attribute is dropped, and with none left the whole is absent.
		minimums: z
			.object({
				strength: minimum,
				dexterity: minimum,
				intelligence: minimum,
				wisdom: minimum,
				personality: minimum,
				speed: minimum,
				constitution: minimum,
			})
			.transform((m): CharacterClass['minimums'] => {
				const set = Object.entries(m).filter(([, v]) => v !== undefined)
				return set.length > 0 ? Object.fromEntries(set) : undefined
			})
			.optional(),
		skillIds: idListSchema,
		traitIds: idListSchema,
		ethosIds: idListSchema,
	})
	.refine((c) => !c.spPerLevel || c.spAttribute, {
		error: 'Pick the attribute that adds to SP',
		path: ['spAttribute'],
	})
	.refine((c) => !c.spAttribute || c.spPerLevel, {
		error: 'Give the SP per level, or clear the attribute',
		path: ['spPerLevel'],
	}) satisfies z.ZodType<CharacterClass>

export type CharacterClassFormData = z.infer<typeof characterClassSchema>
