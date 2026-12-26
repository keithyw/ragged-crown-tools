'use client'

import { useState } from 'react'
import {
	Button,
	ItemCombobox,
	QualifierPicker,
	SelectDropdown,
	TextInput,
} from '@/components'
import { usePlaceableDefs, type PlaceableDef } from '@/hooks'
import { slotLabel, slotsFor } from '@/lib/constants'
import type { EquipmentSlot, NpcGear } from '@/lib/types'
import { parseNumberInput } from '@/lib/utils'

interface GearFieldProps {
	label: string
	value: NpcGear[]
	onChange: (next: NpcGear[]) => void
}

const NOT_EQUIPPED = 'none'

const slotsOf = (def: PlaceableDef | undefined) =>
	def
		? slotsFor({
				kind: def.kind,
				type: def.gearType,
				light: def.hasLight,
				ammoType: def.ammoType,
			})
		: []

// An NPC's inventory (DATA-MODEL.md 22): a list, and one form for the chosen
// entry, as in the give editor. With none chosen the form adds an item. Edits
// go straight to the list.
export const GearField = ({ label, value, onChange }: GearFieldProps) => {
	const { defs, isLoading } = usePlaceableDefs()
	const items = defs.filter((d) => d.kind !== 'object')
	const [selected, setSelected] = useState<number | null>(null)
	const entry = selected === null ? undefined : value[selected]
	const item = items.find((i) => i._id === entry?.itemId)

	// A property set to undefined is removed, so it isn't stored.
	const edit = (patch: Partial<NpcGear>) => {
		if (!entry) return
		const merged: Record<string, unknown> = { ...entry, ...patch }
		for (const key of Object.keys(merged)) {
			if (merged[key] === undefined) delete merged[key]
		}
		onChange(
			value.map((e, i) =>
				i === selected ? (merged as unknown as NpcGear) : e,
			),
		)
	}

	const describe = (g: NpcGear) => {
		const name =
			items.find((i) => i._id === g.itemId)?.name ??
			(isLoading ? '...' : '(missing)')
		const parts = [
			g.qualifiers?.quality,
			g.qualifiers?.material,
			name,
			g.quantity ? `x${g.quantity}` : undefined,
		]
		const text = parts.filter(Boolean).join(' ')
		return g.slot ? `${text} (${slotLabel(g.slot)})` : text
	}

	// Slots this entry could take: what the item allows, less those taken by
	// another entry. Its own slot stays offered.
	const taken = new Set(
		value.filter((_, i) => i !== selected).map((g) => g.slot),
	)
	const freeSlots = slotsOf(item).filter((s) => !taken.has(s))

	return (
		<fieldset className='mb-4 rounded border border-gray-300 p-4'>
			<legend className='px-2 text-lg font-semibold text-gray-800'>
				{label}
			</legend>
			{value.length === 0 ? (
				<p className='mb-2 text-sm text-gray-500'>Carries nothing yet.</p>
			) : (
				<div className='mb-2 flex flex-wrap gap-2'>
					{value.map((g, i) => (
						<Button
							key={g.uid}
							type='button'
							actionType={selected === i ? 'edit' : 'neutral'}
							onClick={() => setSelected(i)}
						>
							{describe(g)}
						</Button>
					))}
				</div>
			)}
			{entry ? (
				// Keyed so a half-typed search never carries over to another entry.
				<div key={entry.uid}>
					<ItemCombobox
						id={`gear-${entry.uid}-item`}
						label='Item'
						items={items}
						isLoading={isLoading}
						selectedId={entry.itemId}
						// Quantity, qualifiers and slot belong to the item they were
						// set for.
						onSelect={(i) =>
							edit({
								itemId: i._id,
								quantity: undefined,
								qualifiers: undefined,
								slot: undefined,
							})
						}
					/>
					{/* Only an item with a maxQuantity has a quantity. A stored one is
					still shown. */}
					{(item?.maxQuantity !== undefined ||
						entry.quantity !== undefined) && (
						<TextInput
							id={`gear-${entry.uid}-quantity`}
							label={`Quantity (blank = 1${item?.maxQuantity ? `, up to ${item.maxQuantity}` : ''})`}
							type='number'
							inputWidth='sm'
							min={1}
							max={item?.maxQuantity}
							step={1}
							value={entry.quantity ?? ''}
							onChange={(e) => {
								const n = parseNumberInput(e.target.value)
								edit({
									quantity: Number.isInteger(n) && n >= 1 ? n : undefined,
								})
							}}
						/>
					)}
					<QualifierPicker
						id={`gear-${entry.uid}-qualifiers`}
						def={item}
						value={entry.qualifiers}
						onChange={(qualifiers) => edit({ qualifiers })}
					/>
					{(freeSlots.length > 0 || entry.slot) && (
						<SelectDropdown
							id={`gear-${entry.uid}-slot`}
							label='Equipped'
							options={[
								{ value: NOT_EQUIPPED, label: 'Not equipped' },
								...[
									...new Set([
										...freeSlots,
										...(entry.slot ? [entry.slot] : []),
									]),
								].map((s) => ({ value: s, label: slotLabel(s) })),
							]}
							selectedValue={entry.slot ?? NOT_EQUIPPED}
							onSelect={(v) =>
								edit({
									slot:
										v === NOT_EQUIPPED || !v ? undefined : (v as EquipmentSlot),
								})
							}
						/>
					)}
					<div className='mb-4 flex gap-2'>
						<Button
							type='button'
							actionType='neutral'
							onClick={() => setSelected(null)}
						>
							Add another item
						</Button>
						<Button
							type='button'
							actionType='delete'
							onClick={() => {
								onChange(value.filter((_, i) => i !== selected))
								setSelected(null)
							}}
						>
							Remove item
						</Button>
					</div>
				</div>
			) : (
				<ItemCombobox
					key={`new-${value.length}`}
					id='gear-new'
					label='Add an item'
					items={items}
					isLoading={isLoading}
					selectedId=''
					onSelect={(i) => {
						onChange([...value, { uid: crypto.randomUUID(), itemId: i._id }])
						setSelected(value.length)
					}}
				/>
			)}
		</fieldset>
	)
}
