import { tagField } from '@/components'
import type { FormField } from '@/lib/types'
import type { DeityFormData } from '@/schemas'

export const fields: FormField<DeityFormData>[] = [
	{
		name: 'id',
		label: 'ID',
		placeholder: 'Enter ID',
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
		textAreaAttrs: { rows: 5, placeholder: 'Who the deity is' },
	},
	{
		name: 'ethosIds',
		label: 'Ethos (at least one)',
		type: 'records',
		recordCollection: 'ethos',
	},
	{
		name: 'traitIds',
		label: 'Boons (traits)',
		type: 'records',
		recordCollection: 'traits',
	},
	tagField<DeityFormData>(),
]
