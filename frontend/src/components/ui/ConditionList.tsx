'use client'

import {
	Button,
	CheckboxInput,
	FlagFields,
	ItemCombobox,
	SelectDropdown,
	SkillCheckFields,
	TextInput,
} from '@/components'
import { useCollection, type PlaceableDef } from '@/hooks'
import type { Condition, ConditionGroup, ConditionLeaf, Npc } from '@/lib/types'
import {
	CONDITION_TYPES,
	parseNumberInput,
	type ConditionTypeConfig,
} from '@/lib/utils'

const GROUP_TYPES = [
	{ value: 'ANY', label: 'Any of (or)' },
	{ value: 'ALL', label: 'All of (and)' },
]

// A guard, since TypeScript doesn't narrow the group out on two comparisons.
const isConditionGroup = (c: Condition): c is ConditionGroup =>
	c.type === 'ALL' || c.type === 'ANY'

// Groups go at most this deep (the schema holds the same limit).
const MAX_DEPTH = 2

interface ConditionListProps {
	conditions: Condition[]
	onChange: (next: Condition[]) => void
	types: ConditionTypeConfig[] // the single checks on offer
	items: PlaceableDef[]
	itemsLoading: boolean
	forItem: boolean
	depth?: number // 0 is the interaction's own list
	numbering?: string // "2." inside the second condition
}

// A list of conditions with its Add button. A group holds another one.
export const ConditionList = ({
	conditions,
	onChange,
	types,
	items,
	itemsLoading,
	forItem,
	depth = 0,
	numbering = '',
}: ConditionListProps) => {
	const set = (index: number, next: Condition) =>
		onChange(conditions.map((c, i) => (i === index ? next : c)))
	const remove = (index: number) =>
		onChange(conditions.filter((_, i) => i !== index))
	const typeOptions = [
		...types.map((t) => ({ value: t.type as string, label: t.label })),
		...(depth < MAX_DEPTH ? GROUP_TYPES : []),
	]

	return (
		<>
			<div className='space-y-3'>
				{conditions.map((condition, i) => {
					const number = `${numbering}${i + 1}`
					const id = `condition-${number.replaceAll('.', '-')}`
					const isGroup = isConditionGroup(condition)

					const selectType = (type: string) => {
						if (type === condition.type) return
						if (type === 'ALL' || type === 'ANY') {
							// The row picked on becomes the group's first member.
							set(i, {
								type,
								conditions: isConditionGroup(condition)
									? condition.conditions
									: [condition],
							} as Condition)
							return
						}
						const next = CONDITION_TYPES.find((t) => t.type === type)?.blank()
						if (!next) return
						set(
							i,
							condition.type === 'NOT'
								? { type: 'NOT', condition: next as ConditionLeaf }
								: next,
						)
					}

					return (
						<div
							key={i}
							className='rounded border border-gray-200 bg-gray-50 p-3'
						>
							<SelectDropdown
								id={`${id}-type`}
								label={`Condition ${number}`}
								options={typeOptions}
								selectedValue={
									condition.type === 'NOT'
										? condition.condition.type
										: condition.type
								}
								onSelect={(v) => v && selectType(String(v))}
							/>
							{isConditionGroup(condition) ? (
								<div className='mb-3 border-l-2 border-gray-300 pl-3'>
									<ConditionList
										conditions={condition.conditions}
										onChange={(next) =>
											set(i, { ...condition, conditions: next } as Condition)
										}
										types={types}
										items={items}
										itemsLoading={itemsLoading}
										forItem={forItem}
										depth={depth + 1}
										numbering={`${number}.`}
									/>
								</div>
							) : (
								<ConditionFields
									id={id}
									condition={condition}
									onChange={(next) => set(i, next)}
									items={items}
									itemsLoading={itemsLoading}
									forItem={forItem}
								/>
							)}
							<Button
								type='button'
								actionType='delete'
								onClick={() => remove(i)}
							>
								{isGroup ? 'Remove group' : 'Remove condition'}
							</Button>
						</div>
					)
				})}
			</div>
			<div className='mt-3 mb-4'>
				<Button
					type='button'
					actionType='neutral'
					onClick={() => onChange([...conditions, types[0].blank()])}
				>
					Add condition
				</Button>
			</div>
		</>
	)
}

interface ConditionFieldsProps {
	id: string
	condition: Exclude<Condition, ConditionGroup>
	onChange: (next: Condition) => void
	items: PlaceableDef[]
	itemsLoading: boolean
	forItem: boolean
}

// One check's own fields, and the Not box that wraps it.
const ConditionFields = ({
	id,
	condition,
	onChange,
	items,
	itemsLoading,
	forItem,
}: ConditionFieldsProps) => {
	const negated = condition.type === 'NOT'
	const leaf = condition.type === 'NOT' ? condition.condition : condition
	const config = CONDITION_TYPES.find((t) => t.type === leaf.type)
	const setLeaf = (next: ConditionLeaf) =>
		onChange(negated ? { type: 'NOT', condition: next } : next)
	const selectedItem =
		leaf.type === 'HAS_ITEM' && !leaf.custom
			? items.find((d) => d._id === leaf.itemId)
			: undefined

	return (
		<>
			{/* A skill check can't be negated; a stored one can still be undone. */}
			{(leaf.type !== 'SKILL_CHECK' || negated) && (
				<CheckboxInput
					id={`${id}-not`}
					label='Not (passes when this is false)'
					checked={negated}
					onChange={(e) =>
						onChange(e.target.checked ? { type: 'NOT', condition: leaf } : leaf)
					}
				/>
			)}
			{leaf.type === 'SKILL_CHECK' && (
				<SkillCheckFields id={`${id}-skill`} draft={leaf} onChange={setLeaf} />
			)}
			{leaf.type === 'HAS_ITEM' &&
				!leaf.custom &&
				config?.fields.map((field) => {
					const fieldId = `${id}-${field.key}`
					if (field.input === 'item') {
						return (
							<ItemCombobox
								key={field.key}
								id={fieldId}
								label={field.label}
								items={items}
								isLoading={itemsLoading}
								selectedId={leaf.itemId}
								onSelect={(item) => setLeaf({ ...leaf, itemId: item._id })}
							/>
						)
					}
					// Hidden unless it matters; a stored amount other than 1 is
					// always shown.
					if (
						field.stackableOnly &&
						selectedItem?.maxQuantity === undefined &&
						leaf.amount === 1
					) {
						return null
					}
					return (
						<TextInput
							key={field.key}
							id={fieldId}
							label={field.label}
							type='number'
							inputWidth='sm'
							min={1}
							step={1}
							value={Number.isNaN(leaf.amount) ? '' : String(leaf.amount)}
							onChange={(e) =>
								setLeaf({
									...leaf,
									amount: parseNumberInput(e.target.value),
								})
							}
						/>
					)
				})}
			{leaf.type === 'FLAG_SET' && (
				<FlagFields id={`${id}-flag`} draft={leaf} onChange={setLeaf} />
			)}
			{leaf.type === 'NPC_IN_PARTY' && (
				<NpcSelect
					id={`${id}-npc`}
					selectedId={leaf.npcId}
					onSelect={(npcId) => setLeaf({ ...leaf, npcId })}
				/>
			)}
			{config?.customizable && !forItem && (
				<CheckboxInput
					id={`${id}-custom`}
					label='Set per placement (custom value)'
					checked={'custom' in leaf && !!leaf.custom}
					onChange={(e) =>
						// A custom skill check still names its skill on the def.
						setLeaf(
							e.target.checked
								? ({
										type: config.type,
										custom: true,
										...('skillId' in leaf && { skillId: leaf.skillId }),
									} as ConditionLeaf)
								: ({
										...config.blank(),
										...('skillId' in leaf && { skillId: leaf.skillId }),
									} as ConditionLeaf),
						)
					}
				/>
			)}
		</>
	)
}

// Fetches only when a condition asks for an NPC.
const NpcSelect = ({
	id,
	selectedId,
	onSelect,
}: {
	id: string
	selectedId: string
	onSelect: (npcId: string) => void
}) => {
	const { items: npcs, isLoading } = useCollection<Npc>('npcs', {
		sort: 'name',
	})
	return (
		<SelectDropdown
			id={id}
			label='NPC'
			placeholder={isLoading ? 'Loading...' : 'Choose an NPC'}
			options={npcs.map((n) => ({ value: n._id, label: n.name }))}
			selectedValue={selectedId}
			onSelect={(v) => v && onSelect(String(v))}
		/>
	)
}
