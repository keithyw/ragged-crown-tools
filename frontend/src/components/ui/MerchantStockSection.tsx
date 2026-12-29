'use client'

import {
	Button,
	CheckboxInput,
	SelectDropdown,
	TextareaInput,
	TextInput,
} from '@/components'
import {
	CURRENCIES,
	CURRENCY_VALUES,
	DRINK_TYPES,
	DRINKS,
	MEAL_TYPES,
	MEALS,
	merchantStockProblem,
	ROOM_TYPES,
	ROOMS,
} from '@/lib/constants'
import { useCollection } from '@/hooks'
import type {
	Currency,
	DrinkType,
	ItemDef,
	ItemPool,
	MealType,
	MerchantType,
	Npc,
	Placement,
	Recruit,
	RoomType,
	Rumor,
} from '@/lib/types'
import type { StoredDoc } from '@/lib/services'
import { poolItemIds } from '@/lib/utils'
import { useState } from 'react'

interface MerchantStockSectionProps {
	placement: Placement
	merchantType: MerchantType
	merchantName: string
	onChange: (next: Placement) => void
}

// The fields only a merchant's placement has (DATA-MODEL.md 24.1): its stock
// pool, whether the stock is rolled, a price adjustment and the most gold it
// holds. The type decides which pools suit it, so the list says why a pool
// doesn't. Blank fields are removed, never stored as 0 or false.
// The stock pool and the fixed-stock switch, for the merchants that sell goods.
// The type decides which pools suit it, so the list says why a pool doesn't.
const StockFields = ({
	placement,
	merchantType,
	set,
}: {
	placement: Placement
	merchantType: MerchantType
	set: (patch: Partial<Placement>) => void
}) => {
	const { items: pools, isLoading } = useCollection<StoredDoc<ItemPool>>(
		'loot_tables',
		{
			filter: { kind: 'pool' },
			sort: 'name',
		},
	)
	const { items: defs } = useCollection<ItemDef>('items')
	const defsById = new Map(defs.map((d) => [d._id, d]))

	// Why a pool can't stock this merchant, or undefined when it can.
	const problemWith = (pool: StoredDoc<ItemPool>) => {
		for (const itemId of poolItemIds(pool._id, pools)) {
			const def = defsById.get(itemId)
			const why = def
				? merchantStockProblem(merchantType, def)
				: 'it lists a missing item'
			if (why) return `${def?.name ?? itemId}: ${why}`
		}
		return undefined
	}

	const options = pools.map((p) => {
		const why = defs.length > 0 ? problemWith(p) : undefined
		return {
			value: p._id,
			label: why ? `${p.name} (unsuitable: ${why})` : p.name,
		}
	})
	if (
		placement.stock &&
		!isLoading &&
		!pools.some((p) => p._id === placement.stock)
	) {
		options.unshift({ value: placement.stock, label: '(missing pool)' })
	}
	const chosen = pools.find((p) => p._id === placement.stock)
	const chosenProblem =
		chosen && defs.length > 0 ? problemWith(chosen) : undefined

	return (
		<>
			<SelectDropdown
				id='merchant-stock'
				label='Stock (item pool)'
				placeholder={isLoading ? 'Loading...' : 'None'}
				options={options}
				selectedValue={placement.stock ?? ''}
				clearable
				onSelect={(v) => set({ stock: v ? String(v) : undefined })}
			/>
			{chosenProblem && (
				<p className='mt-1 text-sm text-red-600'>
					This pool does not suit a {merchantType}: {chosenProblem}.
				</p>
			)}
			<div className='mt-3'>
				<CheckboxInput
					id='merchant-fixed-stock'
					label='Fixed stock (the pool at its set quantities, no roll)'
					checked={!!placement.isFixedStock}
					onChange={(e) =>
						set({ isFixedStock: e.target.checked ? true : undefined })
					}
				/>
			</div>
		</>
	)
}

// The rooms an innkeeper offers (DATA-MODEL.md 24.3), each with its base price.
const RoomFields = ({
	placement,
	set,
}: {
	placement: Placement
	set: (patch: Partial<Placement>) => void
}) => {
	const offered = placement.rooms ?? []
	const toggle = (room: RoomType, on: boolean) => {
		const next = on
			? ROOM_TYPES.filter((r) => r === room || offered.includes(r))
			: offered.filter((r) => r !== room)
		set({ rooms: next.length > 0 ? next : undefined })
	}
	return (
		<fieldset>
			<legend className='mb-1 text-sm font-medium text-gray-700'>
				Rooms offered
			</legend>
			{ROOM_TYPES.map((room) => (
				<CheckboxInput
					key={room}
					id={`merchant-room-${room}`}
					label={`${ROOMS[room].label} (${ROOMS[room].price.amount} ${ROOMS[room].price.currency})`}
					checked={offered.includes(room)}
					onChange={(e) => toggle(room, e.target.checked)}
				/>
			))}
			<div className='mt-3'>
				<CheckboxInput
					id='merchant-can-create-characters'
					label='Offers Create Character'
					checked={!!placement.canCreateCharacters}
					onChange={(e) =>
						set({
							canCreateCharacters: e.target.checked ? true : undefined,
						})
					}
				/>
				<CheckboxInput
					id='merchant-no-dismiss'
					label='No dropping party members'
					checked={!!placement.noDismiss}
					onChange={(e) =>
						set({ noDismiss: e.target.checked ? true : undefined })
					}
				/>
			</div>
		</fieldset>
	)
}

// Who an innkeeper can recruit for the player (DATA-MODEL.md 24.3): each NPC is
// offered once its global flag is set.
const RecruitFields = ({
	placement,
	set,
}: {
	placement: Placement
	set: (patch: Partial<Placement>) => void
}) => {
	const { items: npcs, isLoading } = useCollection<Npc>('npcs', {
		sort: 'name',
	})
	const recruits = placement.recruits ?? []
	const setRecruits = (next: Recruit[]) =>
		set({ recruits: next.length > 0 ? next : undefined })
	const nameOf = (npcId: string) =>
		npcs.find((n) => n._id === npcId)?.name ??
		(isLoading ? 'Loading...' : '(missing NPC)')

	return (
		<fieldset className='mt-3 rounded border border-gray-300 p-3'>
			<legend className='px-1 text-sm font-medium text-gray-700'>
				Recruits
			</legend>
			{recruits.map((r, i) => (
				<div key={r.npcId} className='mb-3'>
					<TextInput
						id={`recruit-flag-${r.npcId}`}
						label={`${nameOf(r.npcId)}: global flag`}
						placeholder='grimarrowAllied'
						value={r.flag}
						onChange={(e) =>
							setRecruits(
								recruits.map((x, j) =>
									j === i ? { ...x, flag: e.target.value } : x,
								),
							)
						}
					/>
					{r.flag.trim() === '' && (
						<p className='mb-2 text-sm text-red-600'>
							A recruit needs a flag before the zone can be saved.
						</p>
					)}
					<Button
						type='button'
						actionType='delete'
						onClick={() => setRecruits(recruits.filter((_, j) => j !== i))}
					>
						Remove {nameOf(r.npcId)}
					</Button>
				</div>
			))}
			<SelectDropdown
				id='recruit-add'
				label='Add a recruit'
				placeholder={isLoading ? 'Loading...' : 'Choose an NPC'}
				options={npcs
					.filter((n) => !recruits.some((r) => r.npcId === n._id))
					.map((n) => ({ value: n._id, label: n.name }))}
				selectedValue=''
				onSelect={(v) =>
					v && setRecruits([...recruits, { npcId: String(v), flag: '' }])
				}
			/>
		</fieldset>
	)
}

// What a barkeep serves and the rumors it sells (DATA-MODEL.md 24.4). Drinks and
// meals are ticked from the lists in code; a rumor is a title, its text and a
// price (blank = free).
const BarkeepFields = ({
	placement,
	set,
}: {
	placement: Placement
	set: (patch: Partial<Placement>) => void
}) => {
	const drinks = placement.drinks ?? []
	const meals = placement.meals ?? []
	const rumors = placement.rumors ?? []
	const [selected, setSelected] = useState<number | null>(null)
	const toggleDrink = (d: DrinkType, on: boolean) => {
		const next = on
			? DRINK_TYPES.filter((x) => x === d || drinks.includes(x))
			: drinks.filter((x) => x !== d)
		set({ drinks: next.length > 0 ? next : undefined })
	}
	const toggleMeal = (m: MealType, on: boolean) => {
		const next = on
			? MEAL_TYPES.filter((x) => x === m || meals.includes(x))
			: meals.filter((x) => x !== m)
		set({ meals: next.length > 0 ? next : undefined })
	}
	const setRumors = (next: Rumor[]) =>
		set({ rumors: next.length > 0 ? next : undefined })
	const editRumor = (i: number, patch: Partial<Rumor>) => {
		const next = rumors.map((r, j) => (j === i ? { ...r, ...patch } : r))
		for (const r of next) if (r.price === undefined) delete r.price
		setRumors(next)
	}
	const rumor = selected !== null ? rumors[selected] : undefined
	// Blank amount = free; the currency is kept for when an amount is typed.
	const setPrice = (amount: string, currency: Rumor['price']) => {
		if (selected === null) return
		const n = Number(amount)
		if (amount.trim() === '' || !Number.isInteger(n) || n < 1) {
			return editRumor(selected, { price: undefined })
		}
		editRumor(selected, {
			price: { amount: n, currency: currency?.currency ?? 'copper' },
		})
	}
	return (
		<>
			<fieldset className='mb-3'>
				<legend className='mb-1 text-sm font-medium text-gray-700'>
					Drinks served
				</legend>
				{DRINK_TYPES.map((d) => (
					<CheckboxInput
						key={d}
						id={`merchant-drink-${d}`}
						label={`${DRINKS[d].label} (${DRINKS[d].price.amount} ${DRINKS[d].price.currency})`}
						checked={drinks.includes(d)}
						onChange={(e) => toggleDrink(d, e.target.checked)}
					/>
				))}
			</fieldset>
			<fieldset className='mb-3'>
				<legend className='mb-1 text-sm font-medium text-gray-700'>
					Meals served
				</legend>
				{MEAL_TYPES.map((m) => (
					<CheckboxInput
						key={m}
						id={`merchant-meal-${m}`}
						label={`${MEALS[m].label} (${MEALS[m].price.amount} ${MEALS[m].price.currency})`}
						checked={meals.includes(m)}
						onChange={(e) => toggleMeal(m, e.target.checked)}
					/>
				))}
			</fieldset>
			<fieldset className='rounded border border-gray-300 p-3'>
				<legend className='px-1 text-sm font-medium text-gray-700'>
					Rumors for sale
				</legend>
				{rumors.length === 0 ? (
					<p className='mb-2 text-sm text-gray-500'>No rumors yet.</p>
				) : (
					<div className='mb-2 flex flex-wrap gap-2'>
						{rumors.map((r, i) => (
							<Button
								key={r.uid}
								type='button'
								actionType={selected === i ? 'edit' : 'neutral'}
								onClick={() => setSelected(i)}
							>
								{r.title || '(untitled)'}
							</Button>
						))}
					</div>
				)}
				{rumor && selected !== null ? (
					<>
						<TextInput
							id='rumor-title'
							label='Title (shown before buying)'
							value={rumor.title}
							onChange={(e) => editRumor(selected, { title: e.target.value })}
						/>
						<TextareaInput
							id='rumor-text'
							label='Rumor (shown once bought)'
							rows={4}
							value={rumor.text}
							onChange={(e) => editRumor(selected, { text: e.target.value })}
						/>
						<div className='flex gap-3'>
							<TextInput
								id='rumor-price'
								label='Price (blank = free)'
								type='number'
								inputWidth='sm'
								min={1}
								step={1}
								value={rumor.price?.amount ?? ''}
								onChange={(e) => setPrice(e.target.value, rumor.price)}
							/>
							<SelectDropdown
								id='rumor-currency'
								label='Currency'
								options={CURRENCIES.map((c) => ({ value: c, label: c }))}
								selectedValue={rumor.price?.currency ?? 'copper'}
								onSelect={(v) =>
									rumor.price &&
									editRumor(selected, {
										price: {
											amount: rumor.price.amount,
											currency: v as Currency,
										},
									})
								}
							/>
						</div>
						<div className='mb-2 flex gap-2'>
							<Button
								type='button'
								actionType='delete'
								onClick={() => {
									setRumors(rumors.filter((_, j) => j !== selected))
									setSelected(null)
								}}
							>
								Remove rumor
							</Button>
						</div>
					</>
				) : null}
				<Button
					type='button'
					actionType='neutral'
					onClick={() => {
						setRumors([
							...rumors,
							{ uid: crypto.randomUUID(), title: '', text: '' },
						])
						setSelected(rumors.length)
					}}
				>
					Add a rumor
				</Button>
			</fieldset>
		</>
	)
}

// The fields only a merchant's placement has (DATA-MODEL.md 24.1, 24.3): for a
// merchant that sells goods its stock pool and fixed-stock switch, for an
// innkeeper the rooms it offers and its recruits; for both a price adjustment and the most gold
// it holds. Blank fields are removed, never stored as 0 or false.
export const MerchantStockSection = ({
	placement,
	merchantType,
	merchantName,
	onChange,
}: MerchantStockSectionProps) => {
	const set = (patch: Partial<Placement>) => {
		const next: Record<string, unknown> = { ...placement, ...patch }
		for (const k of Object.keys(next)) if (next[k] === undefined) delete next[k]
		onChange(next as unknown as Placement)
	}
	// Blank or 0 removes the key; a half-typed value leaves the stored one.
	const setWhole = (
		key: 'priceAdjustment' | 'maxCurrency',
		value: string,
		min: number,
	) => {
		if (value.trim() === '') return set({ [key]: undefined })
		const n = Number(value)
		if (!Number.isInteger(n) || n < min) return
		set({ [key]: key === 'priceAdjustment' && n === 0 ? undefined : n })
	}
	const isInn = merchantType === 'innkeeper'
	const isBar = merchantType === 'barkeep'

	return (
		<section className='mt-6 border-t border-gray-200 pt-4'>
			<h3 className='mb-3 text-sm font-bold text-gray-900'>
				{isInn
					? 'Rooms, recruits and prices'
					: isBar
						? 'Drinks, meals and rumors'
						: 'Stock and prices'}{' '}
				for {merchantName}
			</h3>
			{isInn ? (
				<>
					<RoomFields placement={placement} set={set} />
					<RecruitFields placement={placement} set={set} />
				</>
			) : isBar ? (
				<BarkeepFields placement={placement} set={set} />
			) : (
				<StockFields
					placement={placement}
					merchantType={merchantType}
					set={set}
				/>
			)}
			<div className='mt-3 flex gap-3'>
				<TextInput
					id='merchant-price-adjustment'
					label='Price adjustment (%)'
					type='number'
					inputWidth='sm'
					min={-100}
					step={1}
					placeholder='0'
					value={placement.priceAdjustment ?? ''}
					onChange={(e) => setWhole('priceAdjustment', e.target.value, -100)}
				/>
				<TextInput
					id='merchant-max-currency'
					label='Most gold it holds'
					type='number'
					inputWidth='sm'
					min={0}
					step={1}
					value={placement.maxCurrency ?? ''}
					onChange={(e) => setWhole('maxCurrency', e.target.value, 0)}
				/>
			</div>
			<p className='mt-2 text-xs text-gray-500'>
				{isInn
					? 'One percentage raises or lowers the price of every room.'
					: isBar
						? 'One percentage raises or lowers every drink and meal (rumors keep their own prices).'
						: 'One percentage raises or lowers what it sells for and what it pays.'}{' '}
				It converts coin, so its limit is in gold (1 gold ={' '}
				{CURRENCY_VALUES.gold} bronze).
			</p>
		</section>
	)
}
