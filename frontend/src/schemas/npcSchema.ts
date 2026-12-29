import { z } from 'zod'
// Relative, and not the barrels, on purpose: the MCP runs schema files through
// tsx, which can't resolve a runtime `@/` import (ARCHITECTURE.md 6.1).
import { CURRENCIES } from '../lib/constants/currency'
import { GENDERS } from '../lib/constants/npc'
import type { EquipmentSlot, Npc } from '../lib/types/npc'
import { qualifiersSchema } from './contentSchemas'
import { tagListSchema } from './tagSchema'

const whole = (label: string, min: number) =>
	z
		.number({ error: `${label} is required` })
		.int('Whole numbers only')
		.min(min, `At least ${min}`)

// No creation limits: any whole number of 1 or more (below 1 kills).
const attribute = whole('Attribute', 1)

// One entry per `key` (a repeat keeps the last), and none is stored as absent.
const byKey = <T, K extends keyof T>(v: T[], key: K) => {
	const map = new Map(v.map((e) => [e[key], e]))
	return map.size > 0 ? [...map.values()] : undefined
}

const SLOT =
	/^(head|chest|legs|hands|wrists|feet|shoulders|belt|cloak|shield|neck|brooch|hand[12]|ammo|ring([1-9]|10)|earring[12])$/

// Whether a slot suits the item is checked by the MCP and the picker, which
// know the def (`slotsFor`).
const gearSchema = z.object({
	uid: z.string().min(1),
	itemId: z.string().min(1, 'Pick an item'),
	quantity: whole('Quantity', 1).optional(),
	qualifiers: qualifiersSchema.optional(),
	slot: z
		.string()
		.regex(SLOT, 'Not an equipment slot')
		.transform((s) => s as EquipmentSlot)
		.optional(),
})

export const npcSchema = z.object({
	id: z
		.string()
		.trim()
		.min(1, 'ID is required')
		.regex(/^[A-Za-z0-9_-]+$/, 'Letters, numbers, - and _ only'),
	name: z.string().trim().min(1, 'Name is required'),
	description: z.string().trim().min(1, 'Description is required'),
	tags: tagListSchema.optional(),
	gender: z.enum(GENDERS, { error: 'Pick a gender' }),
	// The MCP checks that each _id exists.
	raceId: z.string({ error: 'Pick a race' }).min(1, 'Pick a race'),
	// Each class has its own level and XP (owner, 2026-12-21). At least one:
	// only the starting characters are level 0 ([NPCs 10]).
	classes: z
		.array(
			z.object({
				classId: z.string().min(1),
				level: whole('Level', 1),
				xp: whole('XP', 0),
			}),
			{ error: 'At least one class is required' },
		)
		.min(1, 'At least one class is required')
		.transform((v) => byKey(v, 'classId')),
	age: whole('Age', 1),
	hp: whole('HP', 1),
	sp: whole('SP', 0),
	attributes: z.object({
		strength: attribute,
		dexterity: attribute,
		intelligence: attribute,
		wisdom: attribute,
		personality: attribute,
		speed: attribute,
		constitution: attribute,
	}),
	skills: z
		.array(z.object({ skillId: z.string().min(1), points: whole('Points', 0) }))
		.transform((v) => byKey(v, 'skillId'))
		.optional(),
	// Blank (the form's empty choice) is stored as absent.
	deityId: z
		.string()
		.nullish()
		.transform((v) => v || undefined),
	// Repeats are dropped, and an empty list is stored as absent. The MCP checks
	// each _id is a prayer that exists.
	spellIds: z
		.array(z.string())
		.transform((v) => (v.length > 0 ? [...new Set(v)] : undefined))
		.optional(),
	inventory: z
		.array(gearSchema)
		.superRefine((gear, ctx) => {
			const seen = new Set<string>()
			gear.forEach((g, i) => {
				if (!g.slot) return
				if (seen.has(g.slot)) {
					ctx.addIssue({
						code: 'custom',
						path: [i, 'slot'],
						message: `Something else is already in ${g.slot}`,
					})
				}
				seen.add(g.slot)
			})
		})
		.transform((v) => (v.length > 0 ? v : undefined))
		.optional(),
	// Blank amounts are dropped, and no coins at all is stored as absent.
	currency: z
		.partialRecord(z.enum(CURRENCIES), whole('Amount', 1).optional())
		.transform((v) => {
			const coins = CURRENCIES.flatMap((c) => (v[c] ? [[c, v[c]]] : []))
			return coins.length > 0
				? (Object.fromEntries(coins) as typeof v)
				: undefined
		})
		.optional(),
}) satisfies z.ZodType<Npc>

export type NpcFormData = z.infer<typeof npcSchema>
