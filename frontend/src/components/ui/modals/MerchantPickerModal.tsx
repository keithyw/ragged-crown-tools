'use client'

import { DefPickerModal } from '@/components'
import { MERCHANT_TYPE_LABELS } from '@/lib/constants'
import { type StoredDoc } from '@/lib/services'
import { type MerchantDef } from '@/lib/types'

interface MerchantPickerModalProps {
	isOpen: boolean
	merchants: StoredDoc<MerchantDef>[]
	selectedId: string | null
	onClose: () => void
	onSelect: (merchant: StoredDoc<MerchantDef>) => void
}

export const MerchantPickerModal = ({
	isOpen,
	merchants,
	selectedId,
	onClose,
	onSelect,
}: MerchantPickerModalProps) => (
	<DefPickerModal
		isOpen={isOpen}
		title='Choose a merchant'
		emptyMessage='No merchant definitions yet. Create one under Merchants.'
		defs={merchants}
		selectedId={selectedId}
		onClose={onClose}
		onSelect={onSelect}
		tag={(m) => MERCHANT_TYPE_LABELS[m.merchantType]}
	/>
)
