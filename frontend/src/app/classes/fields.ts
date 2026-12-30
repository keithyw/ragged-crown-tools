import { tagField } from '@/components'
import {
	ATTRIBUTES,
	CLASS_TIER_LABELS,
	CLASS_TIERS,
	SKILL_POINT_LABELS,
	SKILL_POINT_POOLS,
} from '@/lib/constants'
import type { FormField } from '@/lib/types'
import type { CharacterClassFormData } from '@/schemas'

export const fields: FormField<CharacterClassFormData>[] = [
	{
		name: 'id',
		label: 'ID',
		placeholder: 'Such as FIGHTER',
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
		textAreaAttrs: { rows: 5, placeholder: 'What the class is about' },
	},
	{
		name: 'tier',
		label: 'Tier',
		type: 'select',
		required: true,
		options: CLASS_TIERS.map((t) => ({
			value: t,
			label: CLASS_TIER_LABELS[t],
		})),
	},
	{
		name: 'pointCost',
		label: 'Cost in class points',
		type: 'number',
		required: true,
		inputWidth: 'xs',
		inputAttrs: { min: 0, step: 1 },
	},
	{
		name: 'levelsPerAttackDie',
		label: 'Levels per attack die (fighter 1, cleric 2, thief 3, mage 4)',
		type: 'number',
		required: true,
		inputWidth: 'xs',
		inputAttrs: { min: 1, step: 1 },
	},
	{
		name: 'xpPercent',
		label: 'XP percentage (thief 80, cleric 90, fighter 100, mage 130)',
		type: 'number',
		required: true,
		inputWidth: 'xs',
		inputAttrs: { min: 1, step: 1 },
	},
	{
		name: 'hpPerLevel',
		label: 'HP per level (thief 6, cleric 8, fighter 10, mage 4)',
		type: 'number',
		required: true,
		inputWidth: 'xs',
		inputAttrs: { min: 1, step: 1 },
	},
	...SKILL_POINT_POOLS.map((p): FormField<CharacterClassFormData> => ({
		name: `skillPoints.${p}`,
		label: `${SKILL_POINT_LABELS[p]} skill points per level`,
		placeholder: 'None',
		type: 'number',
		inputWidth: 'xs',
		inputAttrs: { min: 0, step: 1 },
	})),
	{
		name: 'connectedIds',
		label: 'Connected classes (having one makes this one cheaper)',
		type: 'records',
		recordCollection: 'classes',
	},
	{
		name: 'skillIds',
		label: 'Skills',
		type: 'records',
		recordCollection: 'skills',
	},
	{
		name: 'traitIds',
		label: 'Traits',
		type: 'records',
		recordCollection: 'traits',
	},
	{
		name: 'ethosIds',
		label: 'Ethos',
		type: 'records',
		recordCollection: 'ethos',
	},
	{
		name: 'prohibitedTags',
		label: 'Prohibits (things with these tags)',
		type: 'tags',
	},
	tagField<CharacterClassFormData>(),
	...ATTRIBUTES.map((a): FormField<CharacterClassFormData> => ({
		name: `minimums.${a.value}`,
		label: `Minimum ${a.label.toLowerCase()}`,
		placeholder: 'None',
		type: 'number',
		inputWidth: 'xs',
		inputAttrs: { min: 1, step: 1 },
	})),
]
