'use client'

import { CheckboxInput, SelectDropdown, TextInput } from '@/components'
import {
	CURRENCY_VALUES,
	merchantStockProblem,
	ROOM_TYPES,
	ROOMS,
} from '@/lib/constants'
import { useCollection } from '@/hooks'
import type {
	ItemDef,
	ItemPool,
	MerchantType,
	Placement,
	RoomType,
} from '@/lib/types'
import type { StoredDoc } from '@/lib/services'
import { poolItemIds } from '@/lib/utils'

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
		</fieldset>
	)
}

// The fields only a merchant's placement has (DATA-MODEL.md 24.1, 24.3): for a
// merchant that sells goods its stock pool and fixed-stock switch, for an
// innkeeper the rooms it offers; for both a price adjustment and the most gold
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

	return (
		<section className='mt-6 border-t border-gray-200 pt-4'>
			<h3 className='mb-3 text-sm font-bold text-gray-900'>
				{isInn ? 'Rooms and prices' : 'Stock and prices'} for {merchantName}
			</h3>
			{isInn ? (
				<RoomFields placement={placement} set={set} />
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
					: 'One percentage raises or lowers what it sells for and what it pays.'}{' '}
				It converts coin, so its limit is in gold (1 gold ={' '}
				{CURRENCY_VALUES.gold} bronze).
			</p>
		</section>
	)
}
