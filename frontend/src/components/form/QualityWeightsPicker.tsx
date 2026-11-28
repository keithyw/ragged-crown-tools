'use client'

import { TextInput } from '@/components'
import { QUALITIES } from '@/lib/constants'
import type { Quality } from '@/lib/types'
import { parseNumberInput } from '@/lib/utils'

type Weights = Partial<Record<Quality, number>>

interface QualityWeightsPickerProps {
	label: string
	value: Weights
	onChange: (next: Weights) => void
}

// How often each quality comes up when the zone rolls a weapon or armor
// (DATA-MODEL.md 10): one weight per quality. All blank means the game's
// standard odds; once any is set, a blank one is never rolled.
export const QualityWeightsPicker = ({
	label,
	value,
	onChange,
}: QualityWeightsPickerProps) => (
	<div className='mb-4'>
		<p className='mb-2 block text-sm font-bold text-gray-700'>{label}</p>
		<div className='flex flex-wrap gap-x-3'>
			{QUALITIES.map((q) => (
				<TextInput
					key={q}
					id={`quality-weight-${q}`}
					label={q.charAt(0).toUpperCase() + q.slice(1)}
					type='number'
					inputWidth='sm'
					min={0}
					step={1}
					value={value[q] ?? ''}
					onChange={(e) => {
						const n = parseNumberInput(e.target.value)
						// The schema says what is wrong with a fraction or a negative.
						const next = { ...value }
						if (Number.isNaN(n)) delete next[q]
						else next[q] = n
						onChange(next)
					}}
				/>
			))}
		</div>
	</div>
)
