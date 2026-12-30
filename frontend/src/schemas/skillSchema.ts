import { z } from 'zod'
// Relative, and not the barrels, on purpose: the MCP runs schema files through
// tsx, which can't resolve a runtime `@/` import (ARCHITECTURE.md 6.1).
import { WEAPON_TYPES } from '../lib/constants/gear'
import { SKILL_CATEGORIES } from '../lib/constants/skill'
import type { Skill } from '../lib/types/skill'
import { itemDefSchema } from './contentSchemas'
import { tagListSchema } from './tagSchema'
import { addValueIssues, saveValue, valueFormSchema } from './valueForm'

export const skillSchema = z.object({
	id: z
		.string()
		.trim()
		.min(1, 'ID is required')
		.regex(/^[A-Za-z0-9_-]+$/, 'Letters, numbers, - and _ only'),
	name: z.string().trim().min(1, 'Name is required'),
	description: z.string().trim().min(1, 'Description is required'),
	tags: tagListSchema.optional(),
	category: z.enum(SKILL_CATEGORIES, { error: 'Pick a category' }),
	// Repeats are dropped.
	weaponTypes: z
		.array(z.enum(WEAPON_TYPES))
		.min(1, 'Pick at least one weapon type')
		.transform((v) => [...new Set(v)]),
	// The base price a trainer adjusts, shaped like an item's.
	value: itemDefSchema.shape.value,
}) satisfies z.ZodType<Skill>

// The skill form: the price's inputs may be blank, as on the item forms.
export const skillFormSchema = skillSchema
	.extend({ value: valueFormSchema })
	.superRefine(addValueIssues)
	.transform((s) => ({ ...s, value: saveValue(s.value) }))

export type SkillFormData = z.infer<typeof skillFormSchema>
