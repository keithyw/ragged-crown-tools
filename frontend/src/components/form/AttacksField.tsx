'use client'

import {
	Button,
	InputErrorMessage,
	SelectDropdown,
	TextInput,
} from '@/components'
import { DICE } from '@/lib/constants'
import type { Die } from '@/lib/types'
import { parseNumberInput } from '@/lib/utils'

// One attack as it is being typed: any part may be blank.
interface AttackDraft {
	name: string
	damage: { count?: number; die?: Die }
	range?: number
}

// One entry per attack, plus the list's own message ("Add an attack").
export type AttackErrors = Array<
	| {
			name?: { message?: string }
			damage?: { count?: { message?: string }; die?: unknown }
			range?: { message?: string }
	  }
	| undefined
> & { message?: string; root?: { message?: string } }

interface AttacksFieldProps {
	label: string
	value: AttackDraft[]
	onChange: (next: AttackDraft[]) => void
	errors?: AttackErrors
}

// A number from a box, or undefined when it is blank. The schema says what is
// wrong with a 0 or a fraction.
const optionalNumber = (raw: string) => {
	const n = parseNumberInput(raw)
	return Number.isNaN(n) ? undefined : n
}

// A monster's attacks (DATA-MODEL.md 28), in order: the first of a sort is the
// one used. Edits go straight to the list.
export const AttacksField = ({
	label,
	value,
	onChange,
	errors,
}: AttacksFieldProps) => {
	const update = (i: number, next: AttackDraft) =>
		onChange(value.map((a, j) => (j === i ? next : a)))

	const swap = (i: number, to: number) => {
		const next = [...value]
		;[next[i], next[to]] = [next[to], next[i]]
		onChange(next)
	}

	const listError = errors?.message ?? errors?.root?.message

	return (
		<fieldset className='mb-4 rounded border border-gray-300 p-4'>
			<legend className='px-2 text-sm font-bold text-gray-700'>{label}</legend>
			{value.map((attack, i) => {
				const id = `attack-${i}`
				const e = errors?.[i]
				const message =
					e?.name?.message ??
					e?.damage?.count?.message ??
					(e?.damage?.die ? 'Choose a die' : undefined) ??
					e?.range?.message
				return (
					<div key={i} className='mb-3 rounded border border-gray-200 p-3'>
						<div className='flex flex-wrap items-end gap-3'>
							<TextInput
								id={`${id}-name`}
								label='Name'
								inputWidth='md'
								value={attack.name}
								onChange={(ev) =>
									update(i, { ...attack, name: ev.target.value })
								}
							/>
							<TextInput
								id={`${id}-count`}
								label='Dice'
								type='number'
								inputWidth='xs'
								min={1}
								step={1}
								value={attack.damage.count ?? ''}
								onChange={(ev) =>
									update(i, {
										...attack,
										damage: {
											...attack.damage,
											count: optionalNumber(ev.target.value),
										},
									})
								}
							/>
							<SelectDropdown
								id={`${id}-die`}
								label='Die'
								placeholder='Choose a die'
								options={DICE.map((d) => ({ value: d, label: `d${d}` }))}
								selectedValue={attack.damage.die ?? ''}
								onSelect={(v) =>
									update(i, {
										...attack,
										damage: { ...attack.damage, die: Number(v) as Die },
									})
								}
							/>
							<TextInput
								id={`${id}-range`}
								label='Range in feet (blank = melee)'
								type='number'
								inputWidth='sm'
								min={10}
								step={10}
								value={attack.range ?? ''}
								onChange={(ev) =>
									update(i, {
										...attack,
										range: optionalNumber(ev.target.value),
									})
								}
							/>
						</div>
						<div className='flex gap-2'>
							<Button
								type='button'
								actionType='neutral'
								disabled={i === 0}
								onClick={() => swap(i, i - 1)}
							>
								Move up
							</Button>
							<Button
								type='button'
								actionType='neutral'
								disabled={i === value.length - 1}
								onClick={() => swap(i, i + 1)}
							>
								Move down
							</Button>
							<Button
								type='button'
								actionType='delete'
								onClick={() => onChange(value.filter((_, j) => j !== i))}
							>
								Remove
							</Button>
						</div>
						{message && <InputErrorMessage errorMessage={message} />}
					</div>
				)
			})}
			<Button
				type='button'
				actionType='neutral'
				onClick={() => onChange([...value, { name: '', damage: { count: 1 } }])}
			>
				Add attack
			</Button>
			{listError && <InputErrorMessage errorMessage={listError} />}
		</fieldset>
	)
}
