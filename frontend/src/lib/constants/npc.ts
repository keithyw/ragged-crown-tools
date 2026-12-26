// What the NPC form offers (DATA-MODEL.md 22).
//
// The relative import is for the MCP, which runs schema files through tsx and
// doesn't resolve '@/' (ARCHITECTURE.md 6.1).
import type { EquipmentSlot, Gender } from '../types/npc'

// `Record` makes tsc fail if a gender is missing here.
export const GENDER_LABELS: Record<Gender, string> = {
	male: 'Male',
	female: 'Female',
	'non-binary': 'Non-binary',
}

export const GENDERS = Object.keys(GENDER_LABELS) as Gender[]

const range = (prefix: 'ring' | 'earring', n: number) =>
	Array.from({ length: n }, (_, i) => `${prefix}${i + 1}` as EquipmentSlot)

const HANDS: EquipmentSlot[] = ['hand1', 'hand2']

// The slots a def can be equipped in (DATA-MODEL.md 7): a weapon or a carried
// light in a hand, armor in the slot of its type, ammo in the ammo slot. Anything else can't be
// equipped. Rules between slots (a shield and a two-handed weapon, a brooch
// needing a cloak) are the game's.
export function slotsFor(def: {
	kind?: unknown
	type?: unknown
	light?: unknown
	ammoType?: unknown
}): EquipmentSlot[] {
	if (def.kind === 'weapon') return HANDS
	if (def.kind === 'armor') {
		if (def.type === 'ring') return range('ring', 10)
		if (def.type === 'earring') return range('earring', 2)
		return [def.type as EquipmentSlot]
	}
	if (def.kind === 'item' && def.light) return HANDS
	if (def.kind === 'item' && def.ammoType) return ['ammo']
	return []
}

export const slotLabel = (slot: EquipmentSlot) =>
	slot
		.replace(/^hand(\d)$/, 'hand $1')
		.replace(/^(ring|earring)(\d+)$/, '$1 $2')
		.replace(/^./, (c) => c.toUpperCase())

// The class that casts prayers (DATA-MODEL.md 22). An NPC with it may list
// spells, and the picker offers prayers. Classes that draw on it (a druid)
// will count through `connectedIds` once they need to.
export const PRAYER_CLASS_ID = 'CLERIC'
