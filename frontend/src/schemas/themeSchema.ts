import { z } from 'zod'
// Relative, and not the barrels, on purpose: the MCP runs schema files through
// tsx, which can't resolve a runtime `@/` import (ARCHITECTURE.md 6.1).
import type { Theme } from '../lib/types/theme'
import { ZONE_STATUSES } from '../lib/types/zoneReview'

// A list of def _ids. Repeats are dropped, and an empty list is stored as
// absent. The MCP checks each _id exists and is the list's kind.
const idList = z
	.array(z.string())
	.transform((v) => (v.length > 0 ? [...new Set(v)] : undefined))
	.optional()

export const themeSchema = z
	.object({
		id: z
			.string()
			.trim()
			.min(1, 'ID is required')
			.regex(/^[A-Za-z0-9_-]+$/, 'Letters, numbers, - and _ only'),
		name: z.string().trim().min(1, 'Name is required'),
		description: z.string().trim().min(1, 'Description is required'),
		terrainIds: idList,
		objectIds: idList,
		portalIds: idList,
		itemIds: idList,
		monsterIds: idList,
		status: z.enum(ZONE_STATUSES).optional(),
		// An empty note is stored as absent.
		reviewNote: z
			.string()
			.optional()
			.transform((v) => v?.trim() || undefined),
	})
	.superRefine((theme, ctx) => {
		// Without a note Claude can't tell what is being redone, or why.
		if (theme.status === 'redo' && !theme.reviewNote) {
			ctx.addIssue({
				code: 'custom',
				path: ['reviewNote'],
				message: 'A redo needs a note',
			})
		}
	}) satisfies z.ZodType<Theme>

export type ThemeFormData = z.infer<typeof themeSchema>
