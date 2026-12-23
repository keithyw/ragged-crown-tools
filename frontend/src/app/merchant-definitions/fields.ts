import { glyphFields, tagField } from '@/components'
import { MERCHANT_TYPES, MERCHANT_TYPE_LABELS } from '@/lib/constants'
import type { FormField } from '@/lib/types'
import type { MerchantDefinitionFormData } from '@/schemas'

export const fields: FormField<MerchantDefinitionFormData>[] = [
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
		name: 'merchantType',
		label: 'Type: decides what a placement of it can carry',
		type: 'select',
		required: true,
		placeholder: 'Choose a type',
		options: MERCHANT_TYPES.map((t) => ({
			value: t,
			label: MERCHANT_TYPE_LABELS[t],
		})),
	},
	{
		name: 'spriteId',
		label: 'Sprite (replaces the glyph below when set)',
		type: 'sprite',
		spriteCategory: 'object',
	},
	...glyphFields<MerchantDefinitionFormData>(),
	{
		name: 'description',
		label: 'Description',
		placeholder: 'Enter Description',
		type: 'textarea',
	},
	tagField<MerchantDefinitionFormData>(),
]
