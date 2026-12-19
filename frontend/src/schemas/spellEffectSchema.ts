import { z } from 'zod'
// Relative, and not the barrels, on purpose: the MCP runs schema files through
// tsx, which can't resolve a runtime `@/` import (ARCHITECTURE.md 6.1).
import { SPELL_EFFECT_TARGETS } from '../lib/constants/spellEffect'
import type { SpellEffect, SpellEffectType } from '../lib/types/spellEffect'
import { tagListSchema } from './tagSchema'

// What a type and an effect share.
const common = {
	id: z
		.string()
		.trim()
		.min(1, 'ID is required')
		.regex(/^[A-Za-z0-9_-]+$/, 'Letters, numbers, - and _ only'),
	name: z.string().trim().min(1, 'Name is required'),
	description: z.string().trim().min(1, 'Description is required'),
	tags: tagListSchema.optional(),
}

export const spellEffectTypeSchema = z.object(
	common,
) satisfies z.ZodType<SpellEffectType>

export const spellEffectSchema = z.object({
	...common,
	// Repeats are dropped. The MCP checks each _id exists.
	typeIds: z
		.array(z.string())
		.min(1, 'Pick at least one type')
		.transform((v) => [...new Set(v)]),
	// A cleared select gives null or '', stored as absent.
	target: z.preprocess(
		(v) => v || undefined,
		z.enum(SPELL_EFFECT_TARGETS).optional(),
	),
}) satisfies z.ZodType<SpellEffect>

export type SpellEffectTypeFormData = z.infer<typeof spellEffectTypeSchema>
export type SpellEffectFormData = z.infer<typeof spellEffectSchema>
