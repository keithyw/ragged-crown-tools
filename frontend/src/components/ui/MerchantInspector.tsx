'use client'

import { Button, TileDetails, TileGlyph } from '@/components'
import { MERCHANT_TYPE_LABELS } from '@/lib/constants'
import { MerchantDef } from '@/lib/types'

interface MerchantInspectorProps {
	merchant: MerchantDef
	onEdit: () => void
	onDelete: () => void
}

export const MerchantInspector = ({
	merchant,
	onEdit,
	onDelete,
}: MerchantInspectorProps) => {
	const details = [
		{ key: 'Type', val: MERCHANT_TYPE_LABELS[merchant.merchantType] },
		{ key: 'Description', val: merchant.description ?? '-' },
	]
	return (
		<div className='flex flex-col items-center gap-3'>
			<TileGlyph tile={merchant} className='w-24' />
			<div className='text-center'>
				<div className='font-bold text-gray-900'>{merchant.name}</div>
				<div className='text-xs text-gray-500'>{merchant.id}</div>
			</div>
			<dl className='w-full space-y-1 text-sm'>
				{details.map((d) => (
					<TileDetails key={d.key} description={d.key} val={d.val} />
				))}
			</dl>
			<div className='flex w-full gap-2'>
				<Button actionType='edit' onClick={onEdit}>
					Edit
				</Button>
				<Button actionType='delete' onClick={onDelete}>
					Delete
				</Button>
			</div>
		</div>
	)
}
