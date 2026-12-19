'use client'

import { useCollection } from '@/hooks'
import type { SpellEffectType } from '@/lib/types'
import { cn } from '@/lib/utils'

interface SpellEffectTypesPickerProps {
	label: string
	// Spell effect type _ids.
	value: string[]
	onChange: (next: string[]) => void
}

// Shows every spell effect type with its tags; click one to pick it and click
// again to remove it. There are few types, so no search is needed.
export const SpellEffectTypesPicker = ({
	label,
	value,
	onChange,
}: SpellEffectTypesPickerProps) => {
	const {
		items: types,
		isLoading,
		error,
	} = useCollection<SpellEffectType>('spell_effect_types', { sort: 'name' })
	const toggle = (_id: string) =>
		onChange(
			value.includes(_id) ? value.filter((x) => x !== _id) : [...value, _id],
		)
	// Picked ids whose type is gone: shown so they can still be removed.
	const missing = value.filter((_id) => !types.some((t) => t._id === _id))

	return (
		<div className='mb-4'>
			<p className='mb-2 block text-sm font-bold text-gray-700'>{label}</p>
			{isLoading ? (
				<p className='text-sm text-gray-500'>Loading...</p>
			) : error ? (
				<p className='text-sm text-red-600'>{error}</p>
			) : types.length === 0 && missing.length === 0 ? (
				<p className='text-sm text-gray-500'>
					No spell effect types yet. Create one first.
				</p>
			) : (
				<div className='flex flex-wrap gap-2'>
					{types.map((t) => (
						<button
							key={t._id}
							type='button'
							aria-pressed={value.includes(t._id)}
							title={t.description}
							onClick={() => toggle(t._id)}
							className={cn(
								'cursor-pointer rounded px-3 py-2 text-left ring-1 ring-gray-200 focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:outline-none',
								value.includes(t._id) && 'bg-blue-50 ring-2 ring-blue-500',
							)}
						>
							<span className='block text-sm text-gray-700'>{t.name}</span>
							{t.tags && (
								<span className='block text-xs text-gray-500'>
									{t.tags.join(', ')}
								</span>
							)}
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
