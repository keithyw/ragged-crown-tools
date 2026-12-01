'use client'

import { XMarkIcon } from '@heroicons/react/20/solid'
import { TileGlyph } from '@/components'
import { useCollection } from '@/hooks'
import type { Glyph } from '@/lib/types'

// What a tile needs to draw and name a def, whatever its kind.
type ListedDef = { name: string; glyph: Glyph; spriteId?: string }

interface DefListFieldProps {
	label: string
	collection: string // where the listed _ids live
	// Def _ids.
	value: string[]
	onChange: (next: string[]) => void
}

// A list of defs (a theme's, DATA-MODEL.md 2.6), each drawn with its sprite or
// glyph and removable. Adding is not here yet ([Tools: Zone Specs 11]).
export const DefListField = ({
	label,
	collection,
	value,
	onChange,
}: DefListFieldProps) => {
	const { items: defs, isLoading, error } = useCollection<ListedDef>(collection)

	return (
		<div className='mb-4'>
			<p className='mb-2 block text-sm font-bold text-gray-700'>
				{label} ({value.length})
			</p>
			{value.length === 0 ? (
				<p className='text-sm text-gray-500'>None.</p>
			) : isLoading ? (
				<p className='text-sm text-gray-500'>Loading...</p>
			) : error ? (
				<p className='text-sm text-red-600'>{error}</p>
			) : (
				<ul className='flex flex-wrap gap-2'>
					{value.map((_id) => {
						// A def that no longer exists still shows, so it can be removed.
						const def = defs.find((d) => d._id === _id)
						const name = def?.name ?? '(missing)'
						return (
							<li
								key={_id}
								className='relative flex w-24 flex-col items-center gap-1 rounded p-2 ring-1 ring-gray-200'
							>
								<TileGlyph tile={def} />
								<span
									className='max-w-full truncate text-sm text-gray-500'
									title={name}
								>
									{name}
								</span>
								<button
									type='button'
									aria-label={`Remove ${name}`}
									onClick={() => onChange(value.filter((x) => x !== _id))}
									className='absolute top-1 right-1 cursor-pointer rounded-full bg-gray-200 p-0.5 text-gray-700 hover:bg-red-500 hover:text-white'
								>
									<XMarkIcon className='h-4 w-4' />
								</button>
							</li>
						)
					})}
				</ul>
			)}
		</div>
	)
}
