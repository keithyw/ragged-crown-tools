'use client'

import { useCollection } from '@/hooks'
import { cn } from '@/lib/utils'

// What a record needs for its button.
interface PickableRecord {
	name: string
	description?: string
	tags?: string[]
}

interface RecordPickerProps {
	label: string
	collection: string // where the picked _ids live
	exclude?: string // an _id not to offer, such as the record being edited
	value: string[]
	onChange: (next: string[]) => void
}

// Shows every record of a collection with its tags; click one to pick it and
// click again to remove it. For short lists: there is no search.
export const RecordPicker = ({
	label,
	collection,
	exclude,
	value,
	onChange,
}: RecordPickerProps) => {
	const {
		items: allRecords,
		isLoading,
		error,
	} = useCollection<PickableRecord>(collection, { sort: 'name' })
	const records = allRecords.filter((r) => r._id !== exclude)
	const toggle = (_id: string) =>
		onChange(
			value.includes(_id) ? value.filter((x) => x !== _id) : [...value, _id],
		)
	// Picked ids whose record is gone: shown so they can still be removed.
	const missing = value.filter((_id) => !records.some((r) => r._id === _id))

	return (
		<div className='mb-4'>
			<p className='mb-2 block text-sm font-bold text-gray-700'>{label}</p>
			{isLoading ? (
				<p className='text-sm text-gray-500'>Loading...</p>
			) : error ? (
				<p className='text-sm text-red-600'>{error}</p>
			) : records.length === 0 && missing.length === 0 ? (
				<p className='text-sm text-gray-500'>None yet. Create one first.</p>
			) : (
				<div className='flex flex-wrap gap-2'>
					{records.map((r) => (
						<button
							key={r._id}
							type='button'
							aria-pressed={value.includes(r._id)}
							title={r.description}
							onClick={() => toggle(r._id)}
							className={cn(
								'cursor-pointer rounded px-3 py-2 text-left ring-1 ring-gray-200 focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:outline-none',
								value.includes(r._id) && 'bg-blue-50 ring-2 ring-blue-500',
							)}
						>
							<span className='block text-sm text-gray-700'>{r.name}</span>
							{r.tags && (
								<span className='block text-xs text-gray-500'>
									{r.tags.join(', ')}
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
