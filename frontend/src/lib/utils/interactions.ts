import type {
	Action,
	CharacterStat,
	Condition,
	FlagType,
	GiveEntry,
	Interaction,
	InteractionType,
	Kind,
	StatTarget,
} from '@/lib/types'
import { ITEM_ONLY_ACTIONS, ITEM_USE_ACTIONS } from '@/lib/constants/items'
import { OBJECT_ONLY_ACTIONS } from '@/lib/constants/objects'
import { conditionLeaves } from './conditions'
import { giveEntries } from './gives'

// What can start an interaction on an object or space. PICKUP and DROP are for
// items, so they are not offered here.
export const INTERACTION_TRIGGERS: { value: InteractionType; label: string }[] =
	[
		{ value: 'BUMP_INTERACT', label: 'Bump' },
		{ value: 'WALK', label: 'Walk onto' },
		{ value: 'ENTER', label: 'Enter' }, // portals only
		{ value: 'TALK', label: 'Talk' },
		{ value: 'OPEN', label: 'Open' },
		{ value: 'SEARCH', label: 'Search' },
		{ value: 'CLOSE', label: 'Close' },
		{ value: 'USE', label: 'Use' },
	]

export interface ActionField {
	key: string // the property on the action
	label: string
	// 'def' picks an item or object and sets both defKind and defId (its key is
	// defId).
	// 'item' picks an item by name and sets its _id (its key is itemId).
	// 'select' is a fixed list (`options`).
	input: 'text' | 'textarea' | 'number' | 'def' | 'item' | 'select'
	placeholder?: string
	// A blank value leaves the property out instead of storing it (numbers).
	optional?: boolean
	// Shown only when the chosen item is stackable (or the stored value isn't
	// 1, so stored data is never hidden).
	stackableOnly?: boolean
	options?: { value: string; label: string }[] // 'select'
	// What a select shows while the property is absent.
	defaultValue?: string
	// Hides the field for actions it doesn't apply to.
	visibleWhen?: (action: Action) => boolean
}

// The stats a "change a stat" action can target, in the order they are listed.
export const CHARACTER_STATS: { value: CharacterStat; label: string }[] = [
	{ value: 'strength', label: 'Attribute: Strength' },
	{ value: 'dexterity', label: 'Attribute: Dexterity' },
	{ value: 'intelligence', label: 'Attribute: Intelligence' },
	{ value: 'wisdom', label: 'Attribute: Wisdom' },
	{ value: 'personality', label: 'Attribute: Personality' },
	{ value: 'speed', label: 'Attribute: Speed' },
	{ value: 'constitution', label: 'Attribute: Constitution' },
	{ value: 'hp', label: 'Resource: HP' },
	{ value: 'sp', label: 'Resource: SP' },
	{ value: 'xp', label: 'Progress: XP' },
	{ value: 'level', label: 'Progress: Level' },
]

// Who a give pays out to (GIVE_ITEM and GIVE_CURRENCY, DATA-MODEL.md 8).
export const RECEIVERS: { value: StatTarget; label: string }[] = [
	{ value: 'character', label: 'One character' },
	{ value: 'party', label: 'Each party member (full amount)' },
]

const flagLabel = (f: { flag: string; flagType?: FlagType }) =>
	`${f.flagType === 'GLOBAL' ? 'global ' : ''}flag "${f.flag}"`

// Only hp and sp are bars with a current and a max.
const isBarStat = (stat: CharacterStat) => stat === 'hp' || stat === 'sp'

// What a summary needs to know beyond the action itself.
export interface SummaryContext {
	defName: (kind: Kind, id: string) => string
	npcName?: (id: string) => string // absent: show the _id
	skillName?: (id: string) => string // as npcName
}

// For callers with no names to hand: show the id.
export const NO_NAMES: SummaryContext = { defName: (_kind, id) => id }

export interface ActionTypeConfig {
	type: Action['type']
	label: string
	fields: ActionField[]
	// Offers the "set per placement" checkbox (stores `custom`).
	customizable?: boolean
	blank: () => Action
	// Run after each edit to keep fields that depend on each other consistent.
	normalize?: (action: Action) => Action
	// A short phrase for the list ("change hp by +10").
	summary: (action: Action, ctx: SummaryContext) => string
}

// One item of a give: "Torch x2", "Cloak (normal fur; 40%, once, party)".
export const summarizeGive = (
	entry: GiveEntry,
	ctx: SummaryContext = NO_NAMES,
) => {
	const gear = [entry.qualifiers?.quality, entry.qualifiers?.material]
		.filter(Boolean)
		.join(' ')
	const odds = [
		entry.chance !== undefined && `${entry.chance}%`,
		entry.giveLimit !== undefined &&
			(entry.giveLimit === 1 ? 'once' : `up to ${entry.giveLimit}x`),
		entry.target === 'party' && 'party',
	]
		.filter(Boolean)
		.join(', ')
	const detail = [gear, odds].filter(Boolean).join('; ')
	const amount = entry.amount && entry.amount > 1 ? ` x${entry.amount}` : ''
	return `${ctx.defName('item', entry.itemId)}${amount}${detail ? ` (${detail})` : ''}`
}

// The action types the editor can author, config-as-code like the form fields.
// A story adds an entry here to support a new type; the first one is the
// default for a new action.
export const ACTION_TYPES: ActionTypeConfig[] = [
	{
		type: 'MODIFY_ATTRIBUTE',
		label: 'Change a stat',
		fields: [
			{
				key: 'attribute',
				label: 'Stat',
				input: 'select',
				options: CHARACTER_STATS,
			},
			{ key: 'amount', label: 'Amount (negative to reduce)', input: 'number' },
			{
				key: 'bar',
				label: 'Changes',
				input: 'select',
				options: [
					{ value: 'current', label: 'The current value (heal or damage)' },
					{ value: 'max', label: 'The maximum (permanent)' },
				],
				defaultValue: 'current',
				visibleWhen: (a) =>
					a.type === 'MODIFY_ATTRIBUTE' && isBarStat(a.attribute),
			},
			{
				key: 'target',
				label: 'Applies to',
				input: 'select',
				options: [
					{ value: 'character', label: 'One character' },
					{ value: 'party', label: 'The whole party' },
				],
				defaultValue: 'character',
			},
		],
		blank: () => ({
			type: 'MODIFY_ATTRIBUTE',
			attribute: 'hp',
			amount: 0,
			bar: 'current',
			target: 'character',
		}),
		// A bar only exists for hp and sp: add it when one is chosen, drop it
		// otherwise.
		normalize: (a) => {
			if (a.type !== 'MODIFY_ATTRIBUTE') return a
			const { bar, ...rest } = a
			return isBarStat(a.attribute) ? { ...rest, bar: bar ?? 'current' } : rest
		},
		summary: (a) =>
			a.type === 'MODIFY_ATTRIBUTE'
				? `change ${a.attribute}${a.bar === 'max' ? ' max' : ''} by ${a.amount > 0 ? '+' : ''}${a.amount}${a.target === 'party' ? ' (party)' : ''}`
				: '',
	},
	{
		type: 'SHOW_DIALOG',
		label: 'Show dialog',
		customizable: true,
		fields: [
			{
				key: 'text',
				label: 'Dialog text',
				input: 'textarea',
				placeholder: 'Hello and welcome to town!',
			},
		],
		blank: () => ({ type: 'SHOW_DIALOG', text: '' }),
		// The start of the text, on one line.
		summary: (a) => {
			if (a.type !== 'SHOW_DIALOG') return ''
			if (a.custom) return 'show dialog (set per placement)'
			const text = a.text.replace(/\s+/g, ' ').trim()
			return `show "${text.length > 40 ? `${text.slice(0, 40)}...` : text}"`
		},
	},
	{
		type: 'SPAWN',
		label: 'Spawn (add to this cell)',
		customizable: true,
		fields: [
			{ key: 'defId', label: 'What to spawn', input: 'def' },
			{
				key: 'quantity',
				label: 'Quantity (blank = none)',
				input: 'number',
				optional: true,
			},
		],
		blank: () => ({ type: 'SPAWN', defKind: 'item', defId: '' }),
		summary: (a, ctx) =>
			a.type === 'SPAWN' && a.custom
				? 'spawn (set per placement)'
				: a.type === 'SPAWN'
					? `spawn ${ctx.defName(a.defKind, a.defId)}${a.quantity ? ` x${a.quantity}` : ''}`
					: '',
	},
	{
		// Always set per placement: the groups are filled in on the placement
		// ([Combat 7]), so there is no checkbox and no field here.
		type: 'SPAWN_MONSTER',
		label: 'Spawn monster (set encounter)',
		fields: [],
		blank: () => ({ type: 'SPAWN_MONSTER', custom: true }) as Action,
		summary: () => 'spawn a set encounter (set per placement)',
	},
	{
		// A non-solid space: stepping on it rolls the difficulty configuration's
		// chance and pool ([Combat 12]). Always set per placement: whether it
		// repeats is filled in on the placement.
		type: 'RANDOM_ENCOUNTER',
		label: 'Random encounter (space)',
		fields: [],
		blank: () => ({ type: 'RANDOM_ENCOUNTER', custom: true }) as Action,
		summary: () => 'random encounter (repeatable set per placement)',
	},
	{
		// Always set per placement: the target is picked on the placement.
		type: 'REMOVE_OBJECT',
		label: 'Remove an object (set per placement)',
		fields: [],
		blank: () => ({ type: 'REMOVE_OBJECT', custom: true }) as Action,
		summary: () => 'remove an object in this zone (set per placement)',
	},
	{
		type: 'TAKE_ITEM',
		label: 'Take item (from the player)',
		customizable: true,
		fields: [
			{ key: 'itemId', label: 'Item', input: 'item' },
			{ key: 'amount', label: 'Amount', input: 'number', stackableOnly: true },
		],
		blank: () => ({ type: 'TAKE_ITEM', itemId: '', amount: 1 }),
		summary: (a, ctx) => {
			if (a.type !== 'TAKE_ITEM') return ''
			if (a.custom) return 'take an item (set per placement)'
			return `take ${ctx.defName('item', a.itemId)}${a.amount && a.amount > 1 ? ` x${a.amount}` : ''}`
		},
	},
	{
		type: 'GIVE_ITEM',
		label: 'Give items (to the player)',
		customizable: true,
		// Its list has its own form (GiveItemList, [Interactions 18]).
		fields: [],
		blank: () => ({ type: 'GIVE_ITEM', items: [] }),
		summary: (a, ctx) => {
			if (a.type !== 'GIVE_ITEM') return ''
			if (a.custom) return 'give items (set per placement)'
			const list = giveEntries(a).map((e) => summarizeGive(e, ctx))
			return `give ${list.join(' + ') || 'nothing'}`
		},
	},
	{
		// Always set per placement: the amounts are filled in on the placement
		// ([Currency 6]).
		type: 'GIVE_CURRENCY',
		label: 'Give currency (set per placement)',
		fields: [],
		blank: () => ({ type: 'GIVE_CURRENCY', custom: true }) as Action,
		summary: () => 'give currency (set per placement)',
	},
	{
		// Always set per placement: the table is picked on the placement
		// (DATA-MODEL.md 10).
		type: 'GIVE_LOOT',
		label: 'Give loot from a table (set per placement)',
		fields: [],
		blank: () => ({ type: 'GIVE_LOOT', custom: true }) as Action,
		summary: () => 'give loot (table set per placement)',
	},
	{
		type: 'REMOVE_SELF',
		label: 'Remove this object',
		fields: [],
		blank: () => ({ type: 'REMOVE_SELF' }),
		summary: () => 'remove this object',
	},
	{
		// DATA-MODEL.md 4.9. Its fields are the editor's FlagFields.
		type: 'SET_FLAG',
		label: 'Set a flag',
		fields: [],
		blank: () => ({ type: 'SET_FLAG', flag: '' }),
		summary: (a) => {
			if (a.type !== 'SET_FLAG') return ''
			const value = a.value === undefined ? '' : ` to ${String(a.value)}`
			return `set ${flagLabel(a)}${value}`
		},
	},
	{
		// The def's altLook (DATA-MODEL.md 14.2). Objects only.
		type: 'SWITCH_LOOK',
		label: 'Switch to its second look',
		fields: [],
		blank: () => ({ type: 'SWITCH_LOOK' }),
		summary: () => 'switch to its second look',
	},
	{
		type: 'LIGHT',
		label: 'Light this item',
		fields: [],
		blank: () => ({ type: 'LIGHT' }),
		summary: () => 'light it',
	},
	{
		type: 'REFILL_LIGHT',
		label: 'Refill a light (the player picks one)',
		fields: [],
		blank: () => ({ type: 'REFILL_LIGHT' }),
		summary: () => 'refill a light',
	},
]

export interface ConditionField {
	key: string // the property on the condition
	label: string
	// 'item' picks an item by name and sets its _id.
	// 'text' is a flag's name.
	input: 'item' | 'number' | 'text'
	// Shown only when the chosen item is stackable (or the stored amount isn't
	// 1, so stored data is never hidden).
	stackableOnly?: boolean
}

export interface ConditionTypeConfig {
	type: Condition['type']
	label: string
	fields: ConditionField[]
	// Offers the "set per placement" checkbox (stores `custom`).
	customizable?: boolean
	blank: () => Condition
}

// The condition types the editor can author, like ACTION_TYPES.
export const CONDITION_TYPES: ConditionTypeConfig[] = [
	{
		type: 'HAS_ITEM',
		label: 'Has item',
		customizable: true,
		fields: [
			{ key: 'itemId', label: 'Item', input: 'item' },
			{ key: 'amount', label: 'Amount', input: 'number', stackableOnly: true },
		],
		blank: () => ({ type: 'HAS_ITEM', itemId: '', amount: 1 }),
	},
	{
		type: 'FLAG_SET',
		label: 'A flag is set',
		fields: [],
		blank: () => ({ type: 'FLAG_SET', flag: '' }),
	},
	{
		// This placement's own set encounter (DATA-MODEL.md 10).
		type: 'ENCOUNTER_BEATEN',
		label: "This placement's encounter is beaten",
		fields: [],
		blank: () => ({ type: 'ENCOUNTER_BEATEN' }),
	},
	{
		// Its fields are the editor's SkillCheckFields. A custom one keeps the
		// skill and leaves the target number to each placement.
		type: 'SKILL_CHECK',
		label: 'Skill check',
		customizable: true,
		fields: [],
		blank: () => ({ type: 'SKILL_CHECK', skillId: '' }),
	},
	{
		// Its field is the editor's NpcSelect.
		type: 'NPC_IN_PARTY',
		label: 'An NPC is in the party',
		fields: [],
		blank: () => ({ type: 'NPC_IN_PARTY', npcId: '' }),
	},
]

// What the editor offers: an item's uses have their own short list, and a
// second look is only an object's.
export const actionTypesFor = (forItem: boolean, forObject = false) =>
	ACTION_TYPES.filter((t) =>
		forItem
			? ITEM_USE_ACTIONS.includes(t.type)
			: !ITEM_ONLY_ACTIONS.includes(t.type) &&
				(forObject || !OBJECT_ONLY_ACTIONS.includes(t.type)),
	)

// A carried item has no placement, so it can only check what the user holds.
export const conditionTypesFor = (forItem: boolean) =>
	forItem
		? CONDITION_TYPES.filter((t) => t.type === 'HAS_ITEM')
		: CONDITION_TYPES

export const summarizeAction = (
	action: Action,
	ctx: SummaryContext = NO_NAMES,
) =>
	ACTION_TYPES.find((t) => t.type === action.type)?.summary(action, ctx) ||
	action.type.toLowerCase().replaceAll('_', ' ')

// "has Castle Seal", "has Arrow x5".
export const summarizeCondition = (
	condition: Condition,
	ctx: SummaryContext = NO_NAMES,
): string => {
	switch (condition.type) {
		case 'NOT':
			return `not (${summarizeCondition(condition.condition, ctx)})`
		case 'ALL':
		case 'ANY':
			return `(${condition.conditions
				.map((c) => summarizeCondition(c, ctx))
				.join(condition.type === 'ALL' ? ' and ' : ' or ')})`
		case 'HAS_ITEM':
			if (condition.custom) return 'has an item (set per placement)'
			return `has ${ctx.defName('item', condition.itemId)}${condition.amount > 1 ? ` x${condition.amount}` : ''}`
		case 'FLAG_SET':
			return `${flagLabel(condition)} is set`
		case 'SKILL_CHECK': {
			const skill =
				ctx.skillName?.(condition.skillId) ?? condition.skillId ?? ''
			if (condition.custom) return `checks ${skill} (number set per placement)`
			return condition.targetNumber
				? `checks ${skill} against ${condition.targetNumber}`
				: `has the ${skill} skill`
		}
		case 'ENCOUNTER_BEATEN':
			return 'its encounter is beaten'
		case 'NPC_IN_PARTY':
			return `${ctx.npcName?.(condition.npcId) ?? condition.npcId} is in the party`
	}
}

// "Bump, if has Castle Seal: show dialog", with the limit when there is one.
export const summarizeInteraction = (
	i: Interaction,
	ctx: SummaryContext = NO_NAMES,
) => {
	const trigger =
		INTERACTION_TRIGGERS.find((t) => t.value === i.on)?.label ?? i.on
	const requires = i.conditions?.length
		? `, if ${i.conditions.map((c) => summarizeCondition(c, ctx)).join(', ')}`
		: ''
	const list = (actions: Action[]) =>
		actions.map((a) => summarizeAction(a, ctx)).join(', ') || 'nothing'
	const failed = i.failActions ? `; on failure: ${list(i.failActions)}` : ''
	const limit = i.limit
		? ` (${i.limit === 1 ? 'once' : `up to ${i.limit} times`})`
		: ''
	return `${trigger}${requires}: ${list(i.actions)}${failed}${limit}`
}

// A custom action or condition: a slot the def declares and each placement
// fills in (DATA-MODEL.md 4.6).
export type CustomSlot = Extract<Action | Condition, { custom: true }>

// An interaction's custom slots, conditions first, in the order the def lists
// them.
export const customSlotsOf = (i: Interaction): CustomSlot[] =>
	[
		...(i.conditions ?? []).flatMap(conditionLeaves),
		...i.actions,
		...(i.failActions ?? []),
	].filter((x): x is CustomSlot => 'custom' in x && x.custom === true)

// The editor's label for a slot's type ("Show dialog", "Has item").
export const slotLabel = (slot: CustomSlot) =>
	[...ACTION_TYPES, ...CONDITION_TYPES].find((t) => t.type === slot.type)
		?.label ?? slot.type

// A number input's text as a number. A blank stays NaN and never becomes 0, so
// that a lone "-" typed on the way to a negative number isn't rewritten as 0
// (the browser reports "" until the number is complete).
export const parseNumberInput = (raw: string) =>
	raw.trim() === '' ? NaN : Number(raw)

// A new interaction to start editing. Call it from an event handler, not
// during render, since it generates an id.
export const blankInteraction = (
	on: InteractionType = 'BUMP_INTERACT',
): Interaction => ({
	id: crypto.randomUUID(),
	on,
	actions: [ACTION_TYPES[0].blank()],
})
