import { glyphFields } from '@/components'
import type { FormField } from '@/lib/types'
import type { ObjectDefinitionFormData } from '@/schemas'

export const fields: FormField<ObjectDefinitionFormData>[] = [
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
		spriteCategory: 'object',
	},
	...glyphFields<ObjectDefinitionFormData>(),
	{
		name: 'isSolid',
		label: 'Is Solid (a space, such as a carpet, is not)',
		type: 'checkbox',
	},
	{
		name: 'isInvisible',
		label: 'Invisible (the game shows what is below it)',
		type: 'checkbox',
	},
	{
		name: 'isMoveable',
		label: 'Moveable (the party can push it)',
		type: 'checkbox',
	},
	{
		name: 'isStackable',
		label: 'Stackable (things can be pushed on top of it)',
		type: 'checkbox',
	},
	{
		name: 'weight',
		label: 'Weight (required when moveable; up to 2 decimals)',
		type: 'number',
		inputWidth: 'xs',
		inputAttrs: { min: 0, step: 0.01 },
	},
	{
		name: 'isRestable',
		label: 'Restable (a bed the party can rest in; a space)',
		type: 'checkbox',
	},
	{
		name: 'blocksView',
		label: 'Blocks view (tall and solid: nothing behind it is seen)',
		type: 'checkbox',
	},
	{
		name: 'light.radius',
		label: 'Light Radius (cells lit each way; 0 = no light)',
		type: 'number',
		inputWidth: 'xs',
		inputAttrs: { min: 0, step: 1 },
	},
	{
		name: 'moveCost',
		label: 'Move Cost (spaces only)',
		type: 'number',
		inputWidth: 'xs',
		inputAttrs: { min: 0, step: 1 },
	},
	{
		name: 'numberOfUses',
		label: 'Number of Uses (blank = unlimited)',
		type: 'number',
		inputWidth: 'xs',
		inputAttrs: { min: 1, step: 1 },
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
]
