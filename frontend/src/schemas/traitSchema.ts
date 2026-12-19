import { z } from 'zod'
// Type only, so the MCP's tsx run doesn't need to resolve it.
import type { Trait } from '../lib/types/trait'
import { tagListSchema } from './tagSchema'

export const traitSchema = z.object({
	id: z
		.string()
		.trim()
		.min(1, 'ID is required')
		.regex(/^[A-Za-z0-9_-]+$/, 'Letters, numbers, - and _ only'),
	name: z.string().trim().min(1, 'Name is required'),
	description: z.string().trim().min(1, 'Description is required'),
	tags: tagListSchema.optional(),
	// Stored only when true.
	isActive: z
		.boolean()
		.optional()
		.transform((v) => (v || undefined) as boolean | undefined),
	// Repeats are dropped, and an empty list is stored as absent. The MCP checks
	// each _id exists.
	effectIds: z
		.array(z.string())
		.transform((v) => (v.length > 0 ? [...new Set(v)] : undefined))
		.optional(),
	prohibitedTags: tagListSchema.optional(),
}) satisfies z.ZodType<Trait>

export type TraitFormData = z.infer<typeof traitSchema>
