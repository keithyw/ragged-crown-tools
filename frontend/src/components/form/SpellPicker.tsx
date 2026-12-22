'use client'

import { useCollection } from '@/hooks'
import type { Spell } from '@/lib/types'
import { cn } from '@/lib/utils'

interface SpellPickerProps {
	label: string
	value: string[] // spells' _ids
	onChange: (next: string[]) => void
	prayersOnly?: boolean // offer only prayers (`isPrayer`)
}

// Shows each spell with its mana cost; click one to pick it and click again
// to remove it. For short lists: there is no search.
export const SpellPicker = ({
	label,
	value,
	onChange,
	prayersOnly = false,
}: SpellPickerProps) => {
	const {
		items: all,
		isLoading,
		error,
	} = useCollection<Spell>('spells', { sort: 'name' })
	const spells = prayersOnly ? all.filter((s) => s.isPrayer) : all
	const toggle = (_id: string) =>
		onChange(
			value.includes(_id) ? value.filter((x) => x !== _id) : [...value, _id],
		)
	// Picked ids that aren't offered (gone, or not a prayer): shown so they can
	// still be removed.
	const missing = value.filter((_id) => !spells.some((s) => s._id === _id))

	return (
		<div className='mb-4'>
			<p className='mb-2 block text-sm font-bold text-gray-700'>{label}</p>
			{isLoading ? (
				<p className='text-sm text-gray-500'>Loading...</p>
			) : error ? (
				<p className='text-sm text-red-600'>{error}</p>
			) : spells.length === 0 && missing.length === 0 ? (
				<p className='text-sm text-gray-500'>
					{prayersOnly ? 'No prayers yet.' : 'No spells yet.'} Create one first.
				</p>
			) : (
				<div className='flex flex-wrap gap-2'>
					{spells.map((s) => (
						<button
							key={s._id}
							type='button'
							aria-pressed={value.includes(s._id)}
							title={s.description}
							onClick={() => toggle(s._id)}
							className={cn(
								'cursor-pointer rounded px-3 py-2 text-left ring-1 ring-gray-200 focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:outline-none',
								value.includes(s._id) && 'bg-blue-50 ring-2 ring-blue-500',
							)}
						>
							<span className='block text-sm text-gray-700'>{s.name}</span>
							<span className='block text-xs text-gray-500'>
								{s.spCost} mana per level
							</span>
						</button>
					))}
					{missing.map((_id) => (
						<button
							key={_id}
							type='button'
							aria-pressed
							onClick={() => toggle(_id)}
							className='cursor-pointer rounded px-3 py-2 text-sm text-red-600 ring-2 ring-red-500'
						>
							(missing)
						</button>
					))}
				</div>
			)}
		</div>
	)
}
