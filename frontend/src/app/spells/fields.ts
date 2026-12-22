import { tagField } from '@/components'
import {
	SPELL_EFFECT_TARGET_LABELS,
	SPELL_EFFECT_TARGETS,
} from '@/lib/constants'
import type { FormField } from '@/lib/types'
import type { SpellFormData } from '@/schemas'

export const fields: FormField<SpellFormData>[] = [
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
		textAreaAttrs: { rows: 5, placeholder: 'What the spell does' },
	},
	{
		name: 'isPrayer',
		label: 'Prayer (power comes from a deity)',
		type: 'checkbox',
	},
	{
		name: 'spCost',
		label: 'Mana cost',
		type: 'number',
		required: true,
		inputWidth: 'sm',
		inputAttrs: { min: 0, step: 1 },
	},
	{
		name: 'target',
		label: 'Target (replaces its effects)',
		type: 'select',
		placeholder: 'None',
		clearable: true,
		options: SPELL_EFFECT_TARGETS.map((t) => ({
			value: t,
			label: SPELL_EFFECT_TARGET_LABELS[t],
		})),
	},
	{
		name: 'range',
		label: 'Range (blank = none)',
		type: 'number',
		inputWidth: 'sm',
		inputAttrs: { min: 0, step: 1 },
	},
	{ name: 'duration', label: 'Duration', type: 'spellDuration' },
	{ name: 'effects', label: 'Effects', type: 'spellEffectUses' },
	tagField<SpellFormData>(),
]

export const spellDefaults: Partial<SpellFormData> = {
	id: '',
	name: '',
	description: '',
	spCost: 1,
	effects: [],
}
