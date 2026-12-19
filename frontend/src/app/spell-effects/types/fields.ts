import { tagField } from '@/components'
import type { FormField } from '@/lib/types'
import type { SpellEffectTypeFormData } from '@/schemas'

export const fields: FormField<SpellEffectTypeFormData>[] = [
	{
		name: 'id',
		label: 'ID',
		placeholder: 'Such as FIRE_DAMAGE',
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
		textAreaAttrs: { rows: 5, placeholder: 'What this kind of effect does' },
	},
	tagField<SpellEffectTypeFormData>(),
]
