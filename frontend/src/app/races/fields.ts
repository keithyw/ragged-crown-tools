import { tagField } from '@/components'
import type { FormField } from '@/lib/types'
import type { RaceFormData } from '@/schemas'

export const fields: FormField<RaceFormData>[] = [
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
		textAreaAttrs: { rows: 5, placeholder: 'What the race is like' },
	},
	tagField<RaceFormData>(),
	{
		name: 'startingAge.min',
		label: 'Starting age: youngest',
		type: 'number',
		required: true,
		inputWidth: 'xs',
		inputAttrs: { min: 1, step: 1 },
	},
	{
		name: 'startingAge.max',
		label: 'Starting age: oldest',
		type: 'number',
		required: true,
		inputWidth: 'xs',
		inputAttrs: { min: 1, step: 1 },
	},
	{
		name: 'traitIds',
		label: 'Traits',
		type: 'records',
		recordCollection: 'traits',
	},
	{
		name: 'skillIds',
		label: 'Starting skills (kept even if an ethos prohibits them)',
		type: 'records',
		recordCollection: 'skills',
	},
	{ name: 'attributes', label: 'Attributes', type: 'attributeLimits' },
]
