import { tagField } from '@/components'
import type { FormField } from '@/lib/types'
import type { TraitFormData } from '@/schemas'

export const fields: FormField<TraitFormData>[] = [
	{
		name: 'id',
		label: 'ID',
		placeholder: 'Such as INFRAVISION',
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
		textAreaAttrs: { rows: 5, placeholder: 'What the trait does' },
	},
	{
		name: 'isActive',
		label: 'Active (the player triggers it)',
		type: 'checkbox',
	},
	{ name: 'effectIds', label: 'Spell effects', type: 'spellEffects' },
	{
		name: 'prohibitedTags',
		label: 'Prohibits (things with these tags)',
		type: 'tags',
	},
	tagField<TraitFormData>(),
]
