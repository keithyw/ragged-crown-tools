import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { randomUUID } from 'node:crypto'
import { z } from 'zod'
import type { Condition } from '@/lib/types'
// The frontend's schemas, imported as they are (run through tsx, see
// ARCHITECTURE.md 6.1). Type-only `@/` imports inside them resolve via the
// `paths` entry in tsconfig.json.
import {
	defSchema,
	itemDefSchema,
	merchantDefSchema,
	monsterDefObject,
	monsterDefSchema,
	objectDefSchema,
	portalDefSchema,
	tileDefSchema,
	weaponDefSchema,
	armorDefSchema,
} from '../../frontend/src/schemas/contentSchemas'
import {
	currencyIdProblem,
	valueProblem,
} from '../../frontend/src/lib/constants/currency'
import {
	qualifierProblem,
	weaponRangeProblem,
} from '../../frontend/src/lib/constants/gear'
import { merchantStockProblem } from '../../frontend/src/lib/constants/merchants'
import { PRAYER_CLASS_ID, slotsFor } from '../../frontend/src/lib/constants/npc'
import {
	ammoProblem,
	itemUseProblems,
} from '../../frontend/src/lib/constants/items'
import {
	moveWeightProblem,
	secondLookProblem,
} from '../../frontend/src/lib/constants/objects'
import { SPRITE_CATEGORIES } from '../../frontend/src/lib/types/sprite'
import {
	parseSpritePixels,
	spritePixelsToText,
} from '../../frontend/src/lib/utils/sprite'
import { difficultyConfigSchema } from '../../frontend/src/schemas/difficultyConfigSchema'
import {
	itemPoolSchema,
	lootDocSchema,
	lootTableSchema,
} from '../../frontend/src/schemas/lootSchema'
import { spellSchema } from '../../frontend/src/schemas/spellSchema'
import { raceSchema } from '../../frontend/src/schemas/raceSchema'
import { skillSchema, skillShape } from '../../frontend/src/schemas/skillSchema'
import {
	spellEffectSchema,
	spellEffectTypeSchema,
} from '../../frontend/src/schemas/spellEffectSchema'
import { characterClassSchema } from '../../frontend/src/schemas/characterClassSchema'
import { deitySchema } from '../../frontend/src/schemas/deitySchema'
import { npcSchema } from '../../frontend/src/schemas/npcSchema'
import { ethosSchema } from '../../frontend/src/schemas/ethosSchema'
import { traitSchema } from '../../frontend/src/schemas/traitSchema'
import { tagSchema } from '../../frontend/src/schemas/tagSchema'
import { themeSchema } from '../../frontend/src/schemas/themeSchema'
import type { PoolEntry } from '../../frontend/src/lib/types/loot'
import type { MerchantType } from '../../frontend/src/lib/types/defs'
import {
	poolGraph,
	poolItemIds,
	reaches,
} from '../../frontend/src/lib/utils/loot'
import { spriteSchema } from '../../frontend/src/schemas/spriteSchema'
import { zoneSchema } from '../../frontend/src/schemas/zoneSchema'
import { zoneSpecSchema } from '../../frontend/src/schemas/zoneSpecSchema'
import {
	HUES,
	NEUTRALS,
	OPACITIES,
	SHADES,
	type ColorKind,
} from '../../frontend/src/lib/types/colorPalette'

const API_URL = process.env.RC_API_URL ?? 'http://localhost:8080'

// Mirrors validCollections in backend/internal/collection/middleware.go
const COLLECTIONS = [
	'tile_defs',
	'items',
	'entities',
	'monsters',
	'merchants',
	'zones',
	'sprites',
	'zone_specs',
	'difficulty_configs',
	'loot_tables',
	'tags',
	'themes',
	'races',
	'spell_effect_types',
	'spell_effects',
	'spells',
	'skills',
	'traits',
	'ethos',
	'deities',
	'classes',
	'npcs',
	'events',
] as const

const collection = z.enum(COLLECTIONS)

const server = new McpServer({ name: 'ragged-crown', version: '0.1.0' })

type ToolResult = { content: { type: 'text'; text: string }[]; isError?: true }

// Warnings come as a second block, so the first stays the plain document.
const ok = (data: unknown, warnings: string[] = []): ToolResult => ({
	content: [
		{ type: 'text', text: JSON.stringify(data, null, 2) },
		...(warnings.length > 0
			? [
					{
						type: 'text' as const,
						text: `Warnings:\n${warnings.map((w) => `- ${w}`).join('\n')}`,
					},
				]
			: []),
	],
})

// A sprite may be sent as `rows` (16 strings of 16 characters, 0-F or '.', the
// text form the sprite builder uses) instead of the 256-entry `pixels` array,
// which is easy to mistype. They are turned into `pixels` before validation,
// with the frontend's own parser.
function spriteFromRows(collection: string, doc: unknown) {
	if (collection !== 'sprites' || typeof doc !== 'object' || doc === null) {
		return doc
	}
	if (!('rows' in doc)) return doc

	const { rows, ...rest } = doc as Record<string, unknown>
	if ('pixels' in rest) {
		throw new Error('Invalid document:\n- rows: send rows or pixels, not both')
	}
	const text = Array.isArray(rows) ? rows.join('\n') : rows
	if (typeof text !== 'string') {
		throw new Error('Invalid document:\n- rows: expected 16 strings of 16')
	}
	const parsed = parseSpritePixels(text)
	if (!parsed.ok) throw new Error(`Invalid document:\n- rows: ${parsed.error}`)
	return { ...rest, pixels: parsed.pixels }
}

// A stored sprite is shown as its 16 text rows, not the 256-entry array.
const shown = (collection: string, stored: Record<string, unknown>) =>
	collection === 'sprites' && Array.isArray(stored.pixels)
		? {
				...stored,
				pixels: undefined,
				rows: spritePixelsToText(stored.pixels).split('\n'),
			}
		: stored

// Terrain `code`s of the API being written to: code -> _id, and back. A
// terrain def's two-letter code is its key in `terrainRows` (Trello [Infra 23],
// DATA-MODEL.md 1.3). Loaded per call: tile_defs is small and the sandbox and
// the real server can differ.
async function terrainCodes() {
	const defs: { _id: string; code?: string }[] = await (
		await apiGet('/collection/tile_defs')
	).json()
	const byCode = new Map<string, string>()
	const byId = new Map<string, string>()
	for (const d of defs) {
		if (!d.code) continue
		byCode.set(d.code, d._id)
		byId.set(d._id, d.code)
	}
	return { byCode, byId }
}

// A zone may be sent with `terrainRows` instead of the `terrain` array of 24
// character `_id`s: one string per row, each cell a terrain `code`
// (gr, sw, ...), spaces between cells optional. They are expanded into
// `terrain` before validation. A code no terrain def has is refused with its
// row and column (x, y as in a cell key).
async function zoneFromRows(collection: string, doc: unknown) {
	if (collection !== 'zones' || typeof doc !== 'object' || doc === null) {
		return doc
	}
	if (!('terrainRows' in doc)) return doc

	const { terrainRows, ...rest } = doc as Record<string, unknown>
	if ('terrain' in rest) {
		throw new Error(
			'Invalid document:\n- terrainRows: send terrainRows or terrain, not both',
		)
	}
	if (
		!Array.isArray(terrainRows) ||
		!terrainRows.every((r) => typeof r === 'string')
	) {
		throw new Error(
			'Invalid document:\n- terrainRows: expected an array of strings, one per row',
		)
	}

	const { byCode } = await terrainCodes()
	const problems: string[] = []
	const terrain: string[][] = []
	let width: number | undefined
	terrainRows.forEach((row: string, y) => {
		const compact = row.replace(/\s+/g, '').toLowerCase()
		if (compact.length === 0 || compact.length % 2 !== 0) {
			problems.push(
				`- terrainRows.${y}: needs two characters per cell, got ${compact.length}`,
			)
			return
		}
		const cells = compact.match(/../g) as string[]
		if (width !== undefined && cells.length !== width) {
			problems.push(
				`- terrainRows.${y}: ${cells.length} cells, but row 0 has ${width}`,
			)
		}
		width ??= cells.length
		terrain.push(
			cells.map((code, x) => {
				const _id = byCode.get(code)
				if (!_id && problems.length < 10) {
					problems.push(
						`- terrainRows.${y} (x=${x}): no terrain has the code '${code}'`,
					)
				}
				return _id ?? ''
			}),
		)
	})
	if (problems.length > 0) {
		throw new Error(`Invalid document:\n${problems.join('\n')}`)
	}
	return { ...rest, terrain }
}

// Defs that can be placed, by their `id`: objects, portals and items.
// `kind` becomes the placement's defKind.
async function placeableDefs() {
	const defs = new Map<string, { _id: string; kind: string }[]>()
	for (const c of ['entities', 'items', 'merchants']) {
		const list: { _id: string; id?: string; kind: string }[] = await (
			await apiGet(`/collection/${c}`)
		).json()
		for (const d of list) {
			if (!d.id) continue
			defs.set(d.id, [...(defs.get(d.id) ?? []), d])
		}
	}
	return defs
}

// "x,y" -> { x, y }, or null when it isn't one.
const cellCorner = (v: unknown) => {
	const m = typeof v === 'string' ? v.match(/^\s*(\d+)\s*,\s*(\d+)\s*$/) : null
	return m ? { x: Number(m[1]), y: Number(m[2]) } : null
}

// Every def a placement can point at, by `_id`: objects, portals and items.
async function defsById() {
	const byId = new Map<
		string,
		{
			id?: string
			kind: string
			type?: string
			isMissile?: boolean
			ammoType?: string
			merchantType?: MerchantType
		}
	>()
	for (const c of ['entities', 'items', 'merchants']) {
		const list: {
			_id: string
			id?: string
			kind: string
			type?: string
			isMissile?: boolean
			ammoType?: string
			merchantType?: MerchantType
		}[] = await (await apiGet(`/collection/${c}`)).json()
		for (const d of list) {
			byId.set(d._id, {
				id: d.id,
				kind: d.kind,
				type: d.type,
				isMissile: d.isMissile,
				ammoType: d.ammoType,
				merchantType: d.merchantType,
			})
		}
	}
	return byId
}

// replace_doc on a zone may send `changes` instead of the whole document
// (Trello [Infra 23]): the stored zone is read here, the changes applied, and
// the result goes through the same expansion and validation as a full
// document. Nothing in the backend changes; it still receives a full PUT.
//   - `add`: { "x,y": [placement, ...] } new placements on top of a cell's
//     stack. A placement with no `uid` gets one.
//   - `remove`: [{ from: "x,y", to?: "x,y", def?: id }] rectangle (to defaults
//     to from). With `def`, drops that def's placements from each cell's stack;
//     without, clears the cells. A remove that matches nothing is refused.
//   - `fills`: as in a full document, applied after `add`.
//   - any other top-level field overwrites the stored one; null deletes it
//     (`reviewNote: null`). `terrainRows` replaces the whole terrain.
// Order: remove, add, fills. Unchanged placements are never touched, so their
// `uid`s stay.
async function zoneFromChanges(
	stored: Record<string, unknown>,
	changes: Record<string, unknown>,
) {
	const problems: string[] = []
	const { add, remove, fills, ...fields } = changes
	for (const k of ['placements', 'terrain', '_id', 'updated_at']) {
		if (k in fields) {
			problems.push(
				k === 'placements'
					? '- placements: use add and remove in changes, not placements'
					: k === 'terrain'
						? '- terrain: use terrainRows in changes'
						: `- ${k}: not allowed in changes`,
			)
		}
	}

	const { _id, updated_at, ...merged } = stored
	void _id
	void updated_at
	for (const [k, v] of Object.entries(fields)) {
		if (v === null) delete merged[k]
		else merged[k] = v
	}
	if ('terrainRows' in fields) delete merged.terrain

	const placements: Record<string, Record<string, unknown>[]> = {}
	for (const [k, stack] of Object.entries(
		(merged.placements as Record<string, unknown[]> | undefined) ?? {},
	)) {
		placements[k] = [...stack] as Record<string, unknown>[]
	}

	if (remove !== undefined) {
		if (!Array.isArray(remove)) {
			problems.push('- remove: expected an array')
		} else {
			const defs = await placeableDefs()
			remove.forEach((r, i) => {
				const at = `remove.${i}`
				const rm = (r ?? {}) as Record<string, unknown>
				const a = cellCorner(rm.from)
				const b = rm.to === undefined ? a : cellCorner(rm.to)
				if (!a) problems.push(`- ${at}.from: expected "x,y"`)
				if (!b) problems.push(`- ${at}.to: expected "x,y"`)
				let ids: Set<string> | undefined
				if (rm.def !== undefined) {
					const found = defs.get(String(rm.def))
					if (!found) {
						problems.push(
							`- ${at}.def: no object, portal or item has the id '${String(rm.def)}'`,
						)
					} else {
						ids = new Set(found.map((d) => d._id))
					}
				}
				if (!a || !b || (rm.def !== undefined && !ids)) return
				let removed = 0
				for (let y = Math.min(a.y, b.y); y <= Math.max(a.y, b.y); y++) {
					for (let x = Math.min(a.x, b.x); x <= Math.max(a.x, b.x); x++) {
						const key = `${x},${y}`
						const stack = placements[key]
						if (!stack) continue
						const kept = ids
							? stack.filter((p) => !ids.has(String(p.defId)))
							: []
						removed += stack.length - kept.length
						if (kept.length > 0) placements[key] = kept
						else delete placements[key]
					}
				}
				if (removed === 0) problems.push(`- ${at}: nothing to remove there`)
			})
		}
	}

	if (add !== undefined) {
		if (typeof add !== 'object' || add === null || Array.isArray(add)) {
			problems.push('- add: expected an object keyed by "x,y"')
		} else {
			for (const [key, list] of Object.entries(add)) {
				if (!cellCorner(key) || !Array.isArray(list)) {
					problems.push(`- add.${key}: expected "x,y" -> array of placements`)
					continue
				}
				const stack = (placements[key] ??= [])
				for (const p of list as Record<string, unknown>[]) {
					stack.push({ uid: randomUUID(), ...p })
				}
			}
		}
	}

	if (problems.length > 0) {
		throw new Error(`Invalid changes:\n${problems.join('\n')}`)
	}
	return {
		...merged,
		placements,
		...(fills !== undefined ? { fills } : {}),
	}
}

// A zone may be sent with `fills`: rectangles of one def, expanded into
// `placements` before validation (Trello [Infra 23]). Each fill is
// `{ def, from: "x,y", to: "x,y" }`, corners inclusive in any order, `def` the
// def's user-facing `id` (an object, portal or item). A fill adds one new
// placement, with a fresh `uid`, on the top of every cell it covers, after
// any explicit `placements`, in the order the fills are listed. Fills make new
// placements only: a redo keeps unchanged placements as full objects.
async function zoneFromFills(collection: string, doc: unknown) {
	if (collection !== 'zones' || typeof doc !== 'object' || doc === null) {
		return doc
	}
	if (!('fills' in doc)) return doc

	const { fills, ...rest } = doc as Record<string, unknown>
	const problems: string[] = []
	if (!Array.isArray(fills)) {
		throw new Error('Invalid document:\n- fills: expected an array')
	}

	const defs = await placeableDefs()

	const width = Array.isArray(rest.terrain)
		? ((rest.terrain[0] as unknown[] | undefined)?.length ?? 0)
		: undefined
	const height = Array.isArray(rest.terrain) ? rest.terrain.length : undefined
	const corner = cellCorner

	const placements: Record<string, Record<string, unknown>[]> = {}
	for (const [k, stack] of Object.entries(
		(rest.placements as Record<string, unknown[]> | undefined) ?? {},
	)) {
		placements[k] = [...stack] as Record<string, unknown>[]
	}

	fills.forEach((f, i) => {
		const at = `fills.${i}`
		const fill = (f ?? {}) as Record<string, unknown>
		const a = corner(fill.from)
		const b = corner(fill.to)
		const found = typeof fill.def === 'string' ? defs.get(fill.def) : undefined
		if (!found) {
			problems.push(
				`- ${at}.def: no object, portal or item has the id '${String(fill.def)}'`,
			)
		} else if (found.length > 1) {
			problems.push(
				`- ${at}.def: '${String(fill.def)}' matches more than one def`,
			)
		}
		if (!a) problems.push(`- ${at}.from: expected "x,y"`)
		if (!b) problems.push(`- ${at}.to: expected "x,y"`)
		if (!found || found.length !== 1 || !a || !b) return

		const x0 = Math.min(a.x, b.x)
		const x1 = Math.max(a.x, b.x)
		const y0 = Math.min(a.y, b.y)
		const y1 = Math.max(a.y, b.y)
		if (
			width !== undefined &&
			height !== undefined &&
			(x1 >= width || y1 >= height)
		) {
			problems.push(
				`- ${at}: ${x1},${y1} is outside the ${width}x${height} map`,
			)
			return
		}
		const { _id, kind } = found[0]
		for (let y = y0; y <= y1; y++) {
			for (let x = x0; x <= x1; x++) {
				const key = `${x},${y}`
				const stack = (placements[key] ??= [])
				if (stack[stack.length - 1]?.defId === _id) {
					if (problems.length < 10) {
						problems.push(
							`- ${at}: ${String(fill.def)} would sit directly on top of itself at ${key}`,
						)
					}
					continue
				}
				stack.push({ uid: randomUUID(), defKind: kind, defId: _id })
			}
		}
	})
	if (problems.length > 0) {
		throw new Error(`Invalid document:\n${problems.join('\n')}`)
	}
	return { ...rest, placements }
}

// A stored zone is shown with `terrainRows` (codes) in place of the `terrain`
// array, when every cell's terrain has a code. Otherwise as stored.
async function shownZone(collection: string, stored: Record<string, unknown>) {
	if (collection !== 'zones') return stored
	let shownDoc = stored
	if (Array.isArray(stored.terrain)) {
		const { byId } = await terrainCodes()
		const rows: string[] = []
		let all = true
		for (const row of stored.terrain as unknown[]) {
			const codes = Array.isArray(row)
				? row.map((_id) => byId.get(String(_id)))
				: [undefined]
			if (codes.some((c) => c === undefined)) {
				all = false
				break
			}
			rows.push(codes.join(' '))
		}
		if (all) shownDoc = { ...shownDoc, terrain: undefined, terrainRows: rows }
	}
	if (stored.placements && typeof stored.placements === 'object') {
		const defs = await defsById()
		const view: Record<string, string[]> = {}
		for (const [cell, stack] of Object.entries(
			stored.placements as Record<string, Record<string, unknown>[]>,
		)) {
			view[cell] = stack.map((p) => {
				const name = defs.get(String(p.defId))?.id ?? `?${String(p.defId)}`
				// Anything beyond the def itself is flagged, so a one-off isn't
				// mistaken for a plain placement.
				const extra = [
					'contents',
					'destination',
					'customValues',
					'interactions',
					'qualifiers',
					'quantity',
					'flagName',
					'stock',
					'isFixedStock',
					'priceAdjustment',
					'maxCurrency',
					'rooms',
					'canCreateCharacters',
					'noDismiss',
					'recruits',
					'drinks',
					'meals',
					'rumors',
					'name',
					'greeting',
					'classIds',
					'skillIds',
					'maxLevel',
				]
					.filter((k) => p[k] !== undefined)
					.map((k) =>
						k === 'contents'
							? `contents x${(p.contents as unknown[]).length}`
							: k === 'qualifiers'
								? qualifiersText(p.qualifiers)
								: k === 'flagName'
									? `flag name '${String(p.flagName)}'`
									: k,
					)
				return extra.length > 0 ? `${name} (${extra.join(', ')})` : name
			})
		}
		shownDoc = { ...shownDoc, placements: undefined, placementsByDef: view }
	}
	return shownDoc
}

// What a placement's qualifiers read as in the reply: "good iron", or "random"
// for a field left to chance.
const qualifiersText = (q: unknown) => {
	const { quality, material } = (q ?? {}) as {
		quality?: string
		material?: string
	}
	return `${quality ?? 'random'} ${material ?? 'random'}`
}

const fail = (message: string): ToolResult => ({
	content: [{ type: 'text', text: message }],
	isError: true,
})

// Which `kind`s may be stored in each collection (DATA-MODEL.md 1.3).
const KINDS_BY_COLLECTION: Partial<
	Record<(typeof COLLECTIONS)[number], string[]>
> = {
	tile_defs: ['terrain'],
	items: ['item', 'weapon', 'armor'],
	entities: ['object', 'portal'],
	monsters: ['monster'],
	merchants: ['merchant'],
}

// The glyph classes the colour picker can produce, which are the only ones in
// the Tailwind safelist (ARCHITECTURE.md 4.4). Any other class renders
// uncoloured, in the game too.
const paletteClasses = (kind: ColorKind) =>
	new Set<string>([
		...NEUTRALS[kind],
		...HUES.flatMap((hue) =>
			SHADES[kind].flatMap((shade) =>
				OPACITIES[kind].map((opacity) => `${kind}-${hue}-${shade}${opacity}`),
			),
		),
	])
const PALETTE = { text: paletteClasses('text'), bg: paletteClasses('bg') }

// The top-level fields each kind of document has, to report keys that zod
// strips. Nested keys are not checked.
const DEF_SHAPES = {
	terrain: tileDefSchema.shape,
	object: objectDefSchema.shape,
	item: itemDefSchema.shape,
	weapon: weaponDefSchema.shape,
	armor: armorDefSchema.shape,
	monster: monsterDefObject.shape,
	portal: portalDefSchema.shape,
	merchant: merchantDefSchema.shape,
}
const SERVER_FIELDS = new Set(['_id', 'updated_at'])

// Checks a document against the frontend's schema for its collection, plus the
// rules that only the forms enforce, and returns the parsed copy, which is
// what gets sent: the same shape the frontend would save.
//   - `create`: a def needs an `id` (the schema leaves it optional).
//   - a def's glyph classes must be in the palette.
//   - an `isCurrency` item's `id` must name a currency.
//   - a moveable object needs a weight.
// Unknown top-level keys are still stripped (zod's default), but come back as
// warnings. `events` is a placeholder with no schema.
function validate(
	collection: (typeof COLLECTIONS)[number],
	doc: unknown,
	{ create = false } = {},
) {
	if (collection === 'events') return { data: doc, warnings: [] as string[] }

	const allowed = KINDS_BY_COLLECTION[collection]
	const kind = (doc as { kind?: unknown } | null)?.kind
	if (allowed && typeof kind === 'string' && !allowed.includes(kind)) {
		throw new Error(
			`Invalid document: kind '${kind}' does not belong in ${collection} ` +
				`(expects ${allowed.join(', ')})`,
		)
	}

	// Anything not named here would be checked as a zone.
	const schema =
		collection === 'sprites'
			? spriteSchema
			: collection === 'zone_specs'
				? zoneSpecSchema
				: collection === 'difficulty_configs'
					? difficultyConfigSchema
					: collection === 'loot_tables'
						? lootDocSchema
						: collection === 'tags'
							? tagSchema
							: collection === 'themes'
								? themeSchema
								: collection === 'races'
									? raceSchema
									: collection === 'spell_effect_types'
										? spellEffectTypeSchema
										: collection === 'spell_effects'
											? spellEffectSchema
											: collection === 'spells'
												? spellSchema
												: collection === 'skills'
													? skillSchema
													: collection === 'traits'
														? traitSchema
														: collection === 'ethos'
															? ethosSchema
															: collection === 'deities'
																? deitySchema
																: collection === 'classes'
																	? characterClassSchema
																	: collection === 'npcs'
																		? npcSchema
																		: allowed
																			? defSchema
																			: zoneSchema
	const result = schema.safeParse(doc)
	if (!result.success) {
		const lines = result.error.issues.map(
			(i) => `- ${i.path.join('.') || '(document)'}: ${i.message}`,
		)
		throw new Error(`Invalid document:\n${lines.join('\n')}`)
	}

	const data = result.data as {
		id?: string
		kind?: keyof typeof DEF_SHAPES
		glyph?: { color: string; bg: string }
		isCurrency?: boolean
		isMoveable?: boolean
		weight?: number
	}
	const problems: string[] = []
	if (create && allowed && !data.id) {
		problems.push('- id: required when creating a def')
	}
	if (data.glyph) {
		for (const [field, kind] of [
			['color', 'text'],
			['bg', 'bg'],
		] as const) {
			if (!PALETTE[kind].has(data.glyph[field])) {
				problems.push(
					`- glyph.${field}: '${data.glyph[field]}' is not in the palette ` +
						`(frontend/src/lib/types/colorPalette.ts); it would render uncoloured`,
				)
			}
		}
	}
	if (data.kind === 'object') {
		const why = moveWeightProblem(data)
		if (why) problems.push(`- weight: ${why}`)
	}
	// Only a portal has an entry to gate (DATA-MODEL.md 1.3).
	const gated = data as { kind?: string; interactions?: { on: string }[] }
	if (
		gated.kind !== 'portal' &&
		gated.interactions?.some((i) => i.on === 'ENTER')
	) {
		problems.push('- interactions: only a portal has the ENTER trigger')
	}
	if ('kind' in data) {
		const why = secondLookProblem(
			data as Parameters<typeof secondLookProblem>[0],
		)
		if (why) problems.push(`- altLook: ${why}`)
	}
	// Items' uses and lights; also refuses item-only actions on other defs.
	if ('kind' in data) {
		for (const p of itemUseProblems(
			data as Parameters<typeof itemUseProblems>[0],
		)) {
			problems.push(`- ${p.path}: ${p.message}`)
		}
	}
	if (data.kind === 'item' || data.kind === 'weapon' || data.kind === 'armor') {
		const why = valueProblem(data as { isQuestItem?: boolean; value?: unknown })
		if (why) problems.push(`- value: ${why}`)
	}
	if (data.kind === 'weapon') {
		const why = weaponRangeProblem(
			data as Parameters<typeof weaponRangeProblem>[0],
		)
		if (why) problems.push(`- range: ${why}`)
	}
	if (data.kind === 'item') {
		const why = ammoProblem(data as Parameters<typeof ammoProblem>[0])
		if (why) problems.push(`- maxQuantity: ${why}`)
	}
	if (data.kind === 'item' && data.isCurrency) {
		const why = currencyIdProblem(data.id)
		if (why) problems.push(`- id: ${why}`)
	}
	if (problems.length > 0) {
		throw new Error(`Invalid document:\n${problems.join('\n')}`)
	}

	const [shape, what] =
		collection === 'sprites'
			? [spriteSchema.shape, 'a sprite']
			: collection === 'zone_specs'
				? [zoneSpecSchema.shape, 'a zone spec']
				: collection === 'difficulty_configs'
					? [difficultyConfigSchema.shape, 'a difficulty configuration']
					: collection === 'loot_tables'
						? (data.kind as string) === 'pool'
							? [itemPoolSchema.shape, 'an item pool']
							: [lootTableSchema.shape, 'a loot table']
						: collection === 'tags'
							? [tagSchema.shape, 'a tag']
							: collection === 'themes'
								? [themeSchema.shape, 'a theme']
								: collection === 'races'
									? [raceSchema.shape, 'a race']
									: collection === 'spell_effect_types'
										? [spellEffectTypeSchema.shape, 'a spell effect type']
										: collection === 'spell_effects'
											? [spellEffectSchema.shape, 'a spell effect']
											: collection === 'spells'
												? [spellSchema.shape, 'a spell']
												: collection === 'skills'
													? [skillShape.shape, 'a skill']
													: collection === 'traits'
														? [traitSchema.shape, 'a trait']
														: collection === 'ethos'
															? [ethosSchema.shape, 'an ethos']
															: collection === 'deities'
																? [deitySchema.shape, 'a deity']
																: collection === 'classes'
																	? [characterClassSchema.shape, 'a class']
																	: collection === 'npcs'
																		? [npcSchema.shape, 'an NPC']
																		: collection === 'zones'
																			? [zoneSchema.shape, 'a zone']
																			: [
																					DEF_SHAPES[data.kind!],
																					`a ${data.kind} def`,
																				]
	const warnings = Object.keys((doc ?? {}) as object)
		.filter((k) => !(k in shape) && !SERVER_FIELDS.has(k))
		.map((k) => `'${k}' is not a field of ${what} and was dropped`)
	return { data: result.data, warnings }
}

// GET only. The API answers errors as {"error": "..."}.
async function apiGet(path: string) {
	let res: Response
	try {
		res = await fetch(`${API_URL}${path}`)
	} catch {
		throw new Error(`Cannot reach the API at ${API_URL}. Is it running?`)
	}
	if (!res.ok) {
		const body = await res.json().catch(() => null)
		throw new Error(`API ${res.status}: ${body?.error ?? res.statusText}`)
	}
	return res
}

// POST only, for create_doc. Same error shape as apiGet.
async function apiPost(path: string, body: unknown) {
	let res: Response
	try {
		res = await fetch(`${API_URL}${path}`, {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify(body),
		})
	} catch {
		throw new Error(`Cannot reach the API at ${API_URL}. Is it running?`)
	}
	if (!res.ok) {
		const err = await res.json().catch(() => null)
		throw new Error(`API ${res.status}: ${err?.error ?? res.statusText}`)
	}
	return res
}

// PUT only, for replace_doc. Same error shape as apiGet.
async function apiPut(path: string, body: unknown) {
	let res: Response
	try {
		res = await fetch(`${API_URL}${path}`, {
			method: 'PUT',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify(body),
		})
	} catch {
		throw new Error(`Cannot reach the API at ${API_URL}. Is it running?`)
	}
	if (!res.ok) {
		const err = await res.json().catch(() => null)
		throw new Error(`API ${res.status}: ${err?.error ?? res.statusText}`)
	}
	return res
}

// Which collection holds each kind of def, from KINDS_BY_COLLECTION.
const COLLECTION_BY_KIND = Object.fromEntries(
	Object.entries(KINDS_BY_COLLECTION).flatMap(([c, kinds]) =>
		(kinds ?? []).map((k) => [k, c]),
	),
) as Record<string, (typeof COLLECTIONS)[number]>

// One document by _id, or null when there is none (a malformed _id answers 400
// and an unknown one 404). Any other failure, such as the API being down, is
// thrown.
async function lookup(collection: string, _id: string) {
	try {
		return await (await apiGet(`/collection/${collection}/${_id}`)).json()
	} catch (e) {
		if (/^API (400|404):/.test((e as Error).message)) return null
		throw e
	}
}

type Loose = {
	type: string
	itemId?: string
	defKind?: string
	defId?: string
	qualifiers?: { quality?: string; material?: string }
	// A GIVE_ITEM's list ([Interactions 18]).
	items?: { itemId: string; qualifiers?: Loose['qualifiers'] }[]
}

// A def's references to other documents must exist, as they always do through
// the UI's pickers: its sprite, the items its interactions check, give or take,
// and what they SPAWN. The parsed copy is checked, so a custom action or
// condition (which carries no value) has nothing to look up. Zones are not
// covered, and neither is TELEPORT's destination zone.
async function checkReferences(doc: unknown) {
	const def = doc as {
		kind?: string
		spriteId?: string
		litSpriteId?: string
		altLook?: { spriteId?: string }
		terrainIds?: string[]
		lootTableId?: string
		interactions?: {
			conditions?: Condition[]
			actions: Loose[]
			failActions?: Loose[]
		}[]
	}
	if (!def.kind || !(def.kind in COLLECTION_BY_KIND)) return

	// Weapons and armor use the item sprites (their forms offer category 'item').
	const spriteCategory = (SPRITE_CATEGORIES as readonly string[]).includes(
		def.kind,
	)
		? def.kind
		: def.kind === 'weapon' || def.kind === 'armor'
			? 'item'
			: def.kind === 'merchant'
				? 'object' // a merchant is drawn from the object sprites
				: undefined

	const refs: {
		path: string
		collection: string
		_id: string
		what: string
		kind?: string
		qualifiers?: Loose['qualifiers']
	}[] = []
	if (def.spriteId) {
		refs.push({
			path: 'spriteId',
			collection: 'sprites',
			_id: def.spriteId,
			what: 'sprite',
		})
	}
	if (def.litSpriteId) {
		refs.push({
			path: 'litSpriteId',
			collection: 'sprites',
			_id: def.litSpriteId,
			what: 'sprite',
		})
	}
	// An object's second look (DATA-MODEL.md 14.2).
	if (def.altLook?.spriteId) {
		refs.push({
			path: 'altLook.spriteId',
			collection: 'sprites',
			_id: def.altLook.spriteId,
			what: 'sprite',
		})
	}
	// A monster's terrains ([Monsters 11]).
	def.terrainIds?.forEach((_id, i) => {
		refs.push({
			path: `terrainIds.${i}`,
			collection: 'tile_defs',
			_id,
			what: 'terrain',
			kind: 'terrain',
		})
	})
	// A monster's individual treasure (DATA-MODEL.md 10): a loot table, not a
	// pool.
	if (def.lootTableId) {
		refs.push({
			path: 'lootTableId',
			collection: 'loot_tables',
			_id: def.lootTableId,
			what: 'loot table',
			kind: 'loot',
		})
	}
	def.interactions?.forEach((it, i) => {
		// Down through NOT, ALL and ANY, keeping the path for the message.
		const checkCondition = (c: Condition, path: string) => {
			if (c.type === 'NOT') {
				checkCondition(c.condition, `${path}.condition`)
			} else if (c.type === 'ALL' || c.type === 'ANY') {
				c.conditions.forEach((m, k) =>
					checkCondition(m, `${path}.conditions.${k}`),
				)
			} else if (c.type === 'HAS_ITEM' && !c.custom) {
				refs.push({
					path: `${path}.itemId`,
					collection: 'items',
					_id: c.itemId,
					what: 'item',
				})
			} else if (c.type === 'SKILL_CHECK') {
				refs.push({
					path: `${path}.skillId`,
					collection: 'skills',
					_id: c.skillId,
					what: 'skill',
				})
			} else if (c.type === 'NPC_IN_PARTY') {
				refs.push({
					path: `${path}.npcId`,
					collection: 'npcs',
					_id: c.npcId,
					what: 'NPC',
				})
			}
		}
		it.conditions?.forEach((c, j) =>
			checkCondition(c, `interactions.${i}.conditions.${j}`),
		)
		const actions = [
			...it.actions.map((a, j) => [a, `actions.${j}`] as const),
			...(it.failActions ?? []).map((a, j) => [a, `failActions.${j}`] as const),
		]
		actions.forEach(([a, at]) => {
			const path = `interactions.${i}.${at}`
			if (a.type === 'TAKE_ITEM' && a.itemId) {
				refs.push({
					path: `${path}.itemId`,
					collection: 'items',
					_id: a.itemId,
					what: 'item',
				})
			}
			// The parsed copy always has a list, whichever form was sent. Only a
			// GIVE_ITEM hands out an instance, so only it has qualifiers.
			if (a.type === 'GIVE_ITEM') {
				a.items?.forEach((g, k) => {
					refs.push({
						path: `${path}.items.${k}.itemId`,
						collection: 'items',
						_id: g.itemId,
						what: 'item',
						qualifiers: g.qualifiers,
					})
				})
			}
			if (a.type === 'SPAWN' && a.defKind && a.defId) {
				refs.push({
					path: `${path}.defId`,
					collection: COLLECTION_BY_KIND[a.defKind],
					_id: a.defId,
					what: `${a.defKind} def`,
					kind: a.defKind,
					qualifiers: a.qualifiers,
				})
			}
		})
	})

	// One lookup per distinct document.
	const found = new Map<string, Promise<Record<string, unknown> | null>>()
	const get = (collection: string, _id: string) => {
		const key = `${collection}/${_id}`
		if (!found.has(key)) found.set(key, lookup(collection, _id))
		return found.get(key)!
	}

	const problems: string[] = []
	await Promise.all(
		refs.map(async (r) => {
			const target = await get(r.collection, r._id)
			if (!target) {
				problems.push(
					`- ${r.path}: no ${r.what} with _id '${r._id}' in ${r.collection}`,
				)
			} else if (r.kind && target.kind !== r.kind) {
				problems.push(
					`- ${r.path}: '${target.id ?? r._id}' has kind '${target.kind}', not '${r.kind}'`,
				)
			} else if (r.what === 'skill' && target.category === 'weapons') {
				problems.push(
					`- ${r.path}: '${target.id ?? r._id}' is a weapon skill; a check takes a non-weapon one`,
				)
			} else if (r.qualifiers && qualifierProblem(target, r.qualifiers)) {
				problems.push(
					`- ${r.path}.qualifiers: ${qualifierProblem(target, r.qualifiers)}`,
				)
			} else if (
				r.collection === 'sprites' &&
				spriteCategory &&
				target.category !== spriteCategory
			) {
				// The forms only offer sprites of the def's own category.
				problems.push(
					`- ${r.path}: sprite '${target.id ?? r._id}' is in category ` +
						`'${target.category}', but this is a ${def.kind} def`,
				)
			}
		}),
	)
	if (problems.length > 0) {
		problems.sort()
		throw new Error(`Invalid document:\n${problems.join('\n')}`)
	}
}

// Every tag a document names, its own (`tags`) or the ones a trait, an ethos
// or a class forbids (`prohibitedTags`), must already be in the `tags` collection (DATA-MODEL.md
// 1.7), so a new tag is always created on purpose.
async function checkTags(doc: unknown) {
	const { tags = [], prohibitedTags = [] } = doc as {
		tags?: string[]
		prohibitedTags?: string[]
	}
	if (tags.length + prohibitedTags.length === 0) return
	const stored: { tag: string }[] = await (
		await apiGet('/collection/tags')
	).json()
	const known = new Set(stored.map((t) => t.tag))
	const problems = Object.entries({ tags, prohibitedTags }).flatMap(
		([field, values]) =>
			values.flatMap((tag, i) =>
				known.has(tag) ? [] : [`- ${field}.${i}: no tag '${tag}' in tags`],
			),
	)
	if (problems.length > 0) {
		throw new Error(`Invalid document:\n${problems.join('\n')}`)
	}
}

// A zone's or a zone spec's `difficultyId` must be a real difficulty
// configuration, as its select guarantees in the UI ([Tools 26]).
async function checkDifficulty(collection: string, doc: unknown) {
	if (collection !== 'zones' && collection !== 'zone_specs') return
	const { difficultyId } = doc as { difficultyId?: string }
	if (!difficultyId) return
	if (!(await lookup('difficulty_configs', difficultyId))) {
		throw new Error(
			`Invalid document:\n- difficultyId: no difficulty configuration with _id '${difficultyId}'`,
		)
	}
}

// A spec's theme (DATA-MODEL.md 2.3) must exist.
async function checkSpecTheme(collection: string, doc: unknown) {
	if (collection !== 'zone_specs') return
	const { themeId } = doc as { themeId?: string }
	if (!themeId) return
	if (!(await lookup('themes', themeId))) {
		throw new Error(
			`Invalid document:\n- themeId: no theme with _id '${themeId}'`,
		)
	}
}

// Every type a spell effect combines (DATA-MODEL.md 16) must exist.
async function checkSpellEffect(collection: string, doc: unknown) {
	if (collection !== 'spell_effects') return
	const { typeIds } = doc as { typeIds: string[] }
	const problems: string[] = []
	for (const [i, _id] of typeIds.entries()) {
		if (!(await lookup('spell_effect_types', _id))) {
			problems.push(`- typeIds.${i}: no spell effect type with _id '${_id}'`)
		}
	}
	if (problems.length > 0) {
		throw new Error(`Invalid document:\n${problems.join('\n')}`)
	}
}

// Every spell effect a trait carries (DATA-MODEL.md 18) must exist.
// What an NPC carries (DATA-MODEL.md 22): each entry an item, weapon or armor
// that exists, a quantity only within its maxQuantity, qualifiers that suit
// it, and a slot it can be equipped in. The form only offers those.
async function checkNpcGear(collection: string, doc: unknown) {
	if (collection !== 'npcs') return
	const gear =
		(
			doc as {
				inventory?: {
					itemId: string
					quantity?: number
					qualifiers?: { quality?: string; material?: string }
					slot?: string
				}[]
			}
		).inventory ?? []
	const problems: string[] = []
	for (const [i, g] of gear.entries()) {
		const at = `inventory.${i}`
		const def = (await lookup('items', g.itemId)) as {
			kind?: string
			type?: string
			light?: unknown
			ammoType?: string
			maxQuantity?: number
		} | null
		if (!def) {
			problems.push(`- ${at}.itemId: no item with _id '${g.itemId}'`)
			continue
		}
		if (g.quantity !== undefined && g.quantity > (def.maxQuantity ?? 1)) {
			problems.push(
				def.maxQuantity === undefined
					? `- ${at}.quantity: this item has no maxQuantity, so it is always 1`
					: `- ${at}.quantity: at most ${def.maxQuantity}`,
			)
		}
		const why = g.qualifiers && qualifierProblem(def, g.qualifiers)
		if (why) problems.push(`- ${at}.qualifiers: ${why}`)
		const slots: string[] = slotsFor(def)
		if (g.slot && !slots.includes(g.slot)) {
			problems.push(
				`- ${at}.slot: '${g.slot}' doesn't suit this ${def.kind} (${slots.length > 0 ? `allowed: ${slots.join(', ')}` : "it can't be equipped"})`,
			)
		}
	}
	if (problems.length > 0) {
		throw new Error(`Invalid document:\n${problems.join('\n')}`)
	}
}

// An NPC's spells (DATA-MODEL.md 22): the form only offers them with the
// cleric class, and only prayers. (That each exists is checked with the
// other _id lists.)
async function checkNpcSpells(collection: string, doc: unknown) {
	if (collection !== 'npcs') return
	const { spellIds = [], classes = [] } = doc as {
		spellIds?: string[]
		classes?: { classId: string }[]
	}
	if (spellIds.length === 0) return
	const problems: string[] = []
	const held = await Promise.all(
		classes.map((c) => lookup('classes', c.classId)),
	)
	if (!held.some((c) => c?.id === PRAYER_CLASS_ID)) {
		problems.push(
			`- spellIds: only an NPC with the ${PRAYER_CLASS_ID} class may have spells`,
		)
	}
	for (const [i, _id] of spellIds.entries()) {
		const s = await lookup('spells', _id)
		if (s && !s.isPrayer) {
			problems.push(`- spellIds.${i}: '${s.id ?? _id}' is not a prayer`)
		}
	}
	if (problems.length > 0) {
		throw new Error(`Invalid document:\n${problems.join('\n')}`)
	}
}

async function checkTrait(collection: string, doc: unknown) {
	if (collection !== 'traits') return
	const { effectIds = [] } = doc as { effectIds?: string[] }
	const problems: string[] = []
	for (const [i, _id] of effectIds.entries()) {
		if (!(await lookup('spell_effects', _id))) {
			problems.push(`- effectIds.${i}: no spell effect with _id '${_id}'`)
		}
	}
	if (problems.length > 0) {
		throw new Error(`Invalid document:\n${problems.join('\n')}`)
	}
}

// The _ids on a deity (DATA-MODEL.md 20), a race (15), a class (21), a spell
// (23) and an NPC (22), by collection: every entry must exist. A field holds a list of
// _ids or a single one; with `key`, a list of objects holding the _id there.
const ID_LISTS: Record<
	string,
	{ field: string; key?: string; target: string; what: string }[]
> = {
	deities: [
		{ field: 'ethosIds', target: 'ethos', what: 'ethos' },
		{ field: 'traitIds', target: 'traits', what: 'trait' },
	],
	races: [
		{ field: 'traitIds', target: 'traits', what: 'trait' },
		{ field: 'skillIds', target: 'skills', what: 'skill' },
	],
	classes: [
		{ field: 'connectedIds', target: 'classes', what: 'class' },
		{ field: 'skillIds', target: 'skills', what: 'skill' },
		{ field: 'traitIds', target: 'traits', what: 'trait' },
		{ field: 'ethosIds', target: 'ethos', what: 'ethos' },
	],
	spells: [
		{
			field: 'effects',
			key: 'effectId',
			target: 'spell_effects',
			what: 'spell effect',
		},
	],
	npcs: [
		{ field: 'raceId', target: 'races', what: 'race' },
		{ field: 'classes', key: 'classId', target: 'classes', what: 'class' },
		{ field: 'skills', key: 'skillId', target: 'skills', what: 'skill' },
		{ field: 'deityId', target: 'deities', what: 'deity' },
		{ field: 'spellIds', target: 'spells', what: 'spell' },
	],
}

// `self` is the document being replaced: it can't point at itself, or the
// delete check would always find it.
async function checkIdLists(collection: string, doc: unknown, self?: string) {
	const problems: string[] = []
	for (const { field, key, target, what } of ID_LISTS[collection] ?? []) {
		const value = (doc as Record<string, unknown>)[field]
		const entries: [string, string][] =
			value === undefined
				? []
				: !Array.isArray(value)
					? [[field, value as string]]
					: value.map((v, i) =>
							key
								? [`${field}.${i}.${key}`, (v as Record<string, string>)[key]]
								: [`${field}.${i}`, v as string],
						)
		for (const [path, _id] of entries) {
			if (target === collection && _id === self) {
				problems.push(`- ${path}: a ${what} can't be in its own list`)
			} else if (!(await lookup(target, _id))) {
				problems.push(`- ${path}: no ${what} with _id '${_id}'`)
			}
		}
	}
	if (problems.length > 0) {
		throw new Error(`Invalid document:\n${problems.join('\n')}`)
	}
}

// A difficulty configuration's monster pool ([Tools 27]) must name monsters
// that exist, aren't unique and fit its level, as the picker guarantees in the
// UI.
async function checkMonsterPool(collection: string, doc: unknown) {
	if (collection !== 'difficulty_configs') return
	const { monsterIds, level } = doc as { monsterIds?: string[]; level: number }
	if (!monsterIds?.length) return
	const problems: string[] = []
	await Promise.all(
		monsterIds.map(async (_id, i) => {
			const m = await lookup('monsters', _id)
			if (!m) {
				problems.push(`- monsterIds.${i}: no monster with _id '${_id}'`)
			} else if (m.isUnique) {
				problems.push(
					`- monsterIds.${i}: '${m.id ?? _id}' is unique, and unique monsters are for set encounters only`,
				)
			} else if (typeof m.level === 'number' && m.level > level) {
				problems.push(
					`- monsterIds.${i}: '${m.id ?? _id}' is level ${m.level}, above this configuration's level ${level}`,
				)
			}
		}),
	)
	if (problems.length > 0) {
		problems.sort()
		throw new Error(`Invalid document:\n${problems.join('\n')}`)
	}
}

// Where each of a theme's lists points, and the kinds it accepts
// (DATA-MODEL.md 2.6).
const THEME_LISTS = [
	{ field: 'terrainIds', collection: 'tile_defs', kinds: ['terrain'] },
	{ field: 'objectIds', collection: 'entities', kinds: ['object'] },
	{ field: 'portalIds', collection: 'entities', kinds: ['portal'] },
	{ field: 'itemIds', collection: 'items', kinds: ['item', 'weapon', 'armor'] },
	{ field: 'monsterIds', collection: 'monsters', kinds: ['monster'] },
] as const

// Every _id a theme lists must exist and be of the list's kind.
async function checkTheme(collection: string, doc: unknown) {
	if (collection !== 'themes') return
	const theme = doc as Record<string, string[] | undefined>
	const problems: string[] = []
	for (const list of THEME_LISTS) {
		const ids = theme[list.field]
		if (!ids?.length) continue
		// One listing per list: a theme may name many defs.
		const defs: Record<string, string>[] = await (
			await apiGet(`/collection/${list.collection}`)
		).json()
		const byId = new Map(defs.map((d) => [d._id, d]))
		ids.forEach((_id, i) => {
			const path = `${list.field}.${i}`
			const def = byId.get(_id)
			if (!def) {
				problems.push(
					`- ${path}: no def with _id '${_id}' in ${list.collection}`,
				)
			} else if (!(list.kinds as readonly string[]).includes(def.kind)) {
				problems.push(
					`- ${path}: '${def.id ?? _id}' has kind '${def.kind}', not ${list.kinds.join(' or ')}`,
				)
			}
		})
	}
	if (problems.length > 0) {
		throw new Error(`Invalid document:\n${problems.join('\n')}`)
	}
}

// Item pools and loot tables ([Currency 15]), as the forms' pickers guarantee:
// an entry's itemId is an item, weapon or armor, with qualifiers that suit it
// and an amount only if it piles; every poolId is a pool; and a pool never
// contains itself at any depth. `selfId` is the pool being replaced (a new one
// can't be listed by anything yet).
async function checkLoot(collection: string, doc: unknown, selfId?: string) {
	if (collection !== 'loot_tables') return
	const { entries, draws } = doc as {
		entries?: PoolEntry[]
		draws?: { poolId: string }[]
	}
	const stored: {
		_id: string
		id?: string
		kind?: string
		entries?: PoolEntry[]
	}[] = await (await apiGet('/collection/loot_tables')).json()
	const byId = new Map(stored.map((d) => [d._id, d]))
	const graph = poolGraph(stored)
	const problems: string[] = []

	const checkPool = (poolId: string, at: string) => {
		const pool = byId.get(poolId)
		if (!pool) {
			problems.push(`- ${at}: no pool with _id '${poolId}'`)
		} else if (pool.kind !== 'pool') {
			problems.push(
				`- ${at}: '${pool.id ?? poolId}' is a loot table, not a pool`,
			)
		} else if (selfId && reaches(graph, poolId, selfId)) {
			problems.push(
				`- ${at}: '${pool.id ?? poolId}' ${poolId === selfId ? 'is this pool' : 'lists this pool'}, so this pool would contain itself`,
			)
		}
	}

	await Promise.all(
		(entries ?? []).map(async (e, i) => {
			if (e.poolId) checkPool(e.poolId, `entries.${i}.poolId`)
			if (!e.itemId) return
			const item = await lookup('items', e.itemId)
			if (!item) {
				problems.push(`- entries.${i}.itemId: no item with _id '${e.itemId}'`)
				return
			}
			if (e.qualifiers) {
				const why = qualifierProblem(item, e.qualifiers)
				if (why) problems.push(`- entries.${i}.qualifiers: ${why}`)
			}
		}),
	)
	draws?.forEach((d, i) => checkPool(d.poolId, `draws.${i}.poolId`))
	if (problems.length > 0) {
		problems.sort()
		throw new Error(`Invalid document:\n${problems.join('\n')}`)
	}
}

// A zone's placements must point at real defs of the kind they say: the
// `defId` of every placement, contents included, as the builder's pickers
// guarantee; and no def directly on top of itself in a stack. Of a placement's
// own interactions, only the items and NPCs their conditions name are checked,
// and that ENTER is on a portal. Not covered: a portal's destination zone.
async function checkZonePlacements(collection: string, doc: unknown) {
	if (collection !== 'zones') return
	const placements = (doc as { placements?: Record<string, Loose2[]> })
		.placements
	if (!placements) return

	const defs = await defsById()
	const problems: string[] = []
	// Loaded on first use: only SPAWN_MONSTER values name monsters.
	let monsterIds: Set<string> | undefined
	const monsterExists = async (_id: string) => {
		monsterIds ??= new Set(
			(
				(await (await apiGet('/collection/monsters')).json()) as {
					_id: string
				}[]
			).map((m) => m._id),
		)
		return monsterIds.has(_id)
	}
	// Loaded on first use: only an innkeeper's recruits name NPCs.
	let npcIds: Set<string> | undefined
	const npcExists = async (_id: string) => {
		npcIds ??= new Set(
			(
				(await (await apiGet('/collection/npcs')).json()) as {
					_id: string
				}[]
			).map((n) => n._id),
		)
		return npcIds.has(_id)
	}
	// Loaded on first use: only a trainer's placement names classes and skills.
	let classSkills: Map<string, string[]> | undefined
	const allClasses = async () =>
		(classSkills ??= new Map(
			(
				(await (await apiGet('/collection/classes')).json()) as {
					_id: string
					skillIds?: string[]
				}[]
			).map((c) => [c._id, c.skillIds ?? []]),
		))
	let skillIds: Set<string> | undefined
	const skillExists = async (_id: string) => {
		skillIds ??= new Set(
			(
				(await (await apiGet('/collection/skills')).json()) as {
					_id: string
				}[]
			).map((s) => s._id),
		)
		return skillIds.has(_id)
	}
	// Loaded on first use: only GIVE_LOOT values name loot tables.
	let lootKinds: Map<string, string | undefined> | undefined
	const lootKind = async (_id: string) => {
		lootKinds ??= new Map(
			(
				(await (await apiGet('/collection/loot_tables')).json()) as {
					_id: string
					kind?: string
				}[]
			).map((t) => [t._id, t.kind]),
		)
		return lootKinds.get(_id)
	}
	// Loaded on first use: only a merchant's stock names a pool.
	type StoredPool = {
		_id: string
		id?: string
		kind?: string
		entries?: PoolEntry[]
	}
	let poolList: StoredPool[] | undefined
	const allPools = async (): Promise<StoredPool[]> =>
		(poolList ??= (await (
			await apiGet('/collection/loot_tables')
		).json()) as StoredPool[])
	// A REMOVE_OBJECT value names an object placement on the map by its uid.
	const onMap = new Map<string, Loose2>()
	for (const stack of Object.values(placements)) {
		for (const p of stack) onMap.set(p.uid, p)
	}
	const visit = async (list: Loose2[], path: string) => {
		for (const [i, p] of list.entries()) {
			const at = `${path}.${i}`
			const def = defs.get(p.defId)
			if (!def) {
				problems.push(`- ${at}.defId: no def with _id '${p.defId}'`)
			} else if (def.kind !== p.defKind) {
				problems.push(
					`- ${at}: '${def.id ?? p.defId}' has kind '${def.kind}', not '${p.defKind}'`,
				)
			}
			if (def && p.qualifiers) {
				const why = qualifierProblem(def, p.qualifiers)
				if (why) problems.push(`- ${at}.qualifiers: ${why}`)
			}
			// A merchant's stock, and the fields only it has ([Merchants 5]).
			for (const f of [
				'stock',
				'isFixedStock',
				'priceAdjustment',
				'maxCurrency',
				'rooms',
				'canCreateCharacters',
				'noDismiss',
				'recruits',
				'drinks',
				'meals',
				'rumors',
			] as const) {
				if (p[f] !== undefined && p.defKind !== 'merchant') {
					problems.push(`- ${at}.${f}: only a merchant has it`)
				}
			}
			// What a trainer does is set on its placement ([Trainers 7]).
			for (const f of [
				'name',
				'greeting',
				'classIds',
				'skillIds',
				'maxLevel',
			] as const) {
				if (
					p[f] !== undefined &&
					!(def?.kind === 'merchant' && def.merchantType === 'trainer')
				) {
					problems.push(`- ${at}.${f}: only a trainer has it`)
				}
			}
			if (p.classIds || p.skillIds) {
				const classes = await allClasses()
				for (const [c, id] of (p.classIds ?? []).entries()) {
					if (!classes.has(id)) {
						problems.push(`- ${at}.classIds.${c}: no class with _id '${id}'`)
					}
				}
				const fits = new Set(
					(p.classIds ?? []).flatMap((id) => classes.get(id) ?? []),
				)
				for (const [s, id] of (p.skillIds ?? []).entries()) {
					if (!(await skillExists(id))) {
						problems.push(`- ${at}.skillIds.${s}: no skill with _id '${id}'`)
					} else if (!fits.has(id)) {
						problems.push(
							`- ${at}.skillIds.${s}: none of the trainer's classes has the skill '${id}'`,
						)
					}
				}
			}
			// Rooms are an innkeeper's; stock is for the merchants that sell goods.
			if (def?.kind === 'merchant') {
				if (p.rooms !== undefined && def.merchantType !== 'innkeeper') {
					problems.push(`- ${at}.rooms: only an innkeeper offers rooms`)
				}
				if (
					p.canCreateCharacters !== undefined &&
					def.merchantType !== 'innkeeper'
				) {
					problems.push(`- ${at}.canCreateCharacters: only an innkeeper has it`)
				}
				if (p.noDismiss !== undefined && def.merchantType !== 'innkeeper') {
					problems.push(`- ${at}.noDismiss: only an innkeeper has it`)
				}
				if (p.recruits !== undefined && def.merchantType !== 'innkeeper') {
					problems.push(`- ${at}.recruits: only an innkeeper has recruits`)
				}
				for (const f of ['drinks', 'meals', 'rumors'] as const) {
					if (p[f] !== undefined && def.merchantType !== 'barkeep') {
						problems.push(`- ${at}.${f}: only a barkeep has it`)
					}
				}
				if (
					(p.stock !== undefined || p.isFixedStock !== undefined) &&
					['innkeeper', 'barkeep', 'trainer'].includes(def.merchantType ?? '')
				) {
					problems.push(
						`- ${at}.stock: a merchant of type '${def.merchantType}' has no stock`,
					)
				}
			}
			if (p.stock && def?.kind === 'merchant' && def.merchantType) {
				const pools = await allPools()
				const pool = pools.find((x) => x._id === p.stock)
				if (!pool) {
					problems.push(`- ${at}.stock: no item pool with _id '${p.stock}'`)
				} else if (pool.kind !== 'pool') {
					problems.push(
						`- ${at}.stock: '${pool.id ?? p.stock}' is a loot table, not an item pool`,
					)
				} else {
					for (const itemId of poolItemIds(p.stock, pools)) {
						const item = defs.get(itemId)
						const why = item
							? merchantStockProblem(def.merchantType, item)
							: `no item with _id '${itemId}'`
						if (why) {
							problems.push(
								`- ${at}.stock: '${item?.id ?? itemId}' in pool '${pool.id ?? p.stock}': ${why}`,
							)
						}
					}
				}
			}
			// An innkeeper's recruits are NPCs that exist ([NPCs 4]).
			for (const [r, recruit] of (p.recruits ?? []).entries()) {
				if (!(await npcExists(recruit.npcId))) {
					problems.push(
						`- ${at}.recruits.${r}.npcId: no NPC with _id '${recruit.npcId}'`,
					)
				}
			}
			for (const [n, it] of (p.interactions ?? []).entries()) {
				const where = `${at}.interactions.${n}`
				if (it.on === 'ENTER' && p.defKind !== 'portal') {
					problems.push(`- ${where}.on: only a portal has the ENTER trigger`)
				}
				for (const c of (it.conditions ?? []).flatMap(leavesOf)) {
					if (c.type === 'NPC_IN_PARTY' && !(await npcExists(c.npcId))) {
						problems.push(`- ${where}: no NPC with _id '${c.npcId}'`)
					} else if (c.type === 'SKILL_CHECK') {
						const skill = await lookup('skills', c.skillId)
						if (!skill) {
							problems.push(`- ${where}: no skill with _id '${c.skillId}'`)
						} else if (skill.category === 'weapons') {
							problems.push(
								`- ${where}: '${skill.id}' is a weapon skill; a check takes a non-weapon one`,
							)
						}
					} else if (
						c.type === 'HAS_ITEM' &&
						!c.custom &&
						!['item', 'weapon', 'armor'].includes(
							defs.get(c.itemId)?.kind ?? '',
						)
					) {
						problems.push(
							`- ${where}: no item, weapon or armor with _id '${c.itemId}'`,
						)
					}
				}
			}
			// A custom slot's value names its own item or def.
			for (const [slot, v] of Object.entries(p.customValues ?? {})) {
				// A set encounter's groups name monster defs ([Combat 7]).
				for (const [g, group] of (v.groups ?? []).entries()) {
					if (!(await monsterExists(group.defId))) {
						problems.push(
							`- ${at}.customValues.${slot}.groups.${g}.defId: no monster with _id '${group.defId}'`,
						)
					}
				}
				if (v.type === 'REMOVE_OBJECT' && v.targetUid) {
					const t = onMap.get(v.targetUid)
					if (!t) {
						problems.push(
							`- ${at}.customValues.${slot}.targetUid: no placement with uid '${v.targetUid}' in this zone`,
						)
					} else if (t.defKind !== 'object') {
						problems.push(
							`- ${at}.customValues.${slot}.targetUid: the placement is a ${t.defKind}, only an object can be removed`,
						)
					}
				}
				// A lair's treasure names a loot table (DATA-MODEL.md 10).
				if (v.type === 'GIVE_LOOT' && v.tableId) {
					const kind = await lootKind(v.tableId)
					if (kind !== 'loot') {
						problems.push(
							`- ${at}.customValues.${slot}.tableId: ${kind ? `'${v.tableId}' is an item pool, not a loot table` : `no loot table with _id '${v.tableId}'`}`,
						)
					}
				}
				// A give's items must be carried defs that exist ([Interactions 18]).
				for (const [k, g] of (v.items ?? []).entries()) {
					const where = `${at}.customValues.${slot}.items.${k}`
					const item = defs.get(g.itemId)
					if (!item || !['item', 'weapon', 'armor'].includes(item.kind)) {
						problems.push(
							`- ${where}.itemId: no item, weapon or armor with _id '${g.itemId}'`,
						)
						continue
					}
					const bad = g.qualifiers && qualifierProblem(item, g.qualifiers)
					if (bad) problems.push(`- ${where}.qualifiers: ${bad}`)
				}
				const target = defs.get(String(v.itemId ?? v.defId))
				const why =
					target && v.qualifiers && qualifierProblem(target, v.qualifiers)
				if (why)
					problems.push(`- ${at}.customValues.${slot}.qualifiers: ${why}`)
			}
			if (p.contents) await visit(p.contents, `${at}.contents`)
		}
	}
	for (const [cell, stack] of Object.entries(placements)) {
		await visit(stack, `placements.${cell}`)
		// The same def can't sit directly on top of itself (DATA-MODEL 3);
		// several of one item are one placement with a quantity.
		stack.forEach((p, i) => {
			if (i > 0 && p.defId === stack[i - 1].defId) {
				problems.push(
					`- placements.${cell}: '${defs.get(p.defId)?.id ?? p.defId}' is directly on top of itself (positions ${i - 1} and ${i})`,
				)
			}
		})
	}
	if (problems.length > 0) {
		throw new Error(
			`Invalid document:\n${problems.slice(0, 10).join('\n')}` +
				(problems.length > 10 ? `\n(and ${problems.length - 10} more)` : ''),
		)
	}
}
type Loose2 = {
	uid: string
	defKind: string
	defId: string
	qualifiers?: Loose['qualifiers']
	stock?: string
	isFixedStock?: boolean
	priceAdjustment?: number
	maxCurrency?: number
	rooms?: string[]
	canCreateCharacters?: boolean
	noDismiss?: boolean
	recruits?: { npcId: string }[]
	drinks?: string[]
	meals?: string[]
	rumors?: unknown[]
	name?: string
	greeting?: string
	classIds?: string[]
	skillIds?: string[]
	maxLevel?: number
	customValues?: Record<
		string,
		{
			type?: string
			targetUid?: string
			tableId?: string
			itemId?: string
			defId?: string
			qualifiers?: Loose['qualifiers']
			groups?: { defId: string }[]
			items?: { itemId: string; qualifiers?: Loose['qualifiers'] }[]
		}
	>
	contents?: Loose2[]
	interactions?: { on: string; conditions?: Condition[] }[]
}

// The single checks inside a condition, through NOT, ALL and ANY.
const leavesOf = (c: Condition): Condition[] =>
	c.type === 'NOT'
		? leavesOf(c.condition)
		: c.type === 'ALL' || c.type === 'ANY'
			? c.conditions.flatMap(leavesOf)
			: [c]

server.registerTool(
	'list_collection',
	{
		description:
			'List documents in a collection (GET /collection/{collection}). ' +
			'Filters are string equality on a field; give an array for "any of". ' +
			'Booleans and numbers cannot be filtered on. ' +
			'Sort is a field name, prefixed with - for descending.',
		inputSchema: {
			collection,
			filters: z
				.record(z.string(), z.union([z.string(), z.array(z.string())]))
				.optional(),
			sort: z.string().optional(),
			limit: z.number().int().min(1).max(1000).optional(),
			offset: z.number().int().min(0).optional(),
		},
		annotations: { readOnlyHint: true },
	},
	async ({ collection, filters, sort, limit, offset }) => {
		const params = new URLSearchParams()
		for (const [field, value] of Object.entries(filters ?? {})) {
			for (const v of Array.isArray(value) ? value : [value]) {
				params.append(field, v)
			}
		}
		if (sort) params.set('sort', sort)
		if (limit !== undefined) params.set('limit', String(limit))
		if (offset !== undefined) params.set('offset', String(offset))

		try {
			const query = params.size ? `?${params}` : ''
			const res = await apiGet(`/collection/${collection}${query}`)
			const items = await res.json()
			return ok({
				total: Number(res.headers.get('X-Total-Count')),
				returned: items.length,
				items,
			})
		} catch (e) {
			return fail((e as Error).message)
		}
	},
)

server.registerTool(
	'get_doc',
	{
		description:
			'Get one document by its Mongo _id (24-character hex), not the ' +
			'user-facing id like T001 (GET /collection/{collection}/{_id}).',
		inputSchema: {
			collection,
			_id: z.string().regex(/^[0-9a-f]{24}$/i, 'Expected 24 hex characters'),
		},
		annotations: { readOnlyHint: true },
	},
	async ({ collection, _id }) => {
		try {
			const res = await apiGet(`/collection/${collection}/${_id}`)
			return ok(await res.json())
		} catch (e) {
			return fail((e as Error).message)
		}
	},
)

server.registerTool(
	'find_references',
	{
		description:
			'Find the first document that points at another one, by its Mongo ' +
			'_id (GET /references/{collection}/{_id}). Returns referencedBy: null ' +
			'or {collection, _id, id, name, cell?}. Only the first referrer is ' +
			'reported. null does NOT mean safe to delete: it means no referrer ' +
			'among the fields the backend knows about. Not covered: zone ' +
			'edgeExits and events.',
		inputSchema: {
			collection,
			_id: z.string().regex(/^[0-9a-f]{24}$/i, 'Expected 24 hex characters'),
		},
		annotations: { readOnlyHint: true },
	},
	async ({ collection, _id }) => {
		try {
			const res = await apiGet(`/references/${collection}/${_id}`)
			return ok(await res.json())
		} catch (e) {
			return fail((e as Error).message)
		}
	},
)

// Writes. Meant for the sandbox only: the dev server's copy of this tool is
// blocked by a deny rule in .claude/settings.json, not by anything in here.
server.registerTool(
	'create_doc',
	{
		description:
			'Create one document (POST /collection/{collection}). Create only: ' +
			'it never changes an existing document. The server generates _id and ' +
			'updated_at and ignores any _id in the body. The document is ' +
			"validated with the frontend's schemas first, and a def must have an " +
			'id and glyph classes from the palette; problems come back as a ' +
			'list. A top-level key the schema does not have is dropped and ' +
			'reported as a warning. For a sprite, send rows (16 strings of 16 ' +
			'characters, 0-F or ".") instead of pixels; the reply shows rows. ' +
			'For a zone, send terrainRows instead of terrain: one string per row, ' +
			'each cell a terrain def code (gr, sw, ...), spaces between cells ' +
			'optional; the reply shows terrainRows. A zone may also carry fills: ' +
			'[{ def, from: "x,y", to: "x,y" }], rectangles of one def (its id), ' +
			'each cell getting a new placement on top, after any placements. Sandbox only.',
		inputSchema: {
			collection,
			doc: z.record(z.string(), z.unknown()),
		},
		annotations: { readOnlyHint: false, destructiveHint: false },
	},
	async ({ collection, doc }) => {
		try {
			const { data, warnings } = validate(
				collection,
				await zoneFromFills(
					collection,
					await zoneFromRows(collection, spriteFromRows(collection, doc)),
				),
				{ create: true },
			)
			await checkReferences(data)
			await checkTags(data)
			await checkDifficulty(collection, data)
			await checkSpecTheme(collection, data)
			await checkSpellEffect(collection, data)
			await checkTrait(collection, data)
			await checkIdLists(collection, data)
			await checkNpcGear(collection, data)
			await checkNpcSpells(collection, data)
			await checkMonsterPool(collection, data)
			await checkTheme(collection, data)
			await checkLoot(collection, data)
			await checkZonePlacements(collection, data)
			const res = await apiPost(`/collection/${collection}`, data)
			return ok(
				await shownZone(collection, shown(collection, await res.json())),
				warnings,
			)
		} catch (e) {
			return fail((e as Error).message)
		}
	},
)

// Replaces a whole document. Sandbox only, same deny-rule gate as create_doc.
server.registerTool(
	'replace_doc',
	{
		description:
			'REPLACE a whole document (PUT /collection/{collection}/{_id}). Any ' +
			'field missing from doc is removed, so send the complete document, ' +
			'normally read with get_doc first and then edited. _id and updated_at ' +
			'in the body are ignored; the server keeps the _id and restamps ' +
			"updated_at. The document is validated with the frontend's schemas " +
			'first (a def needs glyph classes from the palette), and a ' +
			'top-level key the schema does not have is dropped and reported as ' +
			'a warning. For a sprite, send rows (16 strings of 16 characters, ' +
			'0-F or ".") instead of pixels; the reply shows rows. For a zone, send ' +
			'terrainRows (one string per row of terrain def codes, gr sw ...) ' +
			'instead of terrain; the reply shows terrainRows. A zone may also ' +
			'carry fills: [{ def, from: "x,y", to: "x,y" }], rectangles of one ' +
			'def (its id), each cell getting a new placement on top. For a zone, ' +
			'send changes instead of doc to change it without resending it: ' +
			'{ add: { "x,y": [placement] }, remove: [{ from, to?, def? }], ' +
			'fills, and any top-level field to overwrite (null deletes it, ' +
			'terrainRows replaces the terrain) }. Applied as remove, add, ' +
			'fills; unchanged placements keep their uid. The reply shows ' +
			'placements by def id (placementsByDef), without uids. Sandbox only.',
		inputSchema: {
			collection,
			_id: z.string().regex(/^[0-9a-f]{24}$/i, 'Expected 24 hex characters'),
			doc: z.record(z.string(), z.unknown()).optional(),
			changes: z.record(z.string(), z.unknown()).optional(),
		},
		annotations: { readOnlyHint: false, destructiveHint: true },
	},
	async ({ collection, _id, doc, changes }) => {
		try {
			if ((doc === undefined) === (changes === undefined)) {
				return fail('Send doc (the whole document) or changes, not both.')
			}
			if (changes !== undefined && collection !== 'zones') {
				return fail('changes is only supported for zones.')
			}
			const full =
				changes !== undefined
					? await zoneFromChanges(
							await (await apiGet(`/collection/zones/${_id}`)).json(),
							changes,
						)
					: doc
			const { data, warnings } = validate(
				collection,
				await zoneFromFills(
					collection,
					await zoneFromRows(collection, spriteFromRows(collection, full)),
				),
			)
			await checkReferences(data)
			await checkTags(data)
			await checkDifficulty(collection, data)
			await checkSpecTheme(collection, data)
			await checkSpellEffect(collection, data)
			await checkTrait(collection, data)
			await checkIdLists(collection, data, _id)
			await checkNpcGear(collection, data)
			await checkNpcSpells(collection, data)
			await checkMonsterPool(collection, data)
			await checkTheme(collection, data)
			await checkLoot(collection, data, _id)
			await checkZonePlacements(collection, data)
			const res = await apiPut(`/collection/${collection}/${_id}`, data)
			return ok(
				await shownZone(collection, shown(collection, await res.json())),
				warnings,
			)
		} catch (e) {
			return fail((e as Error).message)
		}
	},
)

await server.connect(new StdioServerTransport())
