import { z } from 'zod'
// Relative, and not the barrels, on purpose: the MCP runs schema files through
// tsx, which can't resolve a runtime `@/` import (ARCHITECTURE.md 6.1).
import { SPELL_EFFECT_TARGETS } from '../lib/constants/spellEffect'
import type { Spell, SpellAmount } from '../lib/types/spell'
import { randomRollSchema } from './contentSchemas'
import { tagListSchema } from './tagSchema'

const whole = (label: string) =>
	z
		.number({ error: `${label} must be a number` })
		.int(`${label} must be a whole number`)

// What an effect does for the caster's level (DATA-MODEL.md 23). A blank
// number is absent, and `timesLevel` is stored only when true.
const amountSchema = z
	.object({
		base: randomRollSchema.optional(),
		everyLevels: whole('Levels').min(1, 'At least 1').optional(),
		bonus: whole('Bonus').optional(),
		perLevel: whole('Per level').min(0, 'Cannot be negative').optional(),
		timesLevel: z.boolean().optional(),
	})
	.refine(
		(a) => a.base || a.bonus || a.perLevel || a.everyLevels,
		'An amount needs dice or a number',
	)
	.transform(({ timesLevel, ...rest }): SpellAmount =>
		timesLevel ? { ...rest, timesLevel } : rest,
	)

// Blank inputs or a 0 radius mean the spell casts no light.
const lightSchema = z
	.object({
		radius: whole('Radius').min(0, 'Cannot be negative').optional(),
		everyLevels: whole('Levels').min(1, 'At least 1').optional(),
		maxRadius: whole('Max radius').min(1, 'At least 1').optional(),
	})
	.superRefine(({ radius, everyLevels, maxRadius }, ctx) => {
		const fail = (path: string, message: string) =>
			ctx.addIssue({ code: 'custom', path: [path], message })
		if (!radius && (everyLevels || maxRadius)) fail('radius', 'Set a radius')
		if (radius && maxRadius && maxRadius < radius) {
			fail('maxRadius', 'Less than the radius')
		}
	})
	.transform(({ radius, ...rest }) =>
		radius ? { radius, ...rest } : undefined,
	)

const spellShape = z.object({
	id: z
		.string()
		.trim()
		.min(1, 'ID is required')
		.regex(/^[A-Za-z0-9_-]+$/, 'Letters, numbers, - and _ only'),
	name: z.string().trim().min(1, 'Name is required'),
	description: z.string().trim().min(1, 'Description is required'),
	tags: tagListSchema.optional(),
	// Stored only when true.
	isPrayer: z
		.boolean()
		.optional()
		.transform((v) => (v || undefined) as boolean | undefined),
	spCost: whole('Cost').min(0, 'Cannot be negative'),
	// A cleared select gives null or '', stored as absent.
	target: z.preprocess(
		(v) => v || undefined,
		z.enum(SPELL_EFFECT_TARGETS).optional(),
	),
	range: whole('Range').min(0, 'Cannot be negative').optional(),
	// Minutes, or 'combat' for the whole fight; absent = instant.
	duration: z
		.union([
			whole('Duration').min(0, 'Cannot be negative'),
			z.literal('combat'),
		])
		.optional(),
	durationPerLevel: whole('Per level').min(0, 'Cannot be negative').optional(),
	light: lightSchema.optional(),
	// The MCP checks each _id exists.
	effects: z
		.array(
			z.object({
				effectId: z.string().min(1, 'Pick an effect'),
				amount: amountSchema.optional(),
			}),
		)
		.min(1, 'Add at least one effect')
		.refine(
			(list) => new Set(list.map((e) => e.effectId)).size === list.length,
			'An effect can be listed only once',
		),
})

export const spellSchema = spellShape.superRefine((spell, ctx) => {
	// A base of 0 is for a time that comes from the level alone.
	if (spell.duration === 0 && !spell.durationPerLevel) {
		ctx.addIssue({
			code: 'custom',
			path: ['duration'],
			message: 'At least 1 minute, or add minutes per level',
		})
	}
	if (spell.durationPerLevel && typeof spell.duration !== 'number') {
		ctx.addIssue({
			code: 'custom',
			path: ['durationPerLevel'],
			message: 'Needs a duration in minutes',
		})
	}
}) satisfies z.ZodType<Spell>

export type SpellFormData = z.infer<typeof spellSchema>
