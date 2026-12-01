'use client'

import { useState } from 'react'
import { CheckIcon } from '@heroicons/react/20/solid'
import { SelectDropdown, SlideOverDrawer, TileGlyph } from '@/components'
import type { Glyph, Kind } from '@/lib/types'
import { cn } from '@/lib/utils'

// What a tile needs to draw, name and filter a def, whatever its kind.
export interface ListedDef {
	_id: string
	id?: string
	kind: Kind
	name: string
	glyph: Glyph
	spriteId?: string
	tags?: string[]
}

// No filter. Not a word, so no tag or kind can collide with it.
const ALL = '*'

// Only a list that mixes kinds (items, weapons and armor) offers a kind filter.
const KIND_LABELS: Partial<Record<Kind, string>> = {
	item: 'Items',
	weapon: 'Weapons',
	armor: 'Armor',
}

interface DefPickerDrawerProps {
	title: string
	isOpen: boolean
	onClose: () => void
	defs: ListedDef[] // everything that can be picked
	kinds: Kind[]
	// Checked def _ids.
	value: string[]
	onChange: (next: string[]) => void
}

// Picks defs for a list (a theme's, DATA-MODEL.md 2.6): click to check or
// uncheck. A change goes straight into the form; nothing is saved until it is.
export const DefPickerDrawer = ({
	title,
	isOpen,
	onClose,
	defs,
	kinds,
	value,
	onChange,
}: DefPickerDrawerProps) => {
	const [kind, setKind] = useState(ALL)
	const [tag, setTag] = useState(ALL)
	const chosen = new Set(value)
	const toggle = (_id: string) =>
		onChange(chosen.has(_id) ? value.filter((x) => x !== _id) : [...value, _id])

	const ofKind = defs.filter((d) => kind === ALL || d.kind === kind)
	// Only tags something here has, so a choice never starts out empty. The
	// current one stays offered if changing the kind leaves nothing with it.
	const tags = [
		...new Set([
			...ofKind.flatMap((d) => d.tags ?? []),
			...(tag === ALL ? [] : [tag]),
		]),
	].sort()
	const shown = ofKind
		.filter((d) => tag === ALL || d.tags?.includes(tag))
		.sort((a, b) => a.name.localeCompare(b.name))

	return (
		<SlideOverDrawer title={title} isOpen={isOpen} onClose={onClose} size='lg'>
			{kinds.length > 1 && (
				<SelectDropdown
					id='def-picker-kind'
					label='Kind'
					options={[
						{ value: ALL, label: 'All' },
						...kinds.map((k) => ({ value: k, label: KIND_LABELS[k] ?? k })),
					]}
					selectedValue={kind}
					onSelect={(v) => setKind(String(v ?? ALL))}
				/>
			)}
			<SelectDropdown
				id='def-picker-tag'
				label='Tag'
				options={[
					{ value: ALL, label: 'All' },
					...tags.map((t) => ({ value: t, label: t })),
				]}
				selectedValue={tag}
				onSelect={(v) => setTag(String(v ?? ALL))}
			/>
			<p className='mb-2 text-sm text-gray-500'>
				{shown.length} shown, {value.length} checked
			</p>
			{shown.length === 0 ? (
				<p className='text-sm text-gray-500'>Nothing matches.</p>
			) : (
				<div className='flex flex-wrap gap-2'>
					{shown.map((d) => (
						<button
							key={d._id}
							type='button'
							aria-pressed={chosen.has(d._id)}
							onClick={() => toggle(d._id)}
							title={d.id ? `${d.name} (${d.id})` : d.name}
							className={cn(
								'relative flex w-24 cursor-pointer flex-col items-center gap-1 rounded p-2 focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:outline-none',
								chosen.has(d._id) && 'ring-2 ring-blue-500',
							)}
						>
							<TileGlyph tile={d} />
							{chosen.has(d._id) && (
								<span className='absolute top-1 right-1 rounded-full bg-blue-500 p-0.5 text-white'>
									<CheckIcon className='h-4 w-4' />
								</span>
							)}
							<span className='max-w-full truncate text-sm text-gray-500'>
								{d.name}
							</span>
						</button>
					))}
				</div>
			)}
		</SlideOverDrawer>
	)
}
