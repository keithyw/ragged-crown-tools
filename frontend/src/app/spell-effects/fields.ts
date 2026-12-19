import { tagField } from '@/components'
import {
	SPELL_EFFECT_TARGET_LABELS,
	SPELL_EFFECT_TARGETS,
} from '@/lib/constants'
import type { FormField } from '@/lib/types'
import type { SpellEffectFormData } from '@/schemas'

export const fields: FormField<SpellEffectFormData>[] = [
	{
		name: 'id',
		label: 'ID',
		placeholder: 'Such as FIREBALL',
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
		textAreaAttrs: { rows: 5, placeholder: 'What the effect does' },
	},
	{ name: 'typeIds', label: 'Types', type: 'spellEffectTypes' },
	{
		name: 'target',
		label: 'Applied to',
		type: 'select',
		placeholder: 'None',
		clearable: true,
		options: SPELL_EFFECT_TARGETS.map((t) => ({
			value: t,
			label: SPELL_EFFECT_TARGET_LABELS[t],
		})),
	},
	tagField<SpellEffectFormData>(),
]
