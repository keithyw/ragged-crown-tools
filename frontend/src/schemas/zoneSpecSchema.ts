import { z } from 'zod'
// Relative, and not the barrels, on purpose: the MCP runs schema files through
// tsx, which can't resolve a runtime `@/` import (ARCHITECTURE.md 6.1).
import { RANDOM_ENCOUNTERS } from '../lib/constants/encounters'
import { ZONE_SPEC_STATUSES, type ZoneSpec } from '../lib/types/zoneSpec'
import { MAX_ZONE_SIZE, MIN_ZONE_SIZE } from '../lib/utils/Zonegrid'

const sizeError = `Whole number from ${MIN_ZONE_SIZE} to ${MAX_ZONE_SIZE}`
const zoneSize = z
	.number({ error: sizeError })
	.int(sizeError)
	.min(MIN_ZONE_SIZE, sizeError)
	.max(MAX_ZONE_SIZE, sizeError)

// A request for a generated zone (DATA-MODEL.md 2.3). Deliberately small: a
// field is added when a real zone shows the need for it.
export const zoneSpecSchema = z.object({
	// Same rule as a zone's id, because the generated zone takes this one.
	id: z
		.string()
		.trim()
		.min(1, 'ID is required')
		.regex(/^[A-Za-z0-9_-]+$/, 'Letters, numbers, - and _ only'),
	name: z.string().trim().min(1, 'Name is required'),
	width: zoneSize,
	height: zoneSize,
	difficultyId: z.string().min(1, 'Pick a difficulty'),
	// A spec for a town asks for 'none' ([Tools 29]).
	randomEncounters: z.enum(RANDOM_ENCOUNTERS).default('none'),
	// As on a zone: only false is stored ([Time 6]).
	canRest: z
		.boolean()
		.transform((v) => (v === false ? false : undefined) as boolean | undefined)
		.optional(),
	// As on a zone: only true is stored ([Tools 33]).
	isDark: z
		.boolean()
		.transform((v) => (v || undefined) as boolean | undefined)
		.optional(),
	// "No theme" arrives from the select as null or ''; both are stored as absent.
	// The MCP checks the theme exists.
	themeId: z
		.string()
		.nullable()
		.transform((v) => v || undefined)
		.optional(),
	description: z.string().trim().min(1, 'Description is required'),
	status: z.enum(ZONE_SPEC_STATUSES).default('pending'),
}) satisfies z.ZodType<ZoneSpec>

export type ZoneSpecFormData = z.infer<typeof zoneSpecSchema>
