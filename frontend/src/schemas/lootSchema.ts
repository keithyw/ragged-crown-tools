import { z } from 'zod'
// Relative, and not the barrels, on purpose: the MCP runs schema files through
// tsx, which can't resolve a runtime `@/` import (ARCHITECTURE.md 6.1).
import { CURRENCIES } from '../lib/constants/currency'
import type { ItemPool, LootTable } from '../lib/types/loot'
import { qualifiersSchema, randomRollSchema } from './contentSchemas'

// Item pools and loot tables (DATA-MODEL.md 10, [Currency 15]). What the
// schema can't see, because it needs other documents, is checked by the forms'
// pickers and by the MCP: that an itemId is an item, weapon or armor, that a
// poolId is a pool, and that a pool never contains itself at any depth.

const userId = z
	.string()
	.trim()
	.min(1, 'ID is required')
	.regex(/^[A-Za-z0-9_-]+$/, 'Letters, numbers, - and _ only')

const whole = (what: string, min: number) =>
	z
		.number({ error: `${what} must be a number` })
		.int(`${what} must be a whole number`)
		.min(min, `${what} must be at least ${min}`)

const chance = z
	.number({ error: 'Chance must be a number' })
	.int('Chance must be a whole number')
	.min(0, 'Chance cannot be negative')
	.max(100, 'Chance is at most 100')

// An inclusive range of whole numbers, min first.
const range = (what: string, min: number) =>
	z
		.object({ min: whole(`${what} min`, min), max: whole(`${what} max`, min) })
		.refine((r) => r.max >= r.min, {
			error: `${what} max is below its min`,
			path: ['max'],
		})

const poolEntrySchema = z
	.object({
		weight: whole('Weight', 1),
		itemId: z.string().min(1).optional(),
		poolId: z.string().min(1).optional(),
		amount: range('Amount', 1).optional(),
		qualifiers: qualifiersSchema.optional(),
	})
	.refine((e) => !e.itemId !== !e.poolId, {
		error: 'An entry names an item or a pool, not both',
	})
	.refine((e) => !e.poolId || (!e.amount && !e.qualifiers), {
		error: 'A pool entry has no amount or qualifiers; its own entries do',
	})

export const itemPoolSchema = z.object({
	id: userId,
	name: z.string().trim().min(1, 'Name is required'),
	kind: z.literal('pool'),
	entries: z.array(poolEntrySchema).min(1, 'Add at least one entry'),
}) satisfies z.ZodType<ItemPool>

const lootCoinSchema = randomRollSchema.extend({ chance: chance.optional() })

const lootDrawSchema = z.object({
	poolId: z.string().min(1, 'Choose a pool'),
	chance: chance.optional(),
	count: range('Count', 1),
})

// Nothing of a part is stored as absent, like the monster's currency.
export const lootTableSchema = z.object({
	id: userId,
	name: z.string().trim().min(1, 'Name is required'),
	kind: z.literal('loot'),
	currency: z
		.partialRecord(z.enum(CURRENCIES), lootCoinSchema)
		.transform((v) => (Object.keys(v).length > 0 ? v : undefined))
		.optional(),
	draws: z
		.array(lootDrawSchema)
		.transform((v) => (v.length > 0 ? v : undefined))
		.optional(),
}) satisfies z.ZodType<LootTable>

export const lootDocSchema = z.discriminatedUnion('kind', [
	itemPoolSchema,
	lootTableSchema,
])

export type ItemPoolFormData = z.infer<typeof itemPoolSchema>
export type LootTableFormData = z.infer<typeof lootTableSchema>
