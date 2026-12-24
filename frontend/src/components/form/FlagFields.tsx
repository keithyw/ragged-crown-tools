'use client'

import type { FlagType, FlagValue } from '@/lib/types'
import { parseNumberInput } from '@/lib/utils'
import { SelectDropdown } from './SelectDropdown'
import { TextInput } from './TextInput'

const FLAG_TYPES: { value: FlagType; label: string }[] = [
	{ value: 'ZONE', label: 'Zone' },
	{ value: 'GLOBAL', label: 'Global' },
]

const VALUE_TYPES = [
	{ value: 'boolean', label: 'Boolean' },
	{ value: 'number', label: 'Number' },
	{ value: 'string', label: 'Text' },
]

// What a value of each type starts as when its type is picked.
const BLANK_VALUES: Record<string, FlagValue> = {
	boolean: true,
	number: NaN,
	string: '',
}

const BOOLEANS = [
	{ value: 'true', label: 'True' },
	{ value: 'false', label: 'False' },
]

export interface FlagDraft {
	flag: string
	flagType?: FlagType // absent = ZONE, which is never stored
	value?: FlagValue // absent = true, which is never stored
}

interface FlagFieldsProps<T extends FlagDraft> {
	id: string
	draft: T // the SET_FLAG action or flag condition being edited
	withValue?: boolean // only SET_FLAG has one
	onChange: (next: T) => void
}

export const FlagFields = <T extends FlagDraft>({
	id,
	draft,
	withValue,
	onChange,
}: FlagFieldsProps<T>) => {
	const value = draft.value ?? true

	const setFlagType = (flagType: FlagType) => {
		const next: T = { ...draft, flagType }
		if (flagType === 'ZONE') delete next.flagType
		onChange(next)
	}

	const setValue = (v: FlagValue) => {
		const next: T = { ...draft, value: v }
		if (v === true) delete next.value
		onChange(next)
	}

	return (
		<>
			<SelectDropdown
				id={`${id}-type`}
				label='Flag type'
				options={FLAG_TYPES}
				selectedValue={draft.flagType ?? 'ZONE'}
				onSelect={(v) => v && setFlagType(v as FlagType)}
			/>
			<TextInput
				id={`${id}-name`}
				label='Flag'
				placeholder={
					draft.flagType === 'GLOBAL' ? 'recruitsTrusted' : 'unlocked'
				}
				value={draft.flag}
				onChange={(e) => onChange({ ...draft, flag: e.target.value })}
			/>
			{withValue && (
				<>
					<SelectDropdown
						id={`${id}-value-type`}
						label='Value type'
						options={VALUE_TYPES}
						selectedValue={typeof value}
						onSelect={(v) =>
							v && v !== typeof value && setValue(BLANK_VALUES[String(v)])
						}
					/>
					{typeof value === 'boolean' ? (
						<SelectDropdown
							id={`${id}-value`}
							label='Value'
							options={BOOLEANS}
							selectedValue={String(value)}
							onSelect={(v) => v && setValue(v === 'true')}
						/>
					) : (
						<TextInput
							id={`${id}-value`}
							label='Value'
							type={typeof value === 'number' ? 'number' : 'text'}
							value={Number.isNaN(value) ? '' : String(value)}
							onChange={(e) =>
								setValue(
									typeof value === 'number'
										? parseNumberInput(e.target.value)
										: e.target.value,
								)
							}
						/>
					)}
				</>
			)}
		</>
	)
}
