import { z } from 'zod'
// Type only, so the MCP's tsx run doesn't need to resolve it.
import type { Deity } from '../lib/types/deity'
import { idListSchema } from './idListSchema'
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
	// Repeats are dropped. The MCP checks each _id exists.
	ethosIds: z
		.array(z.string())
		.min(1, 'Pick at least one ethos')
		.transform((v) => [...new Set(v)]),
	traitIds: idListSchema,
}) satisfies z.ZodType<Deity>

export type DeityFormData = z.infer<typeof deitySchema>
