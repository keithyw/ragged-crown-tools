'use client'

import { SelectDropdown } from '@/components'
import { useCollection } from '@/hooks'
import type { LootTable } from '@/lib/types'

interface LootTablePickerProps {
	id: string
	label: string
	value: string | undefined // a loot table's _id
	onChange: (tableId: string | undefined) => void
}

// Chooses a loot table (DATA-MODEL.md 10): a monster's individual treasure, or
// a placement's GIVE_LOOT. Loads the tables itself, so it can sit in a form
// field or the stack drawer without passing them down.
export const LootTablePicker = ({
	id,
	label,
	value,
	onChange,
}: LootTablePickerProps) => {
	const { items: tables, isLoading } = useCollection<LootTable>('loot_tables', {
		filter: { kind: 'loot' },
		sort: 'name',
	})
	const options = tables.map((t) => ({ value: t._id, label: t.name }))
	// A table that no longer exists still shows, so it can be cleared.
	if (value && !isLoading && !tables.some((t) => t._id === value)) {
		options.unshift({ value, label: '(missing table)' })
	}

	return (
		<SelectDropdown
			id={id}
			label={label}
			placeholder={isLoading ? 'Loading...' : 'None'}
			options={options}
			selectedValue={value ?? ''}
			onSelect={(v) => onChange(v ? String(v) : undefined)}
		/>
	)
}
