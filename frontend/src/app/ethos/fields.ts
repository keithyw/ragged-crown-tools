import type { FormField } from '@/lib/types'
import type { EthosFormData } from '@/schemas'

export const fields: FormField<EthosFormData>[] = [
	{
		name: 'id',
		label: 'ID',
		placeholder: 'Such as PALADIN',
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
		textAreaAttrs: { rows: 5, placeholder: 'What the ethos is about' },
	},
	{ name: 'tags', label: 'Stands for (tags)', type: 'tags' },
	{
		name: 'prohibitedTags',
		label: 'Prohibits (things with these tags)',
		type: 'tags',
	},
]
