import { z } from 'zod'
// Relative, and not the barrels, on purpose: the MCP runs schema files through
// tsx, which can't resolve a runtime `@/` import (ARCHITECTURE.md 6.1).
import { WEAPON_TYPES } from '../lib/constants/gear'
import type { Skill } from '../lib/types/skill'
import { tagListSchema } from './tagSchema'

export const skillSchema = z.object({
	id: z
		.string()
		.trim()
		.min(1, 'ID is required')
		.regex(/^[A-Za-z0-9_-]+$/, 'Letters, numbers, - and _ only'),
	name: z.string().trim().min(1, 'Name is required'),
	description: z.string().trim().min(1, 'Description is required'),
	tags: tagListSchema.optional(),
	// Repeats are dropped.
	weaponTypes: z
		.array(z.enum(WEAPON_TYPES))
		.min(1, 'Pick at least one weapon type')
		.transform((v) => [...new Set(v)]),
}) satisfies z.ZodType<Skill>

export type SkillFormData = z.infer<typeof skillSchema>
