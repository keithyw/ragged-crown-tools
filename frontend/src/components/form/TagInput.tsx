'use client'

import { useState } from 'react'
import {
	Combobox,
	ComboboxInput,
	ComboboxOption,
	ComboboxOptions,
} from '@headlessui/react'
import { XMarkIcon } from '@heroicons/react/20/solid'
import { Chip, TextInput } from '@/components'
import { useCollection } from '@/hooks'
import type { Tag } from '@/lib/types'
import { tagValueSchema } from '@/schemas'

interface TagInputProps {
	id: string
	label: string
	value: string[]
	onChange: (next: string[]) => void
}

// Picks a def's or sprite's tags (DATA-MODEL.md 1.7). Typing suggests the tags
// that exist; a value that isn't one yet is offered as new, and is created when
// the form saves (taggedService).
export const TagInput = ({ id, label, value, onChange }: TagInputProps) => {
	const { items, isLoading } = useCollection<Tag>('tags', { sort: 'tag' })
	const [query, setQuery] = useState('')
	// The form the tag will be stored in, so "Undead " finds "undead".
	const needle = tagValueSchema.safeParse(query).data ?? ''

	const known = items.map((t) => t.tag)
	const matches = known.filter((t) => t.includes(needle) && !value.includes(t))
	// The exact match goes first, so Enter picks it.
	matches.sort((a, b) => Number(b === needle) - Number(a === needle))
	// Not while loading: the tag may exist.
	const isNew =
		!isLoading &&
		needle !== '' &&
		!known.includes(needle) &&
		!value.includes(needle)

	const add = (tag: string) => {
		onChange([...value, tag])
		setQuery('')
	}

	return (
		// Enter picks a suggestion; it must never submit the form.
		<div
			className='mb-4'
			onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()}
		>
			<Combobox<string | null>
				value={null}
				onChange={(tag) => tag && add(tag)}
				onClose={() => setQuery('')}
			>
				<ComboboxInput
					as={TextInput}
					id={id}
					label={label}
					placeholder='Type to find or add a tag'
					autoComplete='off'
					value={query}
					onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
						setQuery(e.target.value)
					}
				/>
				<ComboboxOptions
					anchor='bottom start'
					className='z-50 max-h-60 w-(--input-width) overflow-auto rounded-md border border-gray-300 bg-white shadow-lg [--anchor-gap:4px] empty:hidden'
				>
					{matches.map((tag) => (
						<ComboboxOption
							key={tag}
							value={tag}
							className='cursor-pointer px-4 py-2 text-gray-700 data-focus:bg-blue-100'
						>
							{tag}
						</ComboboxOption>
					))}
					{isNew && (
						<ComboboxOption
							value={needle}
							className='cursor-pointer px-4 py-2 text-gray-700 data-focus:bg-blue-100'
						>
							New tag: <strong>{needle}</strong>
						</ComboboxOption>
					)}
				</ComboboxOptions>
			</Combobox>
			{value.length > 0 && (
				<ul className='flex flex-wrap gap-2'>
					{value.map((tag) => (
						<li key={tag}>
							<Chip chipType='primary' className='gap-1'>
								{tag}
								<button
									type='button'
									aria-label={`Remove ${tag}`}
									onClick={() => onChange(value.filter((t) => t !== tag))}
									className='cursor-pointer rounded-full hover:bg-blue-200'
								>
									<XMarkIcon className='h-4 w-4' />
								</button>
							</Chip>
						</li>
					))}
				</ul>
			)}
		</div>
	)
}
