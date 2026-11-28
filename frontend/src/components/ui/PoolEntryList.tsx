'use client'

import { useMemo, useState } from 'react'
import { Control, useController } from 'react-hook-form'
import {
	Button,
	InputErrorMessage,
	ItemCombobox,
	QualifierPicker,
	SelectDropdown,
	TextInput,
} from '@/components'
import { useCollection, usePlaceableDefs } from '@/hooks'
import type { ItemPool, PoolEntry, Range } from '@/lib/types'
import {
	parseNumberInput,
	poolGraph,
	reaches,
	summarizeEntry,
} from '@/lib/utils'
import type { ItemPoolFormData } from '@/schemas'

interface PoolEntryListProps {
	control: Control<ItemPoolFormData>
	// The pool being edited; absent while creating, when nothing lists it yet.
	selfId?: string
}

// A typed whole number, or undefined for a blank or a fraction: the schema
// says what is missing.
const whole = (raw: string) => {
	const n = parseNumberInput(raw)
	return Number.isInteger(n) ? n : undefined
}

// Every message under a form error, however deeply nested.
export const errorMessages = (err: unknown): string[] => {
	if (!err || typeof err !== 'object') return []
	const own = 'message' in err && typeof err.message === 'string'
	return [
		...(own ? [err.message as string] : []),
		...Object.entries(err)
			.filter(([k]) => k !== 'message' && k !== 'ref' && k !== 'type')
			.flatMap(([, v]) => errorMessages(v)),
	]
}

// A list field's errors, each under its line's number ("Entry 2: ...").
export const listErrorLines = (err: unknown, what: string): string[] => {
	if (!err || typeof err !== 'object') return []
	return Object.entries(err).flatMap(([k, v]) =>
		/^\d+$/.test(k)
			? errorMessages(v).map((m) => `${what} ${Number(k) + 1}: ${m}`)
			: k === 'message' && typeof v === 'string'
				? [v]
				: k === 'root'
					? errorMessages(v)
					: [],
	)
}

// The entries of an item pool ([Currency 15]): a list, and one form for the
// chosen entry. With none chosen, an item or a pool can be added. A pool that
// would contain this one is never offered.
export const PoolEntryList = ({ control, selfId }: PoolEntryListProps) => {
	const { field, fieldState } = useController({ control, name: 'entries' })
	const entries = field.value as PoolEntry[]
	const [selected, setSelected] = useState<number | null>(null)
	const entry = selected === null ? undefined : entries[selected]

	const { defs, isLoading: itemsLoading } = usePlaceableDefs()
	const items = useMemo(
		() =>
			defs.filter(
				(d) => d.kind === 'item' || d.kind === 'weapon' || d.kind === 'armor',
			),
		[defs],
	)
	const { items: pools } = useCollection<ItemPool>('loot_tables', {
		filter: { kind: 'pool' },
		sort: 'name',
	})
	const poolOptions = useMemo(() => {
		const graph = poolGraph(pools)
		return pools
			.filter((p) => !selfId || !reaches(graph, p._id, selfId))
			.map((p) => ({ value: p._id, label: p.name }))
	}, [pools, selfId])

	const item = items.find((i) => i._id === entry?.itemId)
	const nameOf = (e: PoolEntry) =>
		e.itemId
			? (items.find((i) => i._id === e.itemId)?.name ??
				(itemsLoading ? '...' : '(missing)'))
			: `Pool: ${pools.find((p) => p._id === e.poolId)?.name ?? '...'}`

	// A property set to undefined is removed, so it isn't stored.
	const edit = (patch: Partial<PoolEntry>) => {
		if (!entry) return
		const merged: Record<string, unknown> = { ...entry, ...patch }
		for (const key of Object.keys(merged)) {
			if (merged[key] === undefined) delete merged[key]
		}
		field.onChange(
			entries.map((e, i) =>
				i === selected ? (merged as unknown as PoolEntry) : e,
			),
		)
	}

	// Either end may be blank while typing; both blank is no amount.
	const setAmount = (patch: Partial<Range>) => {
		const next = { ...entry?.amount, ...patch }
		edit({
			amount:
				next.min === undefined && next.max === undefined
					? undefined
					: (next as Range),
		})
	}

	const add = (e: PoolEntry) => {
		field.onChange([...entries, e])
		setSelected(entries.length)
	}

	return (
		<fieldset className='mb-4 rounded border border-gray-300 p-3'>
			<legend className='px-1 text-sm font-bold text-gray-700'>Entries</legend>
			{entries.length === 0 ? (
				<p className='mb-2 text-sm text-gray-500'>No entries yet.</p>
			) : (
				<div className='mb-2 flex flex-wrap gap-2'>
					{entries.map((e, i) => (
						<Button
							key={i}
							type='button'
							actionType={selected === i ? 'edit' : 'neutral'}
							onClick={() => setSelected(i)}
						>
							{summarizeEntry(e, nameOf)}
						</Button>
					))}
				</div>
			)}
			{entry ? (
				// Keyed so a half-typed search never carries over to another entry.
				<div key={selected}>
					{entry.itemId !== undefined ? (
						<>
							<ItemCombobox
								id='pool-entry-item'
								label='Item'
								items={items}
								isLoading={itemsLoading}
								selectedId={entry.itemId}
								// Qualifiers belong to the item they were set for, and a
								// single-quantity item has no amount.
								onSelect={(i) =>
									edit({
										itemId: i._id,
										amount:
											i.maxQuantity !== undefined ? entry.amount : undefined,
										qualifiers: undefined,
									})
								}
							/>
							{/* Only an item with a maxQuantity has an amount. A stored
							one is still shown. */}
							{(item?.maxQuantity !== undefined ||
								entry.amount !== undefined) && (
								<div className='flex items-end gap-3'>
									<TextInput
										id='pool-entry-amount-min'
										label='Amount from (blank = 1)'
										type='number'
										inputWidth='sm'
										min={1}
										step={1}
										value={entry.amount?.min ?? ''}
										onChange={(e) => setAmount({ min: whole(e.target.value) })}
									/>
									<TextInput
										id='pool-entry-amount-max'
										label='to'
										type='number'
										inputWidth='sm'
										min={1}
										step={1}
										value={entry.amount?.max ?? ''}
										onChange={(e) => setAmount({ max: whole(e.target.value) })}
									/>
								</div>
							)}
							<QualifierPicker
								id='pool-entry-qualifiers'
								def={item}
								value={entry.qualifiers}
								onChange={(qualifiers) => edit({ qualifiers })}
							/>
						</>
					) : (
						<SelectDropdown
							id='pool-entry-pool'
							label='Pool'
							options={poolOptions}
							selectedValue={entry.poolId ?? ''}
							onSelect={(v) => edit({ poolId: String(v) })}
						/>
					)}
					<TextInput
						id='pool-entry-weight'
						label='Weight (its odds are weight / total)'
						type='number'
						inputWidth='sm'
						min={1}
						step={1}
						value={entry.weight ?? ''}
						onChange={(e) => edit({ weight: whole(e.target.value) })}
					/>
					<div className='mb-4 flex gap-2'>
						<Button
							type='button'
							actionType='neutral'
							onClick={() => setSelected(null)}
						>
							Add another entry
						</Button>
						<Button
							type='button'
							actionType='delete'
							onClick={() => {
								field.onChange(entries.filter((_, i) => i !== selected))
								setSelected(null)
							}}
						>
							Remove entry
						</Button>
					</div>
				</div>
			) : (
				<div key={`new-${entries.length}`}>
					<ItemCombobox
						id='pool-entry-new-item'
						label='Add an item'
						items={items}
						isLoading={itemsLoading}
						selectedId=''
						onSelect={(i) => add({ itemId: i._id, weight: 1 })}
					/>
					<SelectDropdown
						id='pool-entry-new-pool'
						label='Or add a pool'
						placeholder='Choose a pool'
						options={poolOptions}
						selectedValue=''
						onSelect={(v) => v && add({ poolId: String(v), weight: 1 })}
					/>
				</div>
			)}
			{listErrorLines(fieldState.error, 'Entry').map((m, i) => (
				<InputErrorMessage key={i} errorMessage={m} />
			))}
		</fieldset>
	)
}
