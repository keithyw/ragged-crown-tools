import type { LootTableFormData } from '@/schemas'

export const defaultValues: LootTableFormData = {
	id: '',
	name: '',
	kind: 'loot',
	currency: {},
	draws: [],
}
