import { z } from 'zod'
// Type only, so the MCP's tsx run doesn't need to resolve it.
import type { Ethos } from '../lib/types/ethos'
import { tagListSchema } from './tagSchema'

export const ethosSchema = z.object({
	id: z
		.string()
		.trim()
		.min(1, 'ID is required')
		.regex(/^[A-Za-z0-9_-]+$/, 'Letters, numbers, - and _ only'),
	name: z.string().trim().min(1, 'Name is required'),
	description: z.string().trim().min(1, 'Description is required'),
	tags: tagListSchema.optional(),
	prohibitedTags: tagListSchema.optional(),
}) satisfies z.ZodType<Ethos>

export type EthosFormData = z.infer<typeof ethosSchema>
