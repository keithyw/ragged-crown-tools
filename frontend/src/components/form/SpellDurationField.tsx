'use client'

import { SelectDropdown, TextInput } from '@/components'
import type { SpellDuration } from '@/lib/types'
import { parseNumberInput } from '@/lib/utils'

interface SpellDurationFieldProps {
	label: string
	value: SpellDuration | undefined
	onChange: (next: SpellDuration | undefined) => void
}

const INSTANT = 'instant'
const COMBAT = 'combat'
const MINUTES = 'minutes'

// How long a spell lasts (DATA-MODEL.md 23): instant, a number of minutes (a
// combat round is one), or the whole fight.
export const SpellDurationField = ({
	label,
	value,
	onChange,
}: SpellDurationFieldProps) => {
	const mode =
		value === undefined ? INSTANT : value === COMBAT ? COMBAT : MINUTES
	return (
		<div className='flex flex-wrap items-end gap-3'>
			<SelectDropdown
				id='spell-duration'
				label={label}
				options={[
					{ value: INSTANT, label: 'Instant' },
					{ value: MINUTES, label: 'Minutes' },
					{ value: COMBAT, label: 'The whole combat' },
				]}
				selectedValue={mode}
				onSelect={(v) =>
					onChange(v === COMBAT ? COMBAT : v === MINUTES ? 1 : undefined)
				}
			/>
			{typeof value === 'number' && (
				<TextInput
					id='spell-duration-minutes'
					label='Minutes'
					type='number'
					inputWidth='sm'
					min={1}
					step={1}
					value={value}
					onChange={(e) => {
						const n = parseNumberInput(e.target.value)
						onChange(Number.isInteger(n) && n >= 1 ? n : 1)
					}}
				/>
			)}
		</div>
	)
}
