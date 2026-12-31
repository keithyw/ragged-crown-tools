import { z } from 'zod'
// Relative, and not the barrels, on purpose: the MCP runs schema files through
// tsx, which can't resolve a runtime `@/` import (ARCHITECTURE.md 6.1).
import { WEAPON_TYPES } from '../lib/constants/gear'
import { SKILL_CATEGORIES } from '../lib/constants/skill'
import type { Skill } from '../lib/types/skill'
import { itemDefSchema } from './contentSchemas'
import { tagListSchema } from './tagSchema'
import { addValueIssues, saveValue, valueFormSchema } from './valueForm'

// The bare fields; the MCP reads its keys to name unknown ones.
export const skillShape = z.object({
	id: z
		.string()
		.trim()
		.min(1, 'ID is required')
		.regex(/^[A-Za-z0-9_-]+$/, 'Letters, numbers, - and _ only'),
	name: z.string().trim().min(1, 'Name is required'),
	description: z.string().trim().min(1, 'Description is required'),
	tags: tagListSchema.optional(),
	category: z.enum(SKILL_CATEGORIES, { error: 'Pick a category' }),
	// Repeats are dropped.
	weaponTypes: z
		.array(z.enum(WEAPON_TYPES))
		.transform((v) => [...new Set(v)])
		.optional(),
	// The base price a trainer adjusts, shaped like an item's.
	value: itemDefSchema.shape.value,
})

// A weapon skill names its weapons; no other category has any (17.1).
const checkWeaponTypes = (
	s: { category: string; weaponTypes?: string[] },
	ctx: z.RefinementCtx,
) => {
	if (s.category === 'weapons' && !s.weaponTypes?.length) {
		ctx.addIssue({
			code: 'custom',
			path: ['weaponTypes'],
			message: 'Pick at least one weapon type',
		})
	}
}

// The form keeps what was ticked before the category changed: not stored.
const dropWeaponTypes = <T extends { category: string; weaponTypes?: unknown }>(
	s: T,
) => (s.category === 'weapons' ? s : { ...s, weaponTypes: undefined })

export const skillSchema = skillShape
	.superRefine(checkWeaponTypes)
	.transform(dropWeaponTypes) satisfies z.ZodType<Skill>

// The skill form: the price's inputs may be blank, as on the item forms.
export const skillFormSchema = skillShape
	.extend({ value: valueFormSchema })
	.superRefine(checkWeaponTypes)
	.superRefine(addValueIssues)
	.transform((s) => ({ ...dropWeaponTypes(s), value: saveValue(s.value) }))

export type SkillFormData = z.infer<typeof skillFormSchema>
