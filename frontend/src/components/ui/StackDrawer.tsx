'use client'

import { useState } from 'react'
import {
	Button,
	ConfirmationModal,
	CustomValueInput,
	DestinationPickerModal,
	InteractionsEditor,
	MerchantStockSection,
	QualifierPicker,
	ReorderableList,
	SlideOverDrawer,
	TextInput,
	TileGlyph,
	TrainerSection,
	type DestinationPickerData,
} from '@/components'
import { useCollection, type PlaceableDef } from '@/hooks'
import type { StoredDoc } from '@/lib/services'
import {
	type CustomValue,
	type Destination,
	type Glyph,
	type Interaction,
	type MerchantType,
	type MonsterDef,
	type Npc,
	type CellKey,
	type Placement,
	type Position,
	type Qualifiers,
	type Skill,
} from '@/lib/types'
import {
	cellKey,
	customSlotsOf,
	defKey,
	summarizeInteraction,
	type SummaryContext,
} from '@/lib/utils'

export interface StackDef {
	glyph: Glyph
	name: string
	interactions?: Interaction[]
	maxQuantity?: number // items: how many one placement can hold
	merchantType?: MerchantType // merchants: what its stock may hold
}

interface StackDrawerProps {
	isOpen: boolean
	cell: Position | null
	// Bottom to top, as stored.
	stack: Placement[]
	placedDefs: ReadonlyMap<string, StackDef>
	items: PlaceableDef[] // for item slots
	spawnChoices: PlaceableDef[] // for SPAWN slots
	monsters: StoredDoc<MonsterDef>[] // for SPAWN_MONSTER slots
	itemsLoading: boolean
	// Zones and map data for naming a portal's destination and picking one.
	destinationPicker: DestinationPickerData
	// The whole zone's placements, to name a REMOVE_OBJECT target.
	placements: Partial<Record<CellKey, Placement[]>>
	// Starts picking a REMOVE_OBJECT target on the map for this placement's slot.
	onPickTarget: (placementUid: string, slot: string) => void
	// Gets the cell's whole stack after an edit, bottom to top.
	onChange: (stack: Placement[]) => void
	onClose: () => void
}

// The placement's optional flag name (DATA-MODEL.md 4.9). It keeps its own
// draft so a name already used in the zone can be shown without being saved;
// blank removes it, and the entry is keyed by the uid again.
const FlagNameInput = ({
	value,
	isTaken,
	onChange,
}: {
	value: string | undefined
	isTaken: (name: string) => boolean
	onChange: (name: string | undefined) => void
}) => {
	const [draft, setDraft] = useState(value ?? '')
	const name = draft.trim()
	const taken = name !== '' && isTaken(name)
	return (
		<>
			<TextInput
				id='placement-flag-name'
				label='Flag name (optional)'
				placeholder='Its uid when blank'
				value={draft}
				onChange={(e) => {
					setDraft(e.target.value)
					const next = e.target.value.trim()
					if (next === '' || !isTaken(next)) onChange(next || undefined)
				}}
			/>
			{taken && (
				<p className='mt-1 text-sm text-red-600'>
					Another placement in this zone is already named &apos;{name}&apos;.
				</p>
			)}
		</>
	)
}

// One cell's placements, top first. Rows are reordered by dragging or with the
// selected row's arrows, and the selected one can be deleted or have its def's
// custom slots filled in. Every edit goes straight to the zone through
// onChange.
export const StackDrawer = ({
	isOpen,
	cell,
	stack,
	placedDefs,
	items,
	spawnChoices,
	monsters,
	itemsLoading,
	destinationPicker,
	placements,
	onPickTarget,
	onChange,
	onClose,
}: StackDrawerProps) => {
	const topFirst = [...stack].reverse()
	const [selectedUid, setSelectedUid] = useState<string | null>(null)
	const [isConfirmOpen, setIsConfirmOpen] = useState(false)
	const [isDestinationOpen, setIsDestinationOpen] = useState(false)
	// Opening another cell, or reopening this one, starts with nothing selected.
	const cellId = cell ? cellKey(cell.x, cell.y) : null
	const [shownCell, setShownCell] = useState(cellId)
	if (cellId !== shownCell) {
		setShownCell(cellId)
		setSelectedUid(null)
	}

	const selected = stack.find((p) => p.uid === selectedUid)
	const selectedDef = selected
		? placedDefs.get(defKey(selected.defKind, selected.defId))
		: undefined
	const selectedName = selectedDef?.name ?? 'this placement'
	// Only interactions with something to fill in are shown, the placement's own
	// first, as they run.
	const slotGroups = [
		...(selected?.interactions ?? []),
		...(selectedDef?.interactions ?? []),
	]
		.map((i) => ({ interaction: i, slots: customSlotsOf(i) }))
		.filter((g) => g.slots.length > 0)
	// "Oak at 3,4" for a REMOVE_OBJECT target, wherever it is on the map.
	const describeTarget = (uid: string) => {
		for (const [cell, list] of Object.entries(placements)) {
			const p = list?.find((x) => x.uid === uid)
			if (!p) continue
			const name = placedDefs.get(defKey(p.defKind, p.defId))?.name
			return `${name ?? 'Missing definition'} at ${cell}`
		}
		return '(missing from this zone)'
	}
	const { items: npcs } = useCollection<Npc>('npcs')
	const { items: skills } = useCollection<Skill>('skills')
	const names: SummaryContext = {
		skillName: (id) => skills.find((s) => s._id === id)?.name ?? id,
		defName: (kind, id) => placedDefs.get(defKey(kind, id))?.name ?? id,
		npcName: (id) => npcs.find((n) => n._id === id)?.name ?? id,
	}

	// The value belongs to the placement, so it moves with it in the stack.
	const setCustomValue = (slotId: string, value: CustomValue) =>
		onChange(
			stack.map((p) =>
				p.uid === selectedUid
					? { ...p, customValues: { ...p.customValues, [slotId]: value } }
					: p,
			),
		)

	// Only whole numbers from 1 are kept; anything else (a half-typed field)
	// leaves the stored quantity alone.
	const setQuantity = (value: string) => {
		const n = Number(value)
		if (!Number.isInteger(n) || n < 1) return
		if (selectedDef?.maxQuantity && n > selectedDef.maxQuantity) return
		onChange(
			stack.map((p) => (p.uid === selectedUid ? { ...p, quantity: n } : p)),
		)
	}

	// Random on both removes the key, so an unset value is never stored.
	const setQualifiers = (qualifiers: Qualifiers | undefined) =>
		onChange(
			stack.map((p) => {
				if (p.uid !== selectedUid) return p
				const next = { ...p, qualifiers }
				if (!qualifiers) delete next.qualifiers
				return next
			}),
		)

	// A flag name used by any other placement in the zone, contents included.
	const isFlagNameTaken = (name: string) => {
		const used = (list: Placement[]): boolean =>
			list.some(
				(p) =>
					(p.uid !== selectedUid && p.flagName === name) ||
					used(p.contents ?? []),
			)
		return Object.values(placements).some((list) => used(list ?? []))
	}

	// Blank removes the key, so the entry is keyed by the uid again.
	const setFlagName = (flagName: string | undefined) =>
		onChange(
			stack.map((p) => {
				if (p.uid !== selectedUid) return p
				const next = { ...p, flagName }
				if (!flagName) delete next.flagName
				return next
			}),
		)

	// Removing the last one removes the key.
	const setInteractions = (interactions: Interaction[]) =>
		onChange(
			stack.map((p) => {
				if (p.uid !== selectedUid) return p
				const next: Placement = { ...p, interactions }
				if (interactions.length === 0) delete next.interactions
				return next
			}),
		)

	// Clearing removes the key, so an unset destination is never stored as null.
	const setDestination = (destination: Destination | undefined) =>
		onChange(
			stack.map((p) => {
				if (p.uid !== selectedUid) return p
				const next = { ...p, destination }
				if (!destination) delete next.destination
				return next
			}),
		)

	const describeDestination = (d: Destination) => {
		if ('back' in d) return 'Back to where the player entered from'
		const z =
			destinationPicker.zones.find((z) => z._id === d.zoneId) ??
			(d.zoneId === destinationPicker.thisZone._id
				? destinationPicker.thisZone
				: undefined)
		const zone = z ? z.name : '(missing zone)'
		return d.pos
			? `${zone}, x ${d.pos.x}, y ${d.pos.y}`
			: `${zone}, at its start position`
	}

	const deleteSelected = () => {
		onChange(stack.filter((p) => p.uid !== selectedUid))
		setSelectedUid(null)
		setIsConfirmOpen(false)
	}

	return (
		<SlideOverDrawer
			title={cell ? `Stack at x ${cell.x}, y ${cell.y}` : 'Stack'}
			isOpen={isOpen}
			onClose={onClose}
			size='lg'
		>
			{topFirst.length === 0 ? (
				<p className='text-sm text-gray-500'>Nothing placed here.</p>
			) : (
				<>
					<ReorderableList
						items={topFirst}
						getKey={(p) => p.uid}
						onReorder={(items) => onChange([...items].reverse())}
						selectedKey={selectedUid}
						onSelect={setSelectedUid}
						renderItem={(p, idx) => {
							// A missing def gives undefined, which TileGlyph draws as "?".
							const def = placedDefs.get(defKey(p.defKind, p.defId))
							return (
								<div className='flex items-center gap-3'>
									<TileGlyph variant='cell' tile={def} />
									<div className='min-w-0 flex-1'>
										<div className='truncate text-sm font-medium text-gray-900'>
											{def?.name ?? 'Missing definition'}
										</div>
										<div className='text-xs text-gray-500'>
											{p.defKind}
											{p.quantity !== undefined && ` · x${p.quantity}`}
											{def?.merchantType === 'trainer' && !p.classIds && (
												<span className='text-amber-700'> · No classes</span>
											)}
											{p.defKind === 'merchant' &&
												def?.merchantType !== 'trainer' &&
												!p.stock &&
												!p.rooms &&
												!p.recruits &&
												!p.drinks &&
												!p.meals &&
												!p.rumors && (
													<span className='text-amber-700'>
														{' '}
														· No{' '}
														{def?.merchantType === 'innkeeper'
															? 'rooms'
															: def?.merchantType === 'barkeep'
																? 'menu'
																: 'stock'}
													</span>
												)}
											{p.defKind === 'portal' && !p.destination && (
												<span className='text-amber-700'>
													{' '}
													· No destination
												</span>
											)}
										</div>
									</div>
									{idx === 0 && (
										<span className='text-xs text-gray-500'>Top</span>
									)}
								</div>
							)
						}}
					/>
					<div className='mt-4'>
						<Button
							type='button'
							actionType='delete'
							disabled={!selected}
							onClick={() => setIsConfirmOpen(true)}
						>
							Delete
						</Button>
					</div>
					{selected && selectedDef?.maxQuantity !== undefined && (
						<section className='mt-6 border-t border-gray-200 pt-4'>
							<TextInput
								id='placement-quantity'
								label={`How many ${selectedName}`}
								type='number'
								inputWidth='sm'
								min={1}
								max={selectedDef.maxQuantity}
								step={1}
								value={selected.quantity ?? 1}
								onChange={(e) => setQuantity(e.target.value)}
							/>
						</section>
					)}
					{selected &&
						(selected.defKind === 'weapon' ||
							selected.defKind === 'armor' ||
							items.find((d) => d._id === selected.defId)?.ammoType) && (
							<section className='mt-6 border-t border-gray-200 pt-4'>
								<h3 className='mb-3 text-sm font-bold text-gray-900'>
									{selected.defKind === 'item'
										? 'Quality'
										: 'Quality and material'}{' '}
									of {selectedName}
								</h3>
								<QualifierPicker
									id='placement-qualifiers'
									def={items.find((d) => d._id === selected.defId)}
									value={selected.qualifiers}
									onChange={setQualifiers}
								/>
							</section>
						)}
					{selected?.defKind === 'portal' && (
						<section className='mt-6 border-t border-gray-200 pt-4'>
							<h3 className='mb-3 text-sm font-bold text-gray-900'>
								Destination for {selectedName}
							</h3>
							<p className='mb-3 text-sm text-gray-700'>
								{selected.destination
									? describeDestination(selected.destination)
									: 'Not set'}
							</p>
							<div className='flex gap-2'>
								<Button
									type='button'
									actionType='edit'
									onClick={() => setIsDestinationOpen(true)}
								>
									{selected.destination
										? 'Change destination'
										: 'Set destination'}
								</Button>
								<Button
									type='button'
									actionType='neutral'
									disabled={!selected.destination}
									onClick={() => setDestination(undefined)}
								>
									Clear
								</Button>
							</div>
						</section>
					)}
					{selected?.defKind === 'merchant' &&
						selectedDef?.merchantType === 'trainer' && (
							<TrainerSection
								key={selected.uid}
								placement={selected}
								trainerName={selectedName}
								onChange={(next) =>
									onChange(stack.map((p) => (p.uid === next.uid ? next : p)))
								}
							/>
						)}
					{selected?.defKind === 'merchant' &&
						selectedDef?.merchantType &&
						selectedDef.merchantType !== 'trainer' && (
							<MerchantStockSection
								key={selected.uid}
								placement={selected}
								merchantType={selectedDef.merchantType}
								merchantName={selectedName}
								onChange={(next) =>
									onChange(stack.map((p) => (p.uid === next.uid ? next : p)))
								}
							/>
						)}
					{(selected?.defKind === 'object' ||
						selected?.defKind === 'portal') && (
						<div className='mt-6 border-t border-gray-200 pt-4'>
							<p className='mb-2 text-xs text-gray-500'>
								Interactions on this placement only. They are tried before the
								definition&apos;s.
							</p>
							<InteractionsEditor
								key={selected.uid}
								title={`Flags and dialog on this ${selectedName}`}
								value={selected.interactions}
								onChange={setInteractions}
								forObject={selected.defKind === 'object'}
								forPortal={selected.defKind === 'portal'}
								showDetails
							/>
						</div>
					)}
					{(selected?.defKind === 'object' ||
						selected?.defKind === 'portal') && (
						<section className='mt-6 border-t border-gray-200 pt-4'>
							<h3 className='mb-3 text-sm font-bold text-gray-900'>
								Flags for {selectedName}
							</h3>
							<p className='mb-3 text-xs text-gray-500'>
								Its flags are kept under this name in the zone. Blank uses its
								uid.
							</p>
							<FlagNameInput
								key={selected.uid}
								value={selected.flagName}
								isTaken={isFlagNameTaken}
								onChange={setFlagName}
							/>
						</section>
					)}
					{selected && (
						<section className='mt-6 border-t border-gray-200 pt-4'>
							<h3 className='mb-3 text-sm font-bold text-gray-900'>
								Custom values for {selectedName}
							</h3>
							{slotGroups.length === 0 ? (
								<p className='text-sm text-gray-500'>
									Nothing on this definition is set per placement.
								</p>
							) : (
								slotGroups.map(({ interaction, slots }) => (
									<div key={interaction.id} className='mb-4'>
										<p className='mb-2 text-xs text-gray-500'>
											{summarizeInteraction(interaction, names)}
										</p>
										{slots.map((slot, idx) =>
											// Stored before slots existed: no key to save a value under.
											slot.slot ? (
												<CustomValueInput
													// Placements of one def share slot ids.
													key={`${selected.uid}-${slot.slot}`}
													id={`custom-${slot.slot}`}
													slot={slot}
													value={selected.customValues?.[slot.slot]}
													onChange={(v) => setCustomValue(slot.slot, v)}
													items={items}
													spawnChoices={spawnChoices}
													monsters={monsters}
													describeTarget={describeTarget}
													onPickTarget={() =>
														onPickTarget(selected.uid, slot.slot)
													}
													itemsLoading={itemsLoading}
												/>
											) : (
												<p key={idx} className='mb-4 text-sm text-amber-700'>
													Save {selectedName} again in its editor to fill this
													in.
												</p>
											),
										)}
									</div>
								))
							)}
						</section>
					)}
				</>
			)}
			<ConfirmationModal
				isOpen={isConfirmOpen}
				title='Delete placement'
				message={`Delete ${selectedName} from this stack? Anything set on this placement (a custom message, contents, a destination) is deleted with it.`}
				confirmButtonText='Delete'
				// Nothing to wait for: the delete is in memory until Save Zone.
				isDeleting={false}
				onClose={() => setIsConfirmOpen(false)}
				onConfirm={deleteSelected}
			/>
			<DestinationPickerModal
				{...destinationPicker}
				isOpen={isDestinationOpen}
				initial={selected?.destination}
				onClose={() => setIsDestinationOpen(false)}
				onConfirm={(destination) => {
					setDestination(destination)
					setIsDestinationOpen(false)
				}}
			/>
		</SlideOverDrawer>
	)
}
