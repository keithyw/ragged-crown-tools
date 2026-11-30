import { z } from 'zod'
// Relative, not '@/': the MCP runs this file through tsx (ARCHITECTURE.md 6.1).
import { RANDOM_ENCOUNTERS } from '../lib/constants/encounters'
import type { Placement, Zone } from '@/lib/types'
import { ZONE_STATUSES } from '../lib/types/zoneReview'
import { placementSchema, positionSchema } from './contentSchemas'

// The zone the builder saves: details, terrain, starting position and
// placements. `dimensions` is not stored (it is the terrain's size).
// `edgeExits` is not edited by the builder yet.
//
// Kept free of object-level refinements so `.pick` works on it (zod 4 throws
// when picking from an object that has them); the cross-field check is below.
const zoneBaseSchema = z.object({
	id: z
		.string()
		.trim()
		.min(1, 'ID is required')
		.regex(/^[A-Za-z0-9_-]+$/, 'Letters, numbers, - and _ only'), // user generated for now
	name: z.string().trim().min(1, 'Name is required'),
	// A difficulty configuration's _id.
	difficultyId: z.string().min(1, 'Pick a difficulty'),
	// Absent reads as 'none' ([Tools 29]).
	randomEncounters: z.enum(RANDOM_ENCOUNTERS).optional(),
	// Resting is allowed unless this says no, so only false is stored ([Time 6]).
	// Typed as a boolean so the form keeps a plain checkbox.
	canRest: z
		.boolean()
		.transform((v) => (v === false ? false : undefined) as boolean | undefined)
		.optional(),
	// Absent = false, never stored false ([Tools 33]).
	isDark: z
		.boolean()
		.transform((v) => (v || undefined) as boolean | undefined)
		.optional(),
	// Tile _ids, indexed [y][x]
	terrain: z
		.array(z.array(z.string().min(1)).min(1))
		.min(1, 'Draw a map first')
		.refine(
			(rows) => rows.every((r) => r.length === rows[0].length),
			'Every row of the map must be the same width',
		),
	startingPosition: positionSchema,
	// Things placed on the terrain, keyed by "x,y" (see cellKey). Each cell's
	// stack runs bottom to top, and a cell with nothing has no key at all.
	placements: z
		.record(
			z.string().regex(/^\d+,\d+$/, 'A placement key must look like "x,y"'),
			z.array(placementSchema).min(1, 'A cell with no placements has no key'),
		)
		.optional(),
	// Review state (tools only, see lib/types/zoneReview.ts). Optional: a zone
	// drawn by hand has none. The builder doesn't edit them; the edit page
	// merges the loaded zone back in so a save keeps them.
	status: z.enum(ZONE_STATUSES).optional(),
	// An empty note is stored as absent.
	reviewNote: z
		.string()
		.optional()
		.transform((v) => v?.trim() || undefined),
})

export const zoneSchema = zoneBaseSchema.superRefine((zone, ctx) => {
	const height = zone.terrain.length
	const width = zone.terrain[0]?.length ?? 0
	const { x, y } = zone.startingPosition
	if (x >= width || y >= height) {
		ctx.addIssue({
			code: 'custom',
			path: ['startingPosition'],
			message: 'The start position must be inside the map',
		})
	}
	for (const key of Object.keys(zone.placements ?? {})) {
		const [px, py] = key.split(',').map(Number)
		if (px >= width || py >= height) {
			ctx.addIssue({
				code: 'custom',
				path: ['placements', key],
				message: `A placement at ${key} is outside the map`,
			})
		}
	}
	// A flag name keys its object's entry in the zone's flags, so two would
	// share one (DATA-MODEL.md 4.9). Container contents are included.
	const named = new Map<string, string>()
	const checkNames = (list: Placement[], path: (string | number)[]) =>
		list.forEach((p, i) => {
			if (p.flagName !== undefined) {
				const first = named.get(p.flagName)
				if (first) {
					ctx.addIssue({
						code: 'custom',
						path: [...path, i, 'flagName'],
						message: `Flag name '${p.flagName}' is already used at ${first}`,
					})
				} else {
					named.set(p.flagName, [...path, i].slice(1).join('.'))
				}
			}
			if (p.contents) checkNames(p.contents, [...path, i, 'contents'])
		})
	for (const [key, list] of Object.entries(zone.placements ?? {})) {
		checkNames(list ?? [], ['placements', key])
	}
	// Without a note Claude can't tell what is being redone, or why.
	if (zone.status === 'redo' && !zone.reviewNote) {
		ctx.addIssue({
			code: 'custom',
			path: ['reviewNote'],
			message: 'A redo needs a note',
		})
	}
}) satisfies z.ZodType<Zone>

// The fields the details form edits.
export const zoneDetailsSchema = zoneBaseSchema.pick({
	id: true,
	name: true,
	difficultyId: true,
	randomEncounters: true,
	canRest: true,
	isDark: true,
})

export type ZoneDetailsFormData = z.infer<typeof zoneDetailsSchema>
