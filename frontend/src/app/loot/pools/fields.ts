import type { FormField } from '@/lib/types'
import type { ItemPoolFormData } from '@/schemas'

// The entries aren't here: they are drawn by PoolEntryList.
export const fields: FormField<ItemPoolFormData>[] = [
	{
		name: 'name',
		label: 'Name',
		placeholder: 'Enter Name',
		required: true,
	},
	{
		name: 'id',
		label: 'ID',
		placeholder: 'Enter ID',
		required: true,
	},
]
