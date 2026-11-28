'use client'

import { useState } from 'react'
import { Control, useController } from 'react-hook-form'
import {
	Button,
	InputErrorMessage,
	listErrorLines,
	SelectDropdown,
	TextInput,
} from '@/components'
import { useCollection } from '@/hooks'
import type { ItemPool, LootDraw, Range } from '@/lib/types'
import { parseNumberInput, summarizeDraw } from '@/lib/utils'
import type { LootTableFormData } from '@/schemas'

// A typed whole number, or undefined for a blank or a fraction: the schema
// says what is missing.
const whole = (raw: string) => {
	const n = parseNumberInput(raw)
	return Number.isInteger(n) ? n : undefined
}

// The draws of a loot table ([Currency 15]): a list, and one form for the
// chosen draw. With none chosen, a pool can be added.
export const LootDrawList = ({
	control,
}: {
	control: Control<LootTableFormData>
}) => {
	const { field, fieldState } = useController({ control, name: 'draws' })
	const draws = (field.value ?? []) as LootDraw[]
	const [selected, setSelected] = useState<number | null>(null)
	const draw = selected === null ? undefined : draws[selected]

	const { items: pools, isLoading } = useCollection<ItemPool>('loot_tables', {
		filter: { kind: 'pool' },
		sort: 'name',
	})
	const options = pools.map((p) => ({ value: p._id, label: p.name }))
	const poolName = (id: string) =>
		pools.find((p) => p._id === id)?.name ?? (isLoading ? '...' : '(missing)')

	// A property set to undefined is removed, so it isn't stored.
	const edit = (patch: Partial<LootDraw>) => {
		if (!draw) return
		const merged: Record<string, unknown> = { ...draw, ...patch }
		for (const key of Object.keys(merged)) {
			if (merged[key] === undefined) delete merged[key]
		}
		field.onChange(
			draws.map((d, i) =>
				i === selected ? (merged as unknown as LootDraw) : d,
			),
		)
	}

	// Either end may be blank while typing; the schema says it's missing.
	const setCount = (patch: Partial<Range>) =>
		edit({ count: { ...draw?.count, ...patch } as Range })

	return (
		<fieldset className='mb-4 rounded border border-gray-300 p-3'>
			<legend className='px-1 text-sm font-bold text-gray-700'>
				Draws from pools
			</legend>
			{draws.length === 0 ? (
				<p className='mb-2 text-sm text-gray-500'>No draws yet.</p>
			) : (
				<div className='mb-2 flex flex-wrap gap-2'>
					{draws.map((d, i) => (
						<Button
							key={i}
							type='button'
							actionType={selected === i ? 'edit' : 'neutral'}
							onClick={() => setSelected(i)}
						>
							{summarizeDraw(d, poolName)}
						</Button>
					))}
				</div>
			)}
			{draw ? (
				<div key={selected}>
					<SelectDropdown
						id='loot-draw-pool'
						label='Pool'
						options={options}
						selectedValue={draw.poolId}
						onSelect={(v) => v && edit({ poolId: String(v) })}
					/>
					<TextInput
						id='loot-draw-chance'
						label='Chance % (blank = always)'
						type='number'
						inputWidth='sm'
						min={0}
						max={100}
						step={1}
						value={draw.chance ?? ''}
						onChange={(e) => edit({ chance: whole(e.target.value) })}
					/>
					<div className='flex items-end gap-3'>
						<TextInput
							id='loot-draw-count-min'
							label='Picks from'
							type='number'
							inputWidth='sm'
							min={1}
							step={1}
							value={draw.count?.min ?? ''}
							onChange={(e) => setCount({ min: whole(e.target.value) })}
						/>
						<TextInput
							id='loot-draw-count-max'
							label='to'
							type='number'
							inputWidth='sm'
							min={1}
							step={1}
							value={draw.count?.max ?? ''}
							onChange={(e) => setCount({ max: whole(e.target.value) })}
						/>
					</div>
					<div className='mb-4 flex gap-2'>
						<Button
							type='button'
							actionType='neutral'
							onClick={() => setSelected(null)}
						>
							Add another draw
						</Button>
						<Button
							type='button'
							actionType='delete'
							onClick={() => {
								field.onChange(draws.filter((_, i) => i !== selected))
								setSelected(null)
							}}
						>
							Remove draw
						</Button>
					</div>
				</div>
			) : (
				<SelectDropdown
					key={`new-${draws.length}`}
					id='loot-draw-new'
					label='Add a draw'
					placeholder='Choose a pool'
					options={options}
					selectedValue=''
					onSelect={(v) => {
						if (!v) return
						field.onChange([
							...draws,
							{ poolId: String(v), count: { min: 1, max: 1 } },
						])
						setSelected(draws.length)
					}}
				/>
			)}
			{listErrorLines(fieldState.error, 'Draw').map((m, i) => (
				<InputErrorMessage key={i} errorMessage={m} />
			))}
		</fieldset>
	)
}
