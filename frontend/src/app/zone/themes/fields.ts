import type { FormField } from '@/lib/types'
import type { ThemeFormData } from '@/schemas'

export const fields: FormField<ThemeFormData>[] = [
	{
		name: 'name',
		label: 'Name',
		placeholder: 'Enter Name',
		required: true,
	},
	{
		name: 'id',
		label: 'ID',
		placeholder: 'Enter ID',
		required: true,
	},
	{
		name: 'description',
		label: 'Description',
		required: true,
		type: 'textarea',
		textAreaAttrs: {
			rows: 8,
			placeholder: 'What the theme is about, for the theme skill to work from',
		},
	},
]

// A new theme starts with no lists; they are shown once it exists.
export const editFields: FormField<ThemeFormData>[] = [
	...fields,
	{
		name: 'terrainIds',
		label: 'Terrain',
		type: 'defList',
		defCollection: 'tile_defs',
		defKinds: ['terrain'],
	},
	{
		name: 'objectIds',
		label: 'Objects',
		type: 'defList',
		defCollection: 'entities',
		defKinds: ['object'],
	},
	{
		name: 'portalIds',
		label: 'Portals',
		type: 'defList',
		defCollection: 'entities',
		defKinds: ['portal'],
	},
	{
		name: 'itemIds',
		label: 'Items, weapons and armor',
		type: 'defList',
		defCollection: 'items',
		defKinds: ['item', 'weapon', 'armor'],
	},
	{
		name: 'monsterIds',
		label: 'Monsters',
		type: 'defList',
		defCollection: 'monsters',
		defKinds: ['monster'],
	},
]
