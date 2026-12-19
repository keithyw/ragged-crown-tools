import { z } from 'zod'

// An optional list of _ids: repeats are dropped, and an empty list is stored as
// absent. The MCP checks each _id exists.
export const idListSchema = z
	.array(z.string())
	.transform((v) => (v.length > 0 ? [...new Set(v)] : undefined))
	.optional()
