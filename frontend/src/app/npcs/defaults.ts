import { ATTRIBUTES } from '@/lib/constants'
import type { Attribute } from '@/lib/types'
import type { NpcFormData } from '@/schemas'

// What the create and edit forms start from: the standard 10 in every
// attribute, no class picked yet.
export const npcDefaults: Partial<NpcFormData> = {
	id: '',
	name: '',
	description: '',
	gender: 'female',
	raceId: '',
	classes: [],
	age: 20,
	hp: 10,
	sp: 0,
	attributes: Object.fromEntries(
		ATTRIBUTES.map((a) => [a.value, 10]),
	) as Record<Attribute, number>,
	skills: [],
	spellIds: [],
	inventory: [],
}
