import type { FormField } from '@/lib/types'
import type { LootTableFormData } from '@/schemas'

// The draws aren't here: they are drawn by LootDrawList.
export const fields: FormField<LootTableFormData>[] = [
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
	{
		name: 'currency',
		label: 'Coins (dice per currency, blank chance = always)',
		type: 'lootCoins',
	},
]
