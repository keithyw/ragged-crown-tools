'use client'

import type { OptionType } from '@/lib/types'
import { cn } from '@/lib/utils'

interface MultiSelectInputProps {
	label: string
	options: OptionType[]
	value: OptionType['value'][]
	onChange: (next: OptionType['value'][]) => void
}

// Picks any number from a short fixed list: click an option to pick it and
// click again to remove it.
export const MultiSelectInput = ({
	label,
	options,
	value,
	onChange,
}: MultiSelectInputProps) => (
	<div className='mb-4'>
		<p className='mb-2 block text-sm font-bold text-gray-700'>{label}</p>
		<div className='flex flex-wrap gap-2'>
			{options.map((o) => {
				const isPicked = value.includes(o.value)
				return (
					<button
						key={o.value}
						type='button'
						aria-pressed={isPicked}
						onClick={() =>
							onChange(
								isPicked
									? value.filter((v) => v !== o.value)
									: [...value, o.value],
							)
						}
						className={cn(
							'cursor-pointer rounded px-3 py-2 text-sm text-gray-700 ring-1 ring-gray-200 focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:outline-none',
							isPicked && 'bg-blue-50 ring-2 ring-blue-500',
						)}
					>
						{o.label}
					</button>
				)
			})}
		</div>
	</div>
)
