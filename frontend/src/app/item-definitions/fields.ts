import { glyphFields, tagField, valueFields } from '@/components'
import { AMMO_TYPES } from '@/lib/constants'
import type { FormField } from '@/lib/types'
import type { ItemDefinitionFormData } from '@/schemas'

// Bare minimum for now. Category and item stats are deferred until the
// inventory design settles (DATA-MODEL.md, open questions).
export const fields: FormField<ItemDefinitionFormData>[] = [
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
		name: 'spriteId',
		label: 'Sprite (replaces the glyph below when set)',
		type: 'sprite',
		spriteCategory: 'item',
	},
	...glyphFields<ItemDefinitionFormData>(),
	{
		name: 'weight',
		label: 'Weight (of one; up to 2 decimals, 0.3 is fine)',
		type: 'number',
		required: true,
		inputWidth: 'xs',
		inputAttrs: { min: 0, step: 0.01 },
	},
	{
		name: 'maxQuantity',
		label: 'Max Quantity (blank = only one; "4 spears", 99 gold)',
		type: 'number',
		inputWidth: 'xs',
		inputAttrs: { min: 2, step: 1 },
	},
	{
		name: 'ammoType',
		label: 'Ammo (a quiver or pouch; needs a Max Quantity)',
		type: 'select',
		placeholder: 'Not ammo',
		clearable: true,
		options: AMMO_TYPES.map((a) => ({
			value: a,
			label: a.charAt(0).toUpperCase() + a.slice(1),
		})),
	},
	{
		name: 'numberOfUses',
		label: 'Number of Uses (blank = unlimited)',
		type: 'number',
		inputWidth: 'xs',
		inputAttrs: { min: 1, step: 1 },
	},
	...valueFields<ItemDefinitionFormData>(),
	{
		name: 'isQuestItem',
		label: 'Quest item (the game protects it from accidental deletion)',
		type: 'checkbox',
	},
	{
		name: 'isCurrency',
		label: 'Currency (the ID names the coin: GOLD, SILVER, ...)',
		type: 'checkbox',
	},
	{
		name: 'isFood',
		label: 'Food (resting away from a bed uses one up)',
		type: 'checkbox',
	},
	{
		name: 'light.radius',
		label:
			'Light Radius (a carried light; cells lit each way, 0 = not a light)',
		type: 'number',
		inputWidth: 'xs',
		inputAttrs: { min: 0, step: 1 },
	},
	{
		name: 'light.minutes',
		label: 'Light Minutes (how long it burns)',
		type: 'number',
		inputWidth: 'xs',
		inputAttrs: { min: 0, step: 1 },
	},
	{
		name: 'light.isRefillable',
		label:
			'Refillable light (a lantern: left empty when burnt out, not removed)',
		type: 'checkbox',
	},
	{
		name: 'litSpriteId',
		label: 'Lit sprite (drawn while it is lit)',
		type: 'sprite',
		spriteCategory: 'item',
	},
	{
		name: 'container.capacity',
		label: 'Container Capacity (0 = not a container)',
		type: 'number',
		inputWidth: 'xs',
		inputAttrs: { min: 0, step: 1 },
	},
	{
		name: 'container.maxDepth',
		label: 'Container Depth (0 or 1 = no nested containers)',
		type: 'number',
		inputWidth: 'xs',
		inputAttrs: { min: 0, step: 1 },
	},
	{
		name: 'description',
		label: 'Description',
		placeholder: 'Enter Description',
		type: 'textarea',
	},
	tagField<ItemDefinitionFormData>(),
]
