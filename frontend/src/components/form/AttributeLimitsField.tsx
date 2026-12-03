'use client'

import { InputErrorMessage } from '@/components'
import { ATTRIBUTES, RACE_STANDARD } from '@/lib/constants'
import type { Attribute, RaceAttribute } from '@/lib/types'
import { parseNumberInput } from '@/lib/utils'

type Value = Partial<Record<Attribute, RaceAttribute>>
type Part = keyof RaceAttribute

const PARTS: Part[] = ['base', 'min', 'max']

export type AttributeLimitErrors = Partial<
	Record<Attribute, Partial<Record<Part, { message?: string }>>>
>

interface AttributeLimitsFieldProps {
	label: string
	value: Value
	onChange: (next: Value) => void
	errors?: AttributeLimitErrors
}

// A race's base, minimum and maximum for each attribute (DATA-MODEL.md 15),
// one line per attribute, in a box of its own. The form starts at the standard
// (RACE_STANDARD); a blank box means the standard too.
export const AttributeLimitsField = ({
	label,
	value,
	onChange,
	errors,
}: AttributeLimitsFieldProps) => {
	const set = (attribute: Attribute, part: Part, n: number | undefined) => {
		const next = { ...value, [attribute]: { ...value[attribute], [part]: n } }
		onChange(next)
	}

	return (
		<fieldset className='mb-4 rounded border border-gray-300 p-4'>
			<legend className='px-2 text-lg font-semibold text-gray-800'>
				{label}
			</legend>
			{ATTRIBUTES.map((a) => (
				<div key={a.value} className='mb-3'>
					{/* Wraps when the window is narrow, so nothing overflows. */}
					<div className='flex flex-wrap items-center gap-x-3 gap-y-1'>
						<p className='w-32 shrink-0 text-sm font-bold text-gray-700'>
							{a.label}
						</p>
						{PARTS.map((part) => (
							<label
								key={part}
								className='flex items-center gap-1 text-sm text-gray-600'
							>
								{part}
								<input
									type='number'
									placeholder={String(RACE_STANDARD[part])}
									min={1}
									step={1}
									value={value[a.value]?.[part] ?? ''}
									onChange={(e) => {
										const n = parseNumberInput(e.target.value)
										set(a.value, part, Number.isNaN(n) ? undefined : n)
									}}
									className='focus:shadow-outline w-20 rounded border px-2 py-1 leading-tight text-gray-700 shadow focus:border-blue-500 focus:outline-none'
								/>
							</label>
						))}
					</div>
					{PARTS.map((part) => {
						const message = errors?.[a.value]?.[part]?.message
						return message ? (
							<InputErrorMessage
								key={part}
								errorMessage={`${a.label} ${part}: ${message}`}
							/>
						) : null
					})}
				</div>
			))}
		</fieldset>
	)
}
