import { tagField } from '@/components'
import { ATTRIBUTES, CURRENCIES, GENDER_LABELS, GENDERS } from '@/lib/constants'
import type { FormField } from '@/lib/types'
import type { NpcFormData } from '@/schemas'

const wholeNumber = (
	name: FormField<NpcFormData>['name'],
	label: string,
	min: number,
): FormField<NpcFormData> => ({
	name,
	label,
	type: 'number',
	required: true,
	inputWidth: 'xs',
	inputAttrs: { min, step: 1 },
})

export const fields: FormField<NpcFormData>[] = [
	{
		name: 'id',
		label: 'ID',
		placeholder: 'Such as ELARA_HALF_ELF',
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
		textAreaAttrs: { rows: 5, placeholder: 'Who they are' },
	},
	{
		name: 'gender',
		label: 'Gender',
		type: 'select',
		required: true,
		options: GENDERS.map((g) => ({ value: g, label: GENDER_LABELS[g] })),
	},
	{
		name: 'raceId',
		label: 'Race',
		type: 'record',
		required: true,
		recordCollection: 'races',
	},
	{
		name: 'classes',
		label: 'Classes, each with its own level and XP',
		type: 'classLevels',
		required: true,
	},
	wholeNumber('age', 'Age (years)', 1),
	wholeNumber('hp', 'HP (max)', 1),
	wholeNumber('sp', 'SP (max)', 0),
	// No creation limits, unlike a player's character.
	...ATTRIBUTES.map((a): FormField<NpcFormData> =>
		wholeNumber(`attributes.${a.value}`, a.label, 1),
	),
	{
		name: 'skills',
		label: 'Skills and their points',
		type: 'skillPoints',
	},
	{
		name: 'deityId',
		label: 'Deity',
		type: 'record',
		recordCollection: 'deities',
	},
	// Shown only with a class that casts (useNpcFields).
	{ name: 'spellIds', label: 'Prayers', type: 'prayers' },
	{
		name: 'inventory',
		label: 'Gear',
		type: 'gear',
	},
	// Coins they join with; blank = none.
	...CURRENCIES.map((c): FormField<NpcFormData> => ({
		name: `currency.${c}`,
		label: `Coins: ${c}`,
		type: 'number',
		inputWidth: 'xs',
		inputAttrs: { min: 1, step: 1 },
	})),
	tagField<NpcFormData>(),
]
