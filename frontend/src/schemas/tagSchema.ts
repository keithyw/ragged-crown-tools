import { z } from 'zod'
// Type only, so the MCP's tsx run doesn't need to resolve it.
import type { Tag } from '../lib/types/tag'

// A tag's value, stored trimmed and lowercased (DATA-MODEL.md 1.7).
export const tagValueSchema = z
	.string()
	.trim()
	.toLowerCase()
	.min(1, 'Tag cannot be empty')

// The `tags` of a def or sprite: repeats are dropped, and an empty list is
// stored as absent. The MCP checks each one is in the `tags` collection.
export const tagListSchema = z
	.array(tagValueSchema)
	.transform((v) => (v.length > 0 ? [...new Set(v)] : undefined))

export const tagSchema = z.object({
	tag: tagValueSchema,
}) satisfies z.ZodType<Tag>
