import { z } from 'zod'
// Relative, not '@/': the MCP runs this file through tsx (ARCHITECTURE.md 6.1).
import { CURRENCIES } from '../lib/constants/currency'
import {
	AMMO_TYPES,
	ARMOR_MATERIALS,
	ARMOR_TYPES,
	DICE,
	QUALITIES,
	WEAPON_MATERIALS,
	WEAPON_TYPES,
} from '../lib/constants/gear'
import {
	DRINK_TYPES,
	MEAL_TYPES,
	MERCHANT_TYPES,
	ROOM_TYPES,
} from '../lib/constants/merchants'
import { MONSTER_RARITIES } from '../lib/constants/monsters'
import { monsterAttacks } from '../lib/utils/attacks'
import { giveEntries } from '../lib/utils/gives'
import { tagListSchema } from './tagSchema'
import type {
	Action,
	ArmorDef,
	CharacterStat,
	Condition,
	ConditionLeaf,
	ContainerSpec,
	CustomValue,
	Destination,
	FlagType,
	FlagValue,
	GiveEntry,
	GiveFields,
	Glyph,
	Interaction,
	InteractionType,
	ItemDef,
	ItemLightSpec,
	Kind,
	LightSpec,
	Material,
	MerchantDef,
	MonsterAttack,
	MonsterDef,
	ObjectDef,
	Placement,
	PortalDef,
	Position,
	RandomRoll,
	TileDef,
	WeaponDef,
} from '@/lib/types'

// Zod mirrors of the content model in the shared types, lib/types/shared.ts (DATA-MODEL.md).
// Each `satisfies` makes tsc fail if a schema drifts from its type.
// Container depth needs the defs, so it is checked in lib/utils/containers.ts.

const optionalText = z
	.string()
	.trim()
	.transform((v) => v || undefined)
	.optional()

export const kindSchema = z.enum([
	'terrain',
	'object',
	'item',
	'weapon',
	'armor',
	'monster',
	'portal',
	'merchant',
]) satisfies z.ZodType<Kind>

export const positionSchema = z.object({
	x: z.number().int().min(0),
	y: z.number().int().min(0),
}) satisfies z.ZodType<Position>

export const destinationSchema = z.union([
	z.object({
		zoneId: z.string().min(1, 'Pick a zone'),
		pos: positionSchema.optional(),
	}),
	z.object({ back: z.literal(true) }),
]) satisfies z.ZodType<Destination>

export const glyphSchema = z.object({
	symbol: z.string().min(1, 'Symbol is required').max(2, 'Max 2 characters'),
	color: z
		.string()
		.trim()
		.regex(/^text-\S+$/, 'Must be a Tailwind text-* class'),
	bg: z
		.string()
		.trim()
		.regex(/^bg-\S+$/, 'Must be a Tailwind bg-* class'),
}) satisfies z.ZodType<Glyph>

// ---- Interactions ----

export const interactionTypeSchema = z.enum([
	'WALK',
	'ENTER',
	'TALK',
	'PICKUP',
	'DROP',
	'USE',
	'OPEN',
	'SEARCH',
	'CLOSE',
	'BUMP_INTERACT',
]) satisfies z.ZodType<InteractionType>

const amount = z.number().int().min(1)
// A whole-number percentage (GIVE_ITEM's chance, [Interactions 16]).
const chance = z.number().int().min(0).max(100)

const flagFields = {
	flag: z.string().min(1, 'Enter a flag name.'),
	flagType: (
		z.enum(['GLOBAL', 'ZONE']) satisfies z.ZodType<FlagType>
	).optional(),
}

// A global flag's name is shared by the whole game, so it is held to camelCase
// ([Interactions 30]). Zone flag names are left as they are.
const checkFlagName = (
	f: { flag: string; flagType?: FlagType },
	ctx: z.RefinementCtx,
) => {
	if (f.flagType === 'GLOBAL' && !/^[a-z][a-zA-Z0-9]*$/.test(f.flag)) {
		ctx.addIssue({
			code: 'custom',
			path: ['flag'],
			message: 'A global flag name is camelCase (recruitsTrusted).',
		})
	}
}

const flagConditionSchema = z
	.object({ type: z.literal('FLAG_SET'), ...flagFields })
	.superRefine(checkFlagName)

const setFlagSchema = z
	.object({
		type: z.literal('SET_FLAG'),
		...flagFields,
		value: (
			z.union([z.boolean(), z.string().min(1), z.number()], {
				error: 'Enter a value for the flag.',
			}) satisfies z.ZodType<FlagValue>
		).optional(),
	})
	.superRefine(checkFlagName)

// Like the custom actions below: a custom item check leaves the item and amount
// to each placement, so nothing but the flag is kept (DATA-MODEL.md 4.6).
//
// Every custom action or condition keeps its `slot` id, the key a placement's
// value is stored under. One saved before slots existed gets a new id here,
// so it is added the next time the def is saved.
const hasItemSchema = z
	.object({
		type: z.literal('HAS_ITEM'),
		custom: z.boolean().optional(),
		slot: z.string().min(1).optional(),
		itemId: z.string().optional(),
		amount: amount.optional(),
	})
	.superRefine((c, ctx) => {
		if (c.custom) return
		if (!c.itemId) {
			ctx.addIssue({
				code: 'custom',
				path: ['itemId'],
				message: 'Choose an item.',
			})
		}
		if (c.amount === undefined) {
			ctx.addIssue({
				code: 'custom',
				path: ['amount'],
				message: 'Enter an amount.',
			})
		}
	})
	.transform((c) =>
		c.custom
			? {
					type: c.type,
					custom: true as const,
					slot: c.slot ?? crypto.randomUUID(),
				}
			: { type: c.type, itemId: c.itemId ?? '', amount: c.amount ?? 1 },
	)

// The skill is always the def's; a custom check leaves only the target number
// to each placement.
const skillCheckSchema = z
	.object({
		type: z.literal('SKILL_CHECK'),
		skillId: z.string().min(1, { error: 'Choose a skill.' }),
		targetNumber: amount.optional(),
		custom: z.boolean().optional(),
		slot: z.string().min(1).optional(),
	})
	.transform((c) =>
		c.custom
			? {
					type: c.type,
					skillId: c.skillId,
					custom: true as const,
					slot: c.slot ?? crypto.randomUUID(),
				}
			: {
					type: c.type,
					skillId: c.skillId,
					targetNumber: c.targetNumber,
				},
	)

const conditionLeafSchema = z.discriminatedUnion('type', [
	hasItemSchema,
	skillCheckSchema,
	flagConditionSchema,
	z.object({ type: z.literal('ENCOUNTER_BEATEN') }),
	z.object({
		type: z.literal('NPC_IN_PARTY'),
		npcId: z.string().min(1, { error: 'Choose an NPC.' }),
	}),
]) satisfies z.ZodType<ConditionLeaf>

const notSchema = z.object({
	type: z.literal('NOT'),
	condition: conditionLeafSchema,
})

const groupSchema = <T extends z.ZodType>(member: T) =>
	z.object({
		type: z.enum(['ALL', 'ANY']),
		conditions: z
			.array(member)
			.min(1, { error: 'Add at least one condition to the group.' }),
	})

// Two levels of groups: the inner one holds no further group.
const innerGroupSchema = groupSchema(
	z.discriminatedUnion('type', [conditionLeafSchema, notSchema]),
)

export const conditionSchema = z.discriminatedUnion('type', [
	conditionLeafSchema,
	notSchema,
	groupSchema(
		z.discriminatedUnion('type', [
			conditionLeafSchema,
			notSchema,
			innerGroupSchema,
		]),
	),
]) satisfies z.ZodType<Condition>

// A custom action leaves its value to each placement, so it is not validated
// and nothing but the flag is kept (DATA-MODEL.md 4.6). Otherwise the value is
// required and `custom` is dropped.
const showDialogSchema = z
	.object({
		type: z.literal('SHOW_DIALOG'),
		custom: z.boolean().optional(),
		slot: z.string().min(1).optional(),
		text: z.string().optional(),
	})
	.superRefine((a, ctx) => {
		if (!a.custom && !a.text) {
			ctx.addIssue({
				code: 'custom',
				path: ['text'],
				message: 'Dialog text is required.',
			})
		}
	})
	.transform((a) =>
		a.custom
			? {
					type: a.type,
					custom: true as const,
					slot: a.slot ?? crypto.randomUUID(),
				}
			: { type: a.type, text: a.text ?? '' },
	)

// Every material that exists, in either list.
const MATERIALS = [
	...new Set([
		...Object.values(WEAPON_MATERIALS).flat(),
		...Object.values(ARMOR_MATERIALS).flat(),
	]),
] as [Material, ...Material[]]

// The quality and material of one instance ([Inventory 28]). Only a value that
// is set is checked, and it has to be a real one; a field left out means "roll
// when picked up" and is not stored, nor is an empty `qualifiers`. Whether the
// material suits the item's type needs the def, so the editors and the MCP
// check that, not this schema.
export const qualifiersSchema = z
	.object({
		quality: z.enum(QUALITIES).optional(),
		material: z.enum(MATERIALS).optional(),
	})
	.transform((q) => (q.quality || q.material ? q : undefined))

const spawnSchema = z
	.object({
		type: z.literal('SPAWN'),
		custom: z.boolean().optional(),
		slot: z.string().min(1).optional(),
		defKind: kindSchema.optional(),
		defId: z.string().optional(),
		quantity: amount.optional(),
		qualifiers: qualifiersSchema.optional(),
	})
	.superRefine((a, ctx) => {
		if (!a.custom && (!a.defKind || !a.defId)) {
			ctx.addIssue({
				code: 'custom',
				path: ['defId'],
				message: 'Choose what to spawn.',
			})
		}
	})
	.transform((a): Extract<Action, { type: 'SPAWN' }> =>
		a.custom
			? {
					type: a.type,
					custom: true as const,
					slot: a.slot ?? crypto.randomUUID(),
				}
			: {
					type: a.type,
					defKind: a.defKind ?? ('item' as const),
					defId: a.defId ?? '',
					quantity: a.quantity,
					qualifiers: a.qualifiers,
				},
	)

// A barrier's set encounter: always custom, no value on the def ([Combat 7]).
const spawnMonsterSchema = z
	.object({
		type: z.literal('SPAWN_MONSTER'),
		custom: z.literal(true).optional(),
		slot: z.string().min(1).optional(),
	})
	.transform((a): Extract<Action, { type: 'SPAWN_MONSTER' }> => ({
		type: a.type,
		custom: true as const,
		slot: a.slot ?? crypto.randomUUID(),
	}))

// A random encounter space ([Combat 12]): always custom, no value on the def.
const randomEncounterSchema = z
	.object({
		type: z.literal('RANDOM_ENCOUNTER'),
		custom: z.literal(true).optional(),
		slot: z.string().min(1).optional(),
	})
	.transform((a): Extract<Action, { type: 'RANDOM_ENCOUNTER' }> => ({
		type: a.type,
		custom: true as const,
		slot: a.slot ?? crypto.randomUUID(),
	}))

// Removes another object in the zone: always custom, the target is picked on
// the placement.
const removeObjectSchema = z
	.object({
		type: z.literal('REMOVE_OBJECT'),
		custom: z.literal(true).optional(),
		slot: z.string().min(1).optional(),
	})
	.transform((a): Extract<Action, { type: 'REMOVE_OBJECT' }> => ({
		type: a.type,
		custom: true as const,
		slot: a.slot ?? crypto.randomUUID(),
	}))

// Pays the player ([Currency 6]): always custom, the amounts are filled in on
// the placement.
const giveCurrencySchema = z
	.object({
		type: z.literal('GIVE_CURRENCY'),
		custom: z.literal(true).optional(),
		slot: z.string().min(1).optional(),
	})
	.transform((a): Extract<Action, { type: 'GIVE_CURRENCY' }> => ({
		type: a.type,
		custom: true as const,
		slot: a.slot ?? crypto.randomUUID(),
	}))

// Rolls a loot table (DATA-MODEL.md 10): always custom, the table is picked on
// the placement.
const giveLootSchema = z
	.object({
		type: z.literal('GIVE_LOOT'),
		custom: z.literal(true).optional(),
		slot: z.string().min(1).optional(),
	})
	.transform((a): Extract<Action, { type: 'GIVE_LOOT' }> => ({
		type: a.type,
		custom: true as const,
		slot: a.slot ?? crypto.randomUUID(),
	}))

export const characterStatSchema = z.enum([
	'strength',
	'dexterity',
	'intelligence',
	'wisdom',
	'personality',
	'speed',
	'constitution',
	'hp',
	'sp',
	'xp',
	'level',
]) satisfies z.ZodType<CharacterStat>

// `bar` only means something for hp and sp, so it is dropped for any other
// stat.
const modifyAttributeSchema = z
	.object({
		type: z.literal('MODIFY_ATTRIBUTE'),
		attribute: characterStatSchema,
		amount: z.number().int(), // can be negative
		bar: z.enum(['current', 'max']).optional(),
		target: z.enum(['character', 'party']).optional(),
	})
	.transform(({ bar, ...a }) =>
		a.attribute === 'hp' || a.attribute === 'sp' ? { ...a, bar } : a,
	)

// TAKE_ITEM; can be custom (GIVE_ITEM is giveItemSchema, below).
const itemActionSchema = <T extends 'TAKE_ITEM'>(type: T) =>
	z
		.object({
			type: z.literal(type),
			custom: z.boolean().optional(),
			slot: z.string().min(1).optional(),
			itemId: z.string().optional(),
			amount: amount.optional(),
		})
		.superRefine((a, ctx) => {
			if (!a.custom && !a.itemId) {
				ctx.addIssue({
					code: 'custom',
					path: ['itemId'],
					message: 'Choose an item.',
				})
			}
		})
		.transform((a) =>
			a.custom
				? {
						type: a.type,
						custom: true as const,
						slot: a.slot ?? crypto.randomUUID(),
					}
				: { type: a.type, itemId: a.itemId ?? '', amount: a.amount },
		)

// One item of a give ([Interactions 18]).
const giveEntrySchema = z.object({
	uid: z.string().min(1).optional(),
	itemId: z.string().min(1, 'Choose an item.'),
	amount: amount.optional(),
	qualifiers: qualifiersSchema.optional(),
	chance: chance.optional(),
	giveLimit: amount.optional(),
	target: z.enum(['character', 'party']).optional(),
})

// A give's fields. The single-item ones are how a give was stored before lists;
// they are accepted and saved as a list of one.
const giveFields = {
	items: z.array(giveEntrySchema).optional(),
	itemId: z.string().optional(),
	amount: amount.optional(),
	qualifiers: qualifiersSchema.optional(),
	chance: chance.optional(),
	giveLimit: amount.optional(),
	target: z.enum(['character', 'party']).optional(),
}

// The list to store. Every entry gets a `uid`, kept from then on, and
// 'character' is what an absent target means, so it isn't stored.
const savedGives = (give: GiveFields): GiveEntry[] =>
	giveEntries(give).map(({ uid, target, ...entry }) => ({
		uid: uid ?? crypto.randomUUID(),
		...entry,
		...(target === 'party' && { target }),
	}))

// GIVE_ITEM hands over a list of items, each an instance that can say which one
// (weapons and armor). A custom one leaves the list to each placement.
const giveItemSchema = z
	.object({
		type: z.literal('GIVE_ITEM'),
		custom: z.boolean().optional(),
		slot: z.string().min(1).optional(),
		...giveFields,
	})
	.superRefine((a, ctx) => {
		if (!a.custom && giveEntries(a).length === 0) {
			ctx.addIssue({
				code: 'custom',
				path: ['items'],
				message: 'Add an item.',
			})
		}
	})
	.transform((a): Extract<Action, { type: 'GIVE_ITEM' }> =>
		a.custom
			? {
					type: a.type,
					custom: true as const,
					slot: a.slot ?? crypto.randomUUID(),
				}
			: { type: a.type, items: savedGives(a) },
	)

export const actionSchema = z.discriminatedUnion('type', [
	showDialogSchema,
	giveItemSchema,
	itemActionSchema('TAKE_ITEM'),
	giveCurrencySchema,
	giveLootSchema,
	setFlagSchema,
	spawnSchema,
	spawnMonsterSchema,
	randomEncounterSchema,
	removeObjectSchema,
	z.object({ type: z.literal('REMOVE_SELF') }),
	z.object({ type: z.literal('SWITCH_LOOK') }),
	z.object({ type: z.literal('LIGHT') }),
	z.object({ type: z.literal('REFILL_LIGHT') }),
	z.object({ type: z.literal('TELEPORT'), destination: destinationSchema }),
	z.object({ type: z.literal('PLAY_SOUND'), sound: z.string().min(1) }),
	modifyAttributeSchema,
]) satisfies z.ZodType<Action>

// The commands that choose a character to make the check.
const CHECK_TRIGGERS: InteractionType[] = ['SEARCH', 'USE']

// One check per interaction and never inside NOT or ANY, so it is always clear
// which roll failed (DATA-MODEL.md 17.1).
const checkSkillChecks = (
	i: {
		on: InteractionType
		conditions?: Condition[]
		failActions?: Action[]
	},
	ctx: z.RefinementCtx,
) => {
	let count = 0
	const walk = (c: Condition, path: (string | number)[], wrapped: boolean) => {
		if (c.type === 'NOT') {
			walk(c.condition, [...path, 'condition'], true)
		} else if (c.type === 'ALL' || c.type === 'ANY') {
			c.conditions.forEach((m, k) =>
				walk(m, [...path, 'conditions', k], wrapped || c.type === 'ANY'),
			)
		} else if (c.type === 'SKILL_CHECK') {
			const refuse = (message: string) =>
				ctx.addIssue({ code: 'custom', path, message })
			if (++count > 1) refuse('Only one skill check per interaction.')
			if (wrapped) refuse("A skill check can't be inside Not or Any of.")
			if (!CHECK_TRIGGERS.includes(i.on)) {
				refuse('Only Search and Use can ask for a skill check.')
			}
		}
	}
	i.conditions?.forEach((c, j) => walk(c, ['conditions', j], false))
	if (count === 0 && i.failActions) {
		ctx.addIssue({
			code: 'custom',
			path: ['failActions'],
			message: 'Failure actions need a skill check.',
		})
	}
}

export const interactionSchema = z
	.object({
		id: z.string().min(1),
		on: interactionTypeSchema,
		conditions: z.array(conditionSchema).optional(),
		hint: optionalText,
		actions: z.array(actionSchema),
		// None is stored as absent.
		failActions: z
			.array(actionSchema)
			.transform((v) => (v.length > 0 ? v : undefined))
			.optional(),
		limit: z.number().int().min(1).optional(), // absent = unlimited
	})
	.superRefine(checkSkillChecks) satisfies z.ZodType<Interaction>

// ---- Definitions ----

export const containerSpecSchema = z.object({
	capacity: z.number().int().min(1),
	maxDepth: z.number().int().min(0).optional(),
}) satisfies z.ZodType<ContainerSpec>

export const lightSpecSchema = z.object({
	radius: z.number().int().min(1),
}) satisfies z.ZodType<LightSpec>

export const itemLightSchema = lightSpecSchema.extend({
	minutes: z.number().int().min(1),
	// A flag that is off is left out.
	isRefillable: z
		.boolean()
		.transform((v) => (v || undefined) as boolean | undefined)
		.optional(),
}) satisfies z.ZodType<ItemLightSpec>

const baseDefSchema = z.object({
	id: optionalText, // legacy, display only
	kind: kindSchema,
	name: z.string().trim().min(1, 'Name is required'),
	description: optionalText,
	glyph: glyphSchema,
	spriteId: optionalText, // a sprite's _id
	tags: tagListSchema.optional(),
})

// Absent = false, never stored false. Typed as a boolean so the forms keep a
// plain checkbox.
const blocksView = z
	.boolean()
	.transform((v) => (v || undefined) as boolean | undefined)
	.optional()

// A terrain's short key for writing a zone's terrain as a grid (Trello
// [Terrain 1], [Infra 23]). Two lowercase letters or digits, unique per
// tile_defs (index `code_unique`). Tools only for now: not in the shared types.
const terrainCode = z
	.string()
	.trim()
	.toLowerCase()
	.transform((v) => v || undefined)
	.pipe(
		z
			.string()
			.regex(/^[a-z0-9]{2}$/, 'Two lowercase letters or digits')
			.optional(),
	)
	.optional()

export const tileDefSchema = baseDefSchema.extend({
	kind: z.literal('terrain'),
	code: terrainCode,
	moveCost: z.number().min(0, 'Cannot be negative'),
	isWalkable: z.boolean().optional(),
	encounterRate: z.number().optional(),
	blocksView,
}) satisfies z.ZodType<TileDef>

// An object's second look (DATA-MODEL.md 14.2). A field left out keeps the
// def's own value, so false is stored; a look with nothing in it is absent.
export const altLookSchema = z
	.object({
		name: optionalText,
		description: optionalText,
		spriteId: optionalText,
		isSolid: z.boolean().optional(),
		blocksView: z.boolean().optional(),
		light: lightSpecSchema.optional(),
	})
	.transform((v) =>
		Object.values(v).some((x) => x !== undefined) ? v : undefined,
	)

export const objectDefSchema = baseDefSchema.extend({
	kind: z.literal('object'),
	isSolid: z.boolean(),
	isInvisible: z.boolean().optional(),
	// A flag that is off is left out, never stored false. Typed as a boolean so
	// the form keeps a plain checkbox.
	isMoveable: z
		.boolean()
		.optional()
		.transform((v) => (v || undefined) as boolean | undefined),
	isStackable: z
		.boolean()
		.optional()
		.transform((v) => (v || undefined) as boolean | undefined),
	isRestable: z
		.boolean()
		.optional()
		.transform((v) => (v || undefined) as boolean | undefined),
	blocksView,
	light: lightSpecSchema.optional(),
	// An item's weight rules; whether one is required depends on isMoveable,
	// which the form and the MCP check (moveWeightProblem).
	weight: z
		.number({ error: 'Weight must be a number' })
		.min(0, 'Cannot be negative')
		.transform((v) => Math.round(v * 100) / 100)
		.optional(),
	moveCost: z.number().min(0, 'Cannot be negative').optional(),
	numberOfUses: z.number().int().min(1).optional(),
	container: containerSpecSchema.optional(),
	interactions: z.array(interactionSchema).optional(),
	altLook: altLookSchema.optional(),
}) satisfies z.ZodType<ObjectDef>

// What items, weapons and armor all have (CarriedDef).
const carriedShape = {
	// Of one item. Rounded to 2 decimals here, so what is stored never has more.
	weight: z
		.number({ error: 'Weight must be a number' })
		.min(0, 'Cannot be negative')
		.transform((v) => Math.round(v * 100) / 100),
	maxQuantity: z
		.number()
		.int()
		.min(2, 'Leave blank for a single item, or enter 2 or more')
		.optional(),
	numberOfUses: z.number().int().min(1).optional(),
	isQuestItem: z.boolean().optional(),
	// An amount of one currency; absent = 0 ([Merchants 2]).
	value: z
		.object({
			amount: z.number().int().min(1, 'At least 1'),
			currency: z.enum(CURRENCIES),
		})
		.optional(),
	interactions: z.array(interactionSchema).optional(),
}

export const itemDefSchema = baseDefSchema.extend({
	kind: z.literal('item'),
	...carriedShape,
	isCurrency: z.boolean().optional(),
	// A flag that is off is left out, never stored false ([Time 11]).
	isFood: z
		.boolean()
		.transform((v) => (v || undefined) as boolean | undefined)
		.optional(),
	container: containerSpecSchema.optional(),
	light: itemLightSchema.optional(),
	litSpriteId: optionalText, // a sprite's _id
	// The form's cleared select is blank, stored as absent. That ammo has a
	// maxQuantity is checked by the form and the MCP (ammoProblem).
	ammoType: z.preprocess((v) => v || undefined, z.enum(AMMO_TYPES).optional()),
}) satisfies z.ZodType<ItemDef>

// A dice roll (RandomRoll), the same shape wherever dice are stored.
export const randomRollSchema = z.object({
	count: z
		.number({ error: 'Count must be a number' })
		.int('Count must be a whole number')
		.min(1, 'At least 1'),
	die: z.literal(DICE),
}) satisfies z.ZodType<RandomRoll>

export const weaponDefSchema = baseDefSchema.extend({
	kind: z.literal('weapon'),
	...carriedShape,
	type: z.enum(WEAPON_TYPES),
	damage: randomRollSchema,
	isTwoHanded: z.boolean().optional(),
	isMissile: z.boolean().optional(),
	isThrown: z.boolean().optional(),
	// Whether it is needed depends on the flags, which the form and the MCP
	// check (weaponRangeProblem).
	range: z
		.number({ error: 'Range must be a number' })
		.min(10, 'At least 10')
		.multipleOf(10, 'In steps of 10')
		.optional(),
}) satisfies z.ZodType<WeaponDef>

export const armorDefSchema = baseDefSchema.extend({
	kind: z.literal('armor'),
	...carriedShape,
	type: z.enum(ARMOR_TYPES),
	defenseValue: z
		.number({ error: 'Defense value must be a number' })
		.int('Defense value must be a whole number')
		// No ceiling: a character's total defense can be high (owner, 2026-11-16).
		.min(0, 'Cannot be negative'),
}) satisfies z.ZodType<ArmorDef>

export const monsterAttackSchema = z.object({
	name: z.string({ error: 'Name the attack' }).trim().min(1, 'Name the attack'),
	damage: randomRollSchema,
	// Absent = melee (DATA-MODEL.md 28).
	range: z
		.number({ error: 'Range must be a number' })
		.min(10, 'At least 10')
		.multipleOf(10, 'In steps of 10')
		.optional(),
}) satisfies z.ZodType<MonsterAttack>

const attacksSchema = z
	.array(monsterAttackSchema, { error: 'Add an attack' })
	.min(1, 'Add an attack')

export const monsterDefObject = baseDefSchema.extend({
	kind: z.literal('monster'),
	level: z
		.number({ error: 'Level must be a number' })
		.int('Level must be a whole number')
		.min(0, 'Cannot be negative'),
	hp: z
		.number({ error: 'HP must be a number' })
		.int('HP must be a whole number')
		.min(1, 'At least 1'),
	defenseValue: z
		.number({ error: 'Defense value must be a number' })
		.int('Defense value must be a whole number')
		.min(0, 'Cannot be negative'),
	removalChance: z
		.number({ error: 'Removal chance must be a number' })
		.int('Removal chance must be a whole number')
		.min(0, 'Cannot be negative')
		.max(100, 'At most 100'),
	attacks: attacksSchema.optional(),
	// How a monster was stored before `attacks` ([Combat 34]). Accepted, and
	// saved as a list.
	damage: randomRollSchema.optional(),
	// Absent reads as 6 in the game (owner, 2026-11-24).
	initiative: z
		.number({ error: 'Initiative must be a number' })
		.int('Initiative must be a whole number')
		.min(0, 'Cannot be negative')
		.optional(),
	// Absent reads as 10, melee (DATA-MODEL.md 27).
	distance: z
		.number({ error: 'Distance must be a number' })
		.min(10, 'At least 10 (melee)')
		.multipleOf(10, 'In steps of 10')
		.optional(),
	advanceChance: z
		.number({ error: 'Advance chance must be a number' })
		.int('Advance chance must be a whole number')
		.min(0, 'Cannot be negative')
		.max(100, 'At most 100')
		.optional(),
	// Required, no default: the scale depends on the monster and the zone
	// it lives in ([Monsters 8]).
	xp: z
		.number({ error: 'XP must be a number' })
		.int('XP must be a whole number')
		.min(0, 'Cannot be negative'),
	// Required, no default: every monster gets a deliberate tier ([Monsters 10]).
	rarity: z.enum(MONSTER_RARITIES, { error: 'Choose a rarity' }),
	numberAppearing: randomRollSchema,
	// An empty list is stored as absent, like the other optional fields
	// ([Monsters 11]). The MCP checks each one is a terrain that exists.
	terrainIds: z
		.array(z.string())
		.transform((v) => (v.length > 0 ? v : undefined))
		.optional(),
	isUnique: z.boolean().optional(),
	// Nothing carried is stored as absent ([Currency 8]).
	currency: z
		.partialRecord(z.enum(CURRENCIES), randomRollSchema)
		.transform((v) => (Object.keys(v).length > 0 ? v : undefined))
		.optional(),
	// None chosen is stored as absent. The MCP checks it is a loot table.
	lootTableId: z
		.string()
		.transform((v) => v || undefined)
		.optional(),
})

// Shared with the form, which extends the unchecked object and adds this.
export const checkAdvanceChance = (
	m: { distance?: number; advanceChance?: number },
	ctx: z.RefinementCtx,
) => {
	if ((m.distance ?? 10) > 10 && m.advanceChance === undefined) {
		ctx.addIssue({
			code: 'custom',
			path: ['advanceChance'],
			message: 'Required when the distance is over 10',
		})
	}
}

export const monsterDefSchema = monsterDefObject
	.superRefine((m, ctx) => {
		checkAdvanceChance(m, ctx)
		if (!m.attacks && !m.damage) {
			ctx.addIssue({
				code: 'custom',
				path: ['attacks'],
				message: 'Add an attack',
			})
		}
	})
	.transform(({ attacks, damage, ...m }) => ({
		...m,
		attacks: monsterAttacks({ attacks, damage }),
	})) satisfies z.ZodType<MonsterDef>

export const portalDefSchema = baseDefSchema.extend({
	kind: z.literal('portal'),
	twoWay: z.boolean(),
	interactions: z.array(interactionSchema).optional(),
}) satisfies z.ZodType<PortalDef>

export const merchantDefSchema = baseDefSchema.extend({
	kind: z.literal('merchant'),
	merchantType: z.enum(MERCHANT_TYPES, { error: 'Choose a merchant type' }),
}) satisfies z.ZodType<MerchantDef>

export const defSchema = z.discriminatedUnion('kind', [
	tileDefSchema,
	objectDefSchema,
	itemDefSchema,
	weaponDefSchema,
	armorDefSchema,
	monsterDefSchema,
	portalDefSchema,
	merchantDefSchema,
])

// ---- Placements ----

// The value a placement gives one of its def's custom slots. Every field is
// optional: a blank still saves, and zone validation reports it.
export const customValueSchema = z.union([
	z.object({ type: z.literal('SHOW_DIALOG'), text: z.string().optional() }),
	z.object({
		type: z.enum(['TAKE_ITEM', 'HAS_ITEM']),
		itemId: z.string().optional(),
		amount: amount.optional(),
	}),
	z.object({
		type: z.literal('SKILL_CHECK'),
		targetNumber: amount.optional(),
	}),
	z
		.object({ type: z.literal('GIVE_ITEM'), ...giveFields })
		.transform((v): Extract<CustomValue, { type: 'GIVE_ITEM' }> => {
			const items = savedGives(v)
			return { type: v.type, ...(items.length > 0 && { items }) }
		}),
	z.object({
		type: z.literal('SPAWN'),
		defKind: kindSchema.optional(),
		defId: z.string().optional(),
		quantity: amount.optional(),
		qualifiers: qualifiersSchema.optional(),
	}),
	z.object({
		type: z.literal('GIVE_CURRENCY'),
		amounts: z.partialRecord(z.enum(CURRENCIES), amount).optional(),
		target: z.enum(['character', 'party']).optional(),
	}),
	z.object({
		type: z.literal('REMOVE_OBJECT'),
		targetUid: z.string().min(1).optional(),
	}),
	z.object({
		type: z.literal('GIVE_LOOT'),
		tableId: z.string().min(1).optional(),
	}),
	z.object({
		type: z.literal('RANDOM_ENCOUNTER'),
		repeatable: z.boolean().optional(),
	}),
	z.object({
		type: z.literal('SPAWN_MONSTER'),
		groups: z
			.array(z.object({ defId: z.string().min(1), count: amount.optional() }))
			.optional(),
		showAs: z.number().int().min(0).optional(),
		hideSprite: z.boolean().optional(),
		keepOnWin: z.boolean().optional(),
		stayOnFlee: z.boolean().optional(),
		fleeText: z.string().optional(),
		winFlag: z.object(flagFields).superRefine(checkFlagName).optional(),
	}),
]) satisfies z.ZodType<CustomValue>

// Recursive (contents), so it needs an explicit annotation instead of `satisfies`.
export const placementSchema: z.ZodType<Placement> = z.object({
	uid: z.string().min(1),
	defKind: kindSchema,
	defId: z.string().min(1),
	quantity: amount.optional(),
	qualifiers: qualifiersSchema.optional(),
	interactions: z.array(interactionSchema).optional(),
	get contents() {
		return z.array(placementSchema).optional()
	},
	destination: destinationSchema.optional(),
	customValues: z.record(z.string().min(1), customValueSchema).optional(),
	// Unique within the zone (checked by zoneSchema), DATA-MODEL.md 4.9.
	flagName: z.string().trim().min(1).optional(),
	// Merchants only ([Merchants 5]); the MCP checks the pool and the type.
	stock: z.string().min(1).optional(),
	isFixedStock: z
		.boolean()
		.transform((v) => (v || undefined) as boolean | undefined)
		.optional(),
	priceAdjustment: z
		.number({ error: 'Price adjustment must be a number' })
		.int('Price adjustment must be a whole number')
		.min(-100, 'Price adjustment cannot go below -100')
		.transform((v) => (v === 0 ? undefined : v) as number | undefined)
		.optional(),
	// Innkeepers only: the rooms offered. None is stored as absent.
	rooms: z
		.array(z.enum(ROOM_TYPES, { error: 'Choose a room type' }))
		.transform((v) => (v.length > 0 ? [...new Set(v)] : undefined))
		.optional(),
	// Innkeepers only: whether this inn offers Create Character ([Merchants 10]).
	canCreateCharacters: z
		.boolean()
		.transform((v) => (v || undefined) as boolean | undefined)
		.optional(),
	// Innkeepers only: nobody can be dropped from the party here ([Trainers 10]).
	noDismiss: z
		.boolean()
		.transform((v) => (v || undefined) as boolean | undefined)
		.optional(),
	// Innkeepers only ([NPCs 4]): who can be recruited here, each once a global
	// flag is set. None is stored as absent; the MCP checks the NPCs exist.
	recruits: z
		.array(
			z.object({
				npcId: z.string().min(1),
				flag: z.string().trim().min(1, 'A recruit needs a flag'),
			}),
		)
		.refine((v) => new Set(v.map((r) => r.npcId)).size === v.length, {
			error: 'An NPC is listed twice',
		})
		.transform((v) => (v.length > 0 ? v : undefined))
		.optional(),
	// Barkeeps only: what is served and the rumors for sale. None is stored as absent.
	drinks: z
		.array(z.enum(DRINK_TYPES, { error: 'Choose a drink' }))
		.transform((v) => (v.length > 0 ? [...new Set(v)] : undefined))
		.optional(),
	meals: z
		.array(z.enum(MEAL_TYPES, { error: 'Choose a meal' }))
		.transform((v) => (v.length > 0 ? [...new Set(v)] : undefined))
		.optional(),
	rumors: z
		.array(
			z.object({
				uid: z
					.string()
					.min(1)
					.default(() => crypto.randomUUID()),
				title: z.string().trim().min(1, 'A rumor needs a title'),
				text: z.string().trim().min(1, 'A rumor needs its text'),
				// Absent = free.
				price: z
					.object({
						amount: z.number().int().min(1, 'At least 1'),
						currency: z.enum(CURRENCIES),
					})
					.optional(),
			}),
		)
		.transform((v) => (v.length > 0 ? v : undefined))
		.optional(),
	maxCurrency: z
		.number({ error: 'Maximum currency must be a number' })
		.int('Maximum currency must be a whole number')
		.min(0, 'Maximum currency cannot be negative')
		.optional(),
	// Trainers only ([Trainers 7]). Blank is stored as absent; the MCP checks
	// the classes and skills.
	name: z
		.string()
		.trim()
		.transform((v) => v || undefined)
		.optional(),
	greeting: z
		.string()
		.trim()
		.transform((v) => v || undefined)
		.optional(),
	classIds: z
		.array(z.string().min(1))
		.transform((v) => (v.length > 0 ? [...new Set(v)] : undefined))
		.optional(),
	skillIds: z
		.array(z.string().min(1))
		.transform((v) => (v.length > 0 ? [...new Set(v)] : undefined))
		.optional(),
	maxLevel: z
		.number({ error: 'Max level must be a number' })
		.int('Max level must be a whole number')
		.min(1, 'Max level must be at least 1')
		.optional(),
})
