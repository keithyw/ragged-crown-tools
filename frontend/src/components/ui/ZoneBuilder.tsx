'use client'

import {
	useCallback,
	useEffect,
	useMemo,
	useState,
	type ComponentProps,
} from 'react'
import { get, useForm } from 'react-hook-form'
import toast from 'react-hot-toast'
import { zodResolver } from '@hookform/resolvers/zod'
import {
	Breadcrumbs,
	Button,
	CancelSubmitButton,
	FormInput,
	ItemPickerModal,
	NewMapModal,
	ObjectPickerModal,
	MerchantPickerModal,
	PortalPickerModal,
	SelectDropdown,
	ServerErrorMessages,
	SpinnerSection,
	ZoneRedoModal,
	StackDrawer,
	NoticeModal,
	TilePickerModal,
	ToolPickerSection,
	ZoneMapGrid,
	type Crumb,
	type NewMapValues,
	type StackDef,
} from '@/components'
import { clearRedoDraft } from '@/components/ui/modals/redoDraft'
import { useCollection } from '@/hooks'
import type {
	ArmorDef,
	DifficultyConfig,
	ItemDef,
	MonsterDef,
	ObjectDef,
	MerchantDef,
	PortalDef,
	Position,
	TileDef,
	WeaponDef,
	ReviewedZone,
	ZoneStatus,
	Zone,
} from '@/lib/types'
import {
	canPlaceOnTop,
	cellKey,
	createGrid,
	defKey,
	gridSize,
	handleFormErrors,
	hasPaintedContent,
	paintCell,
	placementsWithin,
	pushPlacement,
	replaceStack,
	type Placements,
	type ZoneGrid,
} from '@/lib/utils'
import {
	zoneDetailsSchema,
	zoneSchema,
	type ZoneDetailsFormData,
} from '@/schemas'
import { detailFields } from '@/app/zone/fields'

// One tool at a time; a click on the map does exactly one thing.
type Tool =
	| 'paint'
	| 'start'
	| 'object'
	| 'item'
	| 'portal'
	| 'merchant'
	| 'stack'
	| 'target'
// The tools offered in the tool selector. Start and stack have their own
// sections.
type PlaceTool = Exclude<Tool, 'start' | 'stack' | 'target'>

const STATUS_CHOICES = [
	{ value: 'review', label: 'Review' },
	{ value: 'approved', label: 'Approved' },
]

const PLACE_TOOLS: { value: PlaceTool; label: string }[] = [
	{ value: 'paint', label: 'Paint terrain' },
	{ value: 'object', label: 'Place object' },
	{ value: 'item', label: 'Place item' },
	{ value: 'portal', label: 'Place portal' },
	{ value: 'merchant', label: 'Place merchant' },
]

interface ZoneBuilderProps {
	breadcrumbs: Crumb[]
	cancelUrl: string
	// Edit passes the saved zone to start from; Create passes nothing.
	initialZone?: Zone
	// The saved zone's _id (Edit only); a new zone has none to point at.
	zoneId?: string
	// The saved zone's review state (Edit only; absent on a hand-drawn zone), and
	// how to send the zone back for redo with a note. The page saves it and
	// passes the new state back in.
	review?: Pick<ReviewedZone, 'status' | 'reviewNote'>
	onSendForRedo?: (note: string) => Promise<void>
	// Saves the assembled zone: Create POSTs it, Edit PUTs it. A thrown error is
	// shown on the form.
	onSave: (zone: Zone) => Promise<void>
}

export const ZoneBuilder = ({
	breadcrumbs,
	cancelUrl,
	initialZone,
	zoneId,
	review,
	onSendForRedo,
	onSave,
}: ZoneBuilderProps) => {
	const {
		register,
		control,
		handleSubmit,
		setError,
		formState: { errors, isSubmitting },
	} = useForm<ZoneDetailsFormData>({
		resolver: zodResolver(zoneDetailsSchema),
		defaultValues: {
			id: initialZone?.id ?? '',
			name: initialZone?.name ?? '',
			difficultyId: initialZone?.difficultyId ?? '',
			randomEncounters: initialZone?.randomEncounters ?? 'none',
			canRest: initialZone?.canRest ?? true,
			isDark: initialZone?.isDark ?? false,
		},
	})
	const [triedToSave, setTriedToSave] = useState(false)
	const [tool, setTool] = useState<Tool | null>(null)
	// Which tool the selector shows. Always starts at the first one.
	const [selectedTool, setSelectedTool] = useState<PlaceTool>(
		PLACE_TOOLS[0].value,
	)
	const [activeTileId, setActiveTileId] = useState<string | null>(null)
	const [activeObjectId, setActiveObjectId] = useState<string | null>(null)
	const [activeItemId, setActiveItemId] = useState<string | null>(null)
	const [activePortalId, setActivePortalId] = useState<string | null>(null)
	const [activeMerchantId, setActiveMerchantId] = useState<string | null>(null)
	const [placements, setPlacements] = useState<Placements | undefined>(
		initialZone?.placements,
	)
	const [startingPosition, setStartingPosition] = useState<
		Position | undefined
	>(initialZone?.startingPosition)
	const [grid, setGrid] = useState<ZoneGrid | null>(
		initialZone?.terrain ?? null,
	)
	const [isModalOpen, setIsModalOpen] = useState(false)
	const [isRedoOpen, setIsRedoOpen] = useState(false)
	// A status picked here, saved with the zone. Null keeps the current one. No
	// `redo` in the choices: it needs a note, so it is set by sending the zone
	// back for redo (as for sprites).
	const [statusChoice, setStatusChoice] = useState<ZoneStatus | null>(null)
	const [isPickerOpen, setIsPickerOpen] = useState(false)
	const [isObjectPickerOpen, setIsObjectPickerOpen] = useState(false)
	const [isItemPickerOpen, setIsItemPickerOpen] = useState(false)
	const [isPortalPickerOpen, setIsPortalPickerOpen] = useState(false)
	const [isMerchantPickerOpen, setIsMerchantPickerOpen] = useState(false)
	// The def the designer just tried to stack on itself.
	const [duplicate, setDuplicate] = useState<{
		name: string
		isStackable: boolean
	} | null>(null)
	// The cell whose stack is open in the drawer.
	const [selectedCell, setSelectedCell] = useState<Position | null>(null)
	const [isStackOpen, setIsStackOpen] = useState(false)
	// A REMOVE_OBJECT target being picked on the map: the placement (and its
	// slot) that gets it. The drawer is closed meanwhile and reopens after.
	const [targetPick, setTargetPick] = useState<{
		cell: Position
		uid: string
		slot: string
	} | null>(null)
	const {
		items: tiles,
		isLoading: tilesLoading,
		error: tilesError,
	} = useCollection<TileDef>('tile_defs')
	const {
		items: objects,
		isLoading: objectsLoading,
		error: objectsError,
	} = useCollection<ObjectDef>('entities', { filter: { kind: 'object' } })
	const {
		items,
		isLoading: itemsLoading,
		error: itemsError,
	} = useCollection<ItemDef | WeaponDef | ArmorDef>('items')
	const {
		items: portals,
		isLoading: portalsLoading,
		error: portalsError,
	} = useCollection<PortalDef>('entities', { filter: { kind: 'portal' } })
	// Only for placing merchants, so a failed load doesn't block the builder.
	const { items: merchants } = useCollection<MerchantDef>('merchants')
	// Only for a set encounter's groups, so a failed load doesn't block the
	// builder.
	const { items: monsters } = useCollection<MonsterDef>('monsters')
	// Only names destinations, so a failed load doesn't block the builder.
	const { items: zones } = useCollection<Zone>('zones')
	const { items: difficulties } = useCollection<DifficultyConfig>(
		'difficulty_configs',
		{ sort: 'level' },
	)
	const isLoading =
		tilesLoading || objectsLoading || itemsLoading || portalsLoading
	const error = tilesError ?? objectsError ?? itemsError ?? portalsError

	const tilesById = useMemo(
		() => new Map(tiles.map((t) => [t._id, t])),
		[tiles],
	)

	// Defs that can sit on the terrain, keyed like a Placement (kind + _id).
	const monstersById = useMemo(
		() => new Map(monsters.map((m) => [m._id, m])),
		[monsters],
	)
	const placedDefs = useMemo(
		() =>
			new Map<string, StackDef>([
				...objects.map((o) => [defKey('object', o._id), o] as const),
				...items.map((i) => [defKey(i.kind, i._id), i] as const),
				...portals.map((p) => [defKey('portal', p._id), p] as const),
				...merchants.map((m) => [defKey('merchant', m._id), m] as const),
			]),
		[objects, items, portals, merchants],
	)

	// The item choices for a placement's custom item slots.
	const itemChoices = useMemo(
		() =>
			items.map((i) => ({
				kind: i.kind,
				_id: i._id,
				name: i.name,
				maxQuantity: i.maxQuantity,
				// A weapon's or armor's type, for the quality and material picker.
				gearType: 'type' in i ? String(i.type) : undefined,
				ammoType: 'ammoType' in i ? i.ammoType : undefined,
			})),
		[items],
	)

	// What a custom SPAWN slot can add: items, weapons, armor and objects.
	const spawnChoices = useMemo(
		() => [
			...itemChoices,
			...objects.map((o) => ({
				kind: o.kind,
				_id: o._id,
				name: o.name,
			})),
		],
		[itemChoices, objects],
	)

	const activeTile = activeTileId ? tilesById.get(activeTileId) : undefined
	const activeObject = objects.find((o) => o._id === activeObjectId)
	const activeItem = items.find((i) => i._id === activeItemId)
	const activePortal = portals.find((p) => p._id === activePortalId)
	const activeMerchant = merchants.find((m) => m._id === activeMerchantId)
	const selectedStack = selectedCell
		? (placements?.[cellKey(selectedCell.x, selectedCell.y)] ?? [])
		: []
	const hasPlacements = Object.keys(placements ?? {}).length > 0

	useEffect(() => {
		if (
			!tool ||
			isPickerOpen ||
			isObjectPickerOpen ||
			isItemPickerOpen ||
			isPortalPickerOpen ||
			isMerchantPickerOpen ||
			duplicate !== null ||
			isStackOpen
		)
			return
		const onKeyDown = (e: KeyboardEvent) => {
			if (e.key !== 'Escape') return
			setTool(null)
			if (targetPick) {
				setTargetPick(null)
				setIsStackOpen(true)
			}
		}
		window.addEventListener('keydown', onKeyDown)
		return () => window.removeEventListener('keydown', onKeyDown)
	}, [
		tool,
		targetPick,
		isPickerOpen,
		isObjectPickerOpen,
		isItemPickerOpen,
		isPortalPickerOpen,
		isMerchantPickerOpen,
		duplicate,
		isStackOpen,
	])

	const handleCell = useCallback(
		(x: number, y: number, isStrokeStart: boolean) => {
			// A click gets a popup. A drag only crosses placed cells by overshooting,
			// where a popup mid-stroke would be worse than the mistake, so it gets
			// the quiet toast.
			const warnDuplicate = (name: string, isStackable = false) => {
				if (isStrokeStart) setDuplicate({ name, isStackable })
				else {
					// A fixed id makes a repeat replace this toast instead of piling up.
					toast.error(`${name} is already on top of this cell.`, {
						id: 'duplicate-placement',
					})
				}
			}
			if (tool === 'paint' && activeTileId) {
				setGrid((prev) => (prev ? paintCell(prev, x, y, activeTileId) : prev))
			} else if (tool === 'start') {
				// One-shot: pick a tile, then the tool turns off.
				setStartingPosition({ x, y })
				setTool(null)
			} else if (tool === 'object' && activeObject) {
				const key = cellKey(x, y)
				if (!canPlaceOnTop(placements, key, 'object', activeObject._id)) {
					warnDuplicate(activeObject.name)
					return
				}
				setPlacements((prev) =>
					pushPlacement(prev, key, {
						uid: crypto.randomUUID(),
						defKind: 'object',
						defId: activeObject._id,
					}),
				)
			} else if (tool === 'item' && activeItem) {
				const key = cellKey(x, y)
				// Several of the same item are one placement with a quantity, not
				// repeated clicks. An item with a maxQuantity starts at quantity 1; the stack
				// drawer changes it.
				if (!canPlaceOnTop(placements, key, activeItem.kind, activeItem._id)) {
					warnDuplicate(activeItem.name, activeItem.maxQuantity !== undefined)
					return
				}
				setPlacements((prev) =>
					pushPlacement(prev, key, {
						uid: crypto.randomUUID(),
						defKind: activeItem.kind,
						defId: activeItem._id,
						...(activeItem.maxQuantity !== undefined ? { quantity: 1 } : {}),
					}),
				)
			} else if (tool === 'portal' && activePortal) {
				const key = cellKey(x, y)
				if (!canPlaceOnTop(placements, key, 'portal', activePortal._id)) {
					warnDuplicate(activePortal.name)
					return
				}
				// No destination yet: it is set in the stack drawer.
				setPlacements((prev) =>
					pushPlacement(prev, key, {
						uid: crypto.randomUUID(),
						defKind: 'portal',
						defId: activePortal._id,
					}),
				)
			} else if (tool === 'merchant' && activeMerchant) {
				const key = cellKey(x, y)
				if (!canPlaceOnTop(placements, key, 'merchant', activeMerchant._id)) {
					warnDuplicate(activeMerchant.name)
					return
				}
				// No stock yet: it is set in the stack drawer.
				setPlacements((prev) =>
					pushPlacement(prev, key, {
						uid: crypto.randomUUID(),
						defKind: 'merchant',
						defId: activeMerchant._id,
					}),
				)
			} else if (tool === 'target' && targetPick) {
				const top = placements?.[cellKey(x, y)]?.at(-1)
				if (top?.defKind !== 'object') {
					toast.error('Click a cell whose top is an object.', {
						id: 'target-pick',
					})
					return
				}
				if (top.uid === targetPick.uid) {
					toast.error('An object cannot remove itself this way.', {
						id: 'target-pick',
					})
					return
				}
				const originKey = cellKey(targetPick.cell.x, targetPick.cell.y)
				setPlacements((prev) =>
					replaceStack(
						prev,
						originKey,
						(prev?.[originKey] ?? []).map((p) =>
							p.uid === targetPick.uid
								? {
										...p,
										customValues: {
											...p.customValues,
											[targetPick.slot]: {
												type: 'REMOVE_OBJECT',
												targetUid: top.uid,
											},
										},
									}
								: p,
						),
					),
				)
				setTargetPick(null)
				setTool(null)
				setIsStackOpen(true)
			} else if (tool === 'stack') {
				// Stays on after the drawer closes, so the next stack is one click away.
				if (!placements?.[cellKey(x, y)]?.length) {
					toast(`Nothing is placed at x ${x}, y ${y}.`, { id: 'empty-stack' })
					return
				}
				setSelectedCell({ x, y })
				setIsStackOpen(true)
			}
		},
		[
			tool,
			targetPick,
			activeTileId,
			activeObject,
			activeItem,
			activePortal,
			activeMerchant,
			placements,
		],
	)

	// What the tool selector shows for each tool.
	const toolSections: Record<
		PlaceTool,
		ComponentProps<typeof ToolPickerSection>
	> = {
		paint: {
			title: 'Paint',
			def: activeTile,
			noneLabel: 'No tile selected',
			chooseLabel: 'Choose tile',
			changeLabel: 'Change tile',
			startLabel: 'Paint',
			hasMap: !!grid,
			isActive: tool === 'paint',
			onChoose: () => setIsPickerOpen(true),
			onStart: () => setTool('paint'),
			onStop: () => setTool(null),
			activeHint: 'Click or drag on the map to paint. Esc to stop.',
			resumeHint: 'Press Paint to continue with this tile.',
			chooseHint: 'Choose a tile to start painting.',
		},
		object: {
			title: 'Object',
			def: activeObject,
			noneLabel: 'No object selected',
			chooseLabel: 'Choose object',
			changeLabel: 'Change object',
			startLabel: 'Place',
			hasMap: !!grid,
			isActive: tool === 'object',
			onChoose: () => setIsObjectPickerOpen(true),
			onStart: () => setTool('object'),
			onStop: () => setTool(null),
			activeHint: 'Click or drag on the map to place. Esc to stop.',
			resumeHint: 'Press Place to continue with this object.',
			chooseHint: 'Choose an object to start placing.',
		},
		item: {
			title: 'Item',
			def: activeItem,
			noneLabel: 'No item selected',
			chooseLabel: 'Choose item',
			changeLabel: 'Change item',
			startLabel: 'Place',
			hasMap: !!grid,
			isActive: tool === 'item',
			onChoose: () => setIsItemPickerOpen(true),
			onStart: () => setTool('item'),
			onStop: () => setTool(null),
			activeHint: 'Click a cell to place the item. Esc to stop.',
			resumeHint: 'Press Place to continue with this item.',
			chooseHint: 'Choose an item to start placing.',
		},
		portal: {
			title: 'Portal',
			def: activePortal,
			noneLabel: 'No portal selected',
			chooseLabel: 'Choose portal',
			changeLabel: 'Change portal',
			startLabel: 'Place',
			hasMap: !!grid,
			isActive: tool === 'portal',
			onChoose: () => setIsPortalPickerOpen(true),
			onStart: () => setTool('portal'),
			onStop: () => setTool(null),
			activeHint: 'Click a cell to place the portal. Esc to stop.',
			resumeHint: 'Press Place to continue with this portal.',
			chooseHint: 'Choose a portal to start placing.',
		},
		merchant: {
			title: 'Merchant',
			def: activeMerchant,
			noneLabel: 'No merchant selected',
			chooseLabel: 'Choose merchant',
			changeLabel: 'Change merchant',
			startLabel: 'Place',
			hasMap: !!grid,
			isActive: tool === 'merchant',
			onChoose: () => setIsMerchantPickerOpen(true),
			onStart: () => setTool('merchant'),
			onStop: () => setTool(null),
			activeHint: 'Click a cell to place the merchant. Esc to stop.',
			resumeHint: 'Press Place to continue with this merchant.',
			chooseHint: 'Choose a merchant to start placing.',
		},
	}

	const handleDraw = ({ width, height, tileId }: NewMapValues) => {
		setGrid(createGrid(width, height, tileId))
		// Keep the start and the placements only if they still fit on the redrawn
		// map.
		setStartingPosition((p) =>
			p && p.x < width && p.y < height ? p : undefined,
		)
		setPlacements((p) => placementsWithin(p, width, height))
		setSelectedCell(null)
		setIsModalOpen(false)
	}

	// The details come validated from the form; the map and start position are
	// checked here, then the assembled zone gets one last pass through zoneSchema.
	const save = handleSubmit(async (details) => {
		if (!grid || !startingPosition) return
		const parsed = zoneSchema.safeParse({
			...details,
			terrain: grid,
			startingPosition,
			placements,
			// The builder doesn't edit the note, but sends it back with the status
			// so the zone keeps both.
			status: statusChoice ?? review?.status,
			reviewNote: review?.reviewNote,
		})
		if (!parsed.success) {
			toast.error(parsed.error.issues[0].message)
			return
		}
		try {
			await onSave(parsed.data)
			if (zoneId && parsed.data.status === 'approved') clearRedoDraft(zoneId)
		} catch (e: unknown) {
			handleFormErrors<ZoneDetailsFormData>(
				e,
				setError,
				'Failed to save the zone.',
			)
		}
	})

	const sz = grid ? gridSize(grid) : null
	const shownStatus = statusChoice ?? review?.status

	if (isLoading) {
		return (
			<SpinnerSection spinnerMessage='Loading Tiles, Objects, Items and Portals' />
		)
	}

	if (error) {
		return <ServerErrorMessages message={error} />
	}

	return (
		<>
			<Breadcrumbs items={breadcrumbs} />
			<div className='grid items-start gap-6 lg:grid-cols-[1fr_20rem]'>
				<section>
					{grid ? (
						<ZoneMapGrid
							grid={grid}
							tilesById={tilesById}
							placements={placements}
							placedDefs={placedDefs}
							monsters={monstersById}
							startingPosition={startingPosition}
							selectedCell={selectedCell}
							onCellAction={tool ? handleCell : undefined}
							dragToApply={tool === 'paint' || tool === 'object'}
						/>
					) : (
						<div className='rounded border border-dashed border-gray-300 p-16 text-center text-xl font-medium text-gray-700'>
							Use Draw Map in the panel on the right to get started. You choose
							the size and a default tile.
						</div>
					)}
				</section>
				<aside className='sticky top-4 space-y-4 rounded border border-gray-200 bg-white p-4 text-gray-900 shadow'>
					<section>
						<h3 className='mb-2 text-sm font-bold text-gray-700'>Map</h3>
						<Button
							type='button'
							actionType='submit'
							onClick={() => setIsModalOpen(true)}
						>
							{grid ? 'Redraw Map' : 'Draw Map'}
						</Button>
						{sz ? (
							<dl className='mt-3 text-sm'>
								<div className='flex justify-between'>
									<dt className='text-gray-500'>Size</dt>
									<dd>
										{sz.width} x {sz.height}
									</dd>
								</div>
							</dl>
						) : (
							<p className='mt-2 text-base font-medium text-gray-700'>
								Start here: choose a size and a default tile.
							</p>
						)}
					</section>
					{onSendForRedo && (
						<section>
							<h3 className='mb-2 text-sm font-bold text-gray-700'>Review</h3>
							<dl className='text-sm'>
								<div className='flex justify-between'>
									<dt className='text-gray-500'>Status</dt>
									<dd className='capitalize'>{shownStatus ?? 'none'}</dd>
								</div>
							</dl>
							<SelectDropdown
								id='review-status'
								label='Change review status'
								options={STATUS_CHOICES}
								selectedValue={null}
								placeholder='Keep current'
								onSelect={(v) => v && setStatusChoice(v as ZoneStatus)}
							/>
							{statusChoice && (
								<p className='mt-1 text-xs text-gray-500'>
									Saved with the zone.
								</p>
							)}
							{shownStatus === 'redo' && review?.reviewNote && (
								<p className='mt-2 text-sm whitespace-pre-line text-gray-600'>
									{review.reviewNote}
								</p>
							)}
							<Button
								type='button'
								actionType='neutral'
								className='mt-2'
								onClick={() => setIsRedoOpen(true)}
							>
								{review?.status === 'redo' ? 'Edit redo note' : 'Send for redo'}
							</Button>
						</section>
					)}
					<section>
						<h3 className='mb-2 text-sm font-bold text-gray-700'>Details</h3>
						{detailFields.map((field) => (
							<FormInput
								key={field.name}
								field={
									field.name === 'difficultyId'
										? {
												...field,
												options: difficulties.map((d) => ({
													value: d._id,
													label: `${d.name} (level ${d.level})`,
												})),
											}
										: field
								}
								control={control}
								register={register}
								errorMessage={get(errors, field.name)?.message}
							/>
						))}
					</section>
					<section>
						<SelectDropdown
							id='tool'
							label='Tool'
							options={PLACE_TOOLS}
							selectedValue={selectedTool}
							onSelect={(v) => {
								setSelectedTool(v as PlaceTool)
								// Switching tools stops the one that was running. Start and
								// stack are left alone.
								if (tool !== 'start' && tool !== 'stack' && tool !== 'target')
									setTool(null)
							}}
						/>
						<ToolPickerSection {...toolSections[selectedTool]} />
					</section>
					<section>
						<h3 className='mb-2 text-sm font-bold text-gray-700'>Stack</h3>
						{tool === 'stack' ? (
							<Button
								type='button'
								actionType='neutral'
								onClick={() => setTool(null)}
							>
								Done
							</Button>
						) : (
							<Button
								type='button'
								actionType='submit'
								disabled={!hasPlacements}
								onClick={() => setTool('stack')}
							>
								Manage stack
							</Button>
						)}
						{tool === 'stack' && (
							<p className='mt-2 text-sm text-gray-500'>
								Click a cell with placements to open its stack. Esc to stop.
							</p>
						)}
					</section>
					{tool === 'target' && (
						<section>
							<h3 className='mb-2 text-sm font-bold text-gray-700'>
								Choose the object to remove
							</h3>
							<p className='mb-2 text-sm text-gray-500'>
								Click the object on the map (the top of its cell). Esc to
								cancel.
							</p>
							<Button
								type='button'
								actionType='neutral'
								onClick={() => {
									setTool(null)
									setTargetPick(null)
									setIsStackOpen(true)
								}}
							>
								Cancel
							</Button>
						</section>
					)}
					<section>
						<h3 className='mb-2 text-sm font-bold text-gray-700'>
							Start Position
						</h3>
						<div className='mb-3 text-sm'>
							{startingPosition ? (
								<span>
									x {startingPosition.x}, y {startingPosition.y}
								</span>
							) : (
								<span className='text-gray-500'>Not set</span>
							)}
						</div>
						{tool === 'start' ? (
							<Button
								type='button'
								actionType='neutral'
								onClick={() => setTool(null)}
							>
								Cancel
							</Button>
						) : (
							<Button
								type='button'
								actionType='submit'
								disabled={!grid}
								onClick={() => setTool('start')}
							>
								{startingPosition ? 'Change start' : 'Choose start'}
							</Button>
						)}
						{tool === 'start' && (
							<p className='mt-2 text-sm text-gray-500'>
								Click a tile on the map to set the start. Esc to cancel.
							</p>
						)}
					</section>
					<section>
						<div className='flex flex-col items-start gap-2'>
							<Button
								type='button'
								actionType='submit'
								disabled={!grid || isSubmitting}
								onClick={() => {
									setTriedToSave(true)
									void save()
								}}
							>
								{isSubmitting ? 'Saving...' : 'Save Zone'}
							</Button>
							<CancelSubmitButton cancelUrl={cancelUrl} />
						</div>
						{triedToSave && grid && !startingPosition && (
							<p className='mt-2 text-sm text-red-600'>
								Choose a start position.
							</p>
						)}
						{errors.root?.serverError && (
							<p className='mt-2 text-sm text-red-600'>
								{errors.root.serverError.message}
							</p>
						)}
					</section>
				</aside>
			</div>
			<TilePickerModal
				isOpen={isPickerOpen}
				tiles={tiles}
				selectedId={activeTileId}
				onClose={() => setIsPickerOpen(false)}
				onSelect={(t) => {
					setActiveTileId(t._id)
					setTool('paint')
					setIsPickerOpen(false)
				}}
			/>

			<ObjectPickerModal
				isOpen={isObjectPickerOpen}
				objects={objects}
				selectedId={activeObjectId}
				onClose={() => setIsObjectPickerOpen(false)}
				onSelect={(o) => {
					setActiveObjectId(o._id)
					setTool('object')
					setIsObjectPickerOpen(false)
				}}
			/>

			<ItemPickerModal
				isOpen={isItemPickerOpen}
				items={items}
				selectedId={activeItemId}
				onClose={() => setIsItemPickerOpen(false)}
				onSelect={(i) => {
					setActiveItemId(i._id)
					setTool('item')
					setIsItemPickerOpen(false)
				}}
			/>

			<NoticeModal
				isOpen={duplicate !== null}
				title='Already on top'
				message={`${duplicate?.name} is already on top of this cell. Placing it again would only stack a copy on itself. ${duplicate?.isStackable ? "For several, open the cell's stack and set a quantity." : "Open the cell's stack to see what is there."}`}
				onClose={() => setDuplicate(null)}
			/>
			<PortalPickerModal
				isOpen={isPortalPickerOpen}
				portals={portals}
				selectedId={activePortalId}
				onClose={() => setIsPortalPickerOpen(false)}
				onSelect={(p) => {
					setActivePortalId(p._id)
					setTool('portal')
					setIsPortalPickerOpen(false)
				}}
			/>

			<MerchantPickerModal
				isOpen={isMerchantPickerOpen}
				merchants={merchants}
				selectedId={activeMerchantId}
				onClose={() => setIsMerchantPickerOpen(false)}
				onSelect={(m) => {
					setActiveMerchantId(m._id)
					setTool('merchant')
					setIsMerchantPickerOpen(false)
				}}
			/>

			<StackDrawer
				isOpen={isStackOpen}
				cell={selectedCell}
				stack={selectedStack}
				placedDefs={placedDefs}
				items={itemChoices}
				spawnChoices={spawnChoices}
				monsters={monsters}
				itemsLoading={itemsLoading}
				placements={placements ?? {}}
				onPickTarget={(uid, slot) => {
					if (!selectedCell) return
					setTargetPick({ cell: selectedCell, uid, slot })
					setTool('target')
					// The cell stays selected, so the drawer reopens on it.
					setIsStackOpen(false)
				}}
				destinationPicker={{
					zones,
					thisZone: {
						_id: zoneId,
						name: initialZone?.name ?? 'This zone',
						grid,
						placements,
						startingPosition,
					},
					tilesById,
					placedDefs,
				}}
				onChange={(stack) => {
					if (!selectedCell) return
					setPlacements((prev) =>
						replaceStack(prev, cellKey(selectedCell.x, selectedCell.y), stack),
					)
					// Deleting the last one empties the cell; there's nothing left to show.
					if (stack.length === 0) {
						setIsStackOpen(false)
						setSelectedCell(null)
					}
				}}
				onClose={() => {
					setIsStackOpen(false)
					setSelectedCell(null)
				}}
			/>

			<NewMapModal
				isOpen={isModalOpen}
				tiles={tiles}
				initial={
					grid && sz
						? { width: sz.width, height: sz.height, tileId: grid[0][0] }
						: undefined
				}
				replacesPaintedMap={grid ? hasPaintedContent(grid) : false}
				onClose={() => setIsModalOpen(false)}
				onSubmit={handleDraw}
			/>
			{isRedoOpen && onSendForRedo && (
				<ZoneRedoModal
					zone={{
						_id: zoneId ?? '',
						name: initialZone?.name ?? '',
						id: initialZone?.id ?? '',
						reviewNote: review?.reviewNote,
					}}
					onSave={async (note) => {
						await onSendForRedo(note)
						if (zoneId) clearRedoDraft(zoneId)
						// The zone now has the new status; drop any pending choice.
						setStatusChoice(null)
						setIsRedoOpen(false)
					}}
					onClose={() => setIsRedoOpen(false)}
				/>
			)}
		</>
	)
}
