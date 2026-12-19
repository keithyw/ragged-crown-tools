import { z } from 'zod'
// Type only, so the MCP's tsx run doesn't need to resolve it.
import type { Deity } from '../lib/types/deity'
import { tagListSchema } from './tagSchema'

export const deitySchema = z.object({
	id: z
		.string()
		.trim()
		.min(1, 'ID is required')
		.regex(/^[A-Za-z0-9_-]+$/, 'Letters, numbers, - and _ only'),
	name: z.string().trim().min(1, 'Name is required'),
	description: z.string().trim().min(1, 'Description is required'),
	tags: tagListSchema.optional(),
	// In both lists repeats are dropped, and the MCP checks each _id exists.
	ethosIds: z
		.array(z.string())
		.min(1, 'Pick at least one ethos')
		.transform((v) => [...new Set(v)]),
	// An empty list is stored as absent.
	traitIds: z
		.array(z.string())
		.transform((v) => (v.length > 0 ? [...new Set(v)] : undefined))
		.optional(),
}) satisfies z.ZodType<Deity>

export type DeityFormData = z.infer<typeof deitySchema>
