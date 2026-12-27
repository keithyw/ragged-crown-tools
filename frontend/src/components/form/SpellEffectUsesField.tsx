'use client'

import { Button, SelectDropdown, TextInput } from '@/components'
import { useCollection } from '@/hooks'
import { DICE } from '@/lib/constants'
import type { Die, SpellAmount, SpellEffect, SpellEffectUse } from '@/lib/types'
import { parseNumberInput } from '@/lib/utils'

interface SpellEffectUsesFieldProps {
	label: string
	value: SpellEffectUse[]
	onChange: (next: SpellEffectUse[]) => void
}

const DEFAULT_DIE: Die = 6

// A number from a box, or undefined when it is blank or not a whole number.
const whole = (raw: string) => {
	const n = parseNumberInput(raw)
	return Number.isInteger(n) ? n : undefined
}

// A spell's effects (DATA-MODEL.md 23): each with the amount it does for the
// caster's level. All blank means the effect has no amount. Edits go straight
// to the list.
export const SpellEffectUsesField = ({
	label,
	value,
	onChange,
}: SpellEffectUsesFieldProps) => {
	const {
		items: effects,
		isLoading,
		error,
	} = useCollection<SpellEffect>('spell_effects', { sort: 'name' })

	const update = (i: number, next: SpellEffectUse) =>
		onChange(value.map((u, j) => (j === i ? next : u)))

	// Dropping a property set to undefined keeps blanks out of the data.
	const setAmount = (i: number, patch: Partial<SpellAmount>) => {
		const use = value[i]
		const merged = { ...use.amount, ...patch } as Record<string, unknown>
		for (const key of Object.keys(merged)) {
			if (merged[key] === undefined || merged[key] === false) {
				delete merged[key]
			}
		}
		update(i, {
			effectId: use.effectId,
			...(Object.keys(merged).length > 0 && {
				amount: merged as unknown as SpellAmount,
			}),
		})
	}

	const free = effects.filter((e) => !value.some((u) => u.effectId === e._id))

	return (
		<fieldset className='mb-4 rounded border border-gray-300 p-4'>
			<legend className='px-2 text-lg font-semibold text-gray-800'>
				{label}
			</legend>
			{value.map((use, i) => {
				const effect = effects.find((e) => e._id === use.effectId)
				const amount = use.amount
				const id = `spell-effect-${use.effectId}`
				return (
					<div
						key={use.effectId}
						className='mb-4 rounded border border-gray-200 p-3'
					>
						<p
							title={effect?.description}
							className='mb-2 text-sm font-bold text-gray-800'
						>
							{effect?.name ?? (isLoading ? '...' : '(missing effect)')}
						</p>
						<div className='flex flex-wrap items-end gap-3'>
							<TextInput
								id={`${id}-count`}
								label='Dice (blank = none)'
								type='number'
								inputWidth='sm'
								min={1}
								step={1}
								value={amount?.base?.count ?? ''}
								onChange={(e) => {
									const count = whole(e.target.value)
									setAmount(i, {
										base:
											count === undefined
												? undefined
												: { count, die: amount?.base?.die ?? DEFAULT_DIE },
									})
								}}
							/>
							{amount?.base && (
								<SelectDropdown
									id={`${id}-die`}
									label='Die'
									options={DICE.map((d) => ({ value: d, label: `d${d}` }))}
									selectedValue={amount.base.die}
									onSelect={(v) =>
										setAmount(i, {
											base: {
												count: amount.base!.count,
												die: Number(v) as Die,
											},
										})
									}
								/>
							)}
							<TextInput
								id={`${id}-bonus`}
								label='Plus (blank = 0)'
								type='number'
								inputWidth='sm'
								step={1}
								value={amount?.bonus ?? ''}
								onChange={(e) => setAmount(i, { bonus: whole(e.target.value) })}
							/>
							<TextInput
								id={`${id}-per-level`}
								label='Per level'
								type='number'
								inputWidth='sm'
								min={0}
								step={1}
								value={amount?.perLevel ?? ''}
								onChange={(e) =>
									setAmount(i, { perLevel: whole(e.target.value) })
								}
							/>
							<TextInput
								id={`${id}-every-levels`}
								label='+1 every N levels'
								type='number'
								inputWidth='sm'
								min={1}
								step={1}
								value={amount?.everyLevels ?? ''}
								onChange={(e) =>
									setAmount(i, { everyLevels: whole(e.target.value) })
								}
							/>
							{amount && (
								<div className='mb-4'>
									<label
										htmlFor={`${id}-times`}
										className='mb-2 block text-sm font-bold text-gray-700'
									>
										x level
									</label>
									<input
										id={`${id}-times`}
										type='checkbox'
										checked={!!amount.timesLevel}
										onChange={(e) =>
											setAmount(i, { timesLevel: e.target.checked })
										}
										className='form-checkbox h-5 w-5 text-blue-600'
									/>
								</div>
							)}
						</div>
						<Button
							type='button'
							actionType='delete'
							onClick={() => onChange(value.filter((_, j) => j !== i))}
						>
							Remove effect
						</Button>
					</div>
				)
			})}
			{value.length === 0 && (
				<p className='mb-2 text-sm text-gray-500'>No effects yet.</p>
			)}
			{error ? (
				<p className='text-sm text-red-600'>{error}</p>
			) : effects.length === 0 && !isLoading ? (
				<p className='text-sm text-gray-500'>
					No spell effects yet. Create one first.
				</p>
			) : (
				<SelectDropdown
					// A new key clears the choice after each add.
					key={`add-${value.length}`}
					id='spell-effect-add'
					label='Add an effect'
					placeholder={isLoading ? 'Loading...' : 'Choose an effect'}
					options={free.map((e) => ({ value: e._id, label: e.name }))}
					selectedValue={null}
					onSelect={(v) => {
						if (v) onChange([...value, { effectId: String(v) }])
					}}
				/>
			)}
		</fieldset>
	)
}
