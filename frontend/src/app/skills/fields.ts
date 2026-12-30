import { tagField, valueFields } from '@/components'
import {
	SKILL_CATEGORIES,
	SKILL_CATEGORY_LABELS,
	WEAPON_TYPES,
} from '@/lib/constants'
import type { FormField } from '@/lib/types'
import type { SkillFormData } from '@/schemas'

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

export const fields: FormField<SkillFormData>[] = [
	{
		name: 'id',
		label: 'ID',
		placeholder: 'Such as SWORDS',
		required: true,
	},
	{
		name: 'name',
		label: 'Name',
		placeholder: 'Enter Name',
		required: true,
	},
	{
		name: 'description',
		label: 'Description',
		required: true,
		type: 'textarea',
		textAreaAttrs: { rows: 5, placeholder: 'What the skill is' },
	},
	{
		name: 'category',
		label: 'Category',
		type: 'select',
		required: true,
		options: SKILL_CATEGORIES.map((c) => ({
			value: c,
			label: SKILL_CATEGORY_LABELS[c],
		})),
	},
	{
		name: 'weaponTypes',
		label: 'Weapons it covers',
		type: 'multiSelect',
		options: WEAPON_TYPES.map((t) => ({ value: t, label: capitalize(t) })),
	},
	...valueFields<SkillFormData>(
		'Base price (0 or blank = none; a trainer adjusts it)',
	),
	tagField<SkillFormData>(),
]
