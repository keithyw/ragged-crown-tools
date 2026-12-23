'use client'

import { useCallback } from 'react'
import { useParams } from 'next/navigation'
import { EditFormLayout } from '@/components'
import { useEditRecord } from '@/hooks'
import { URLS } from '@/lib/constants'
import { collectionService, taggedService } from '@/lib/services'
import { MerchantDef } from '@/lib/types'
import {
	merchantDefinitionSchema,
	type MerchantDefinitionFormData,
} from '@/schemas'
import { fields } from '@/app/merchant-definitions/fields'

const EditMerchantDefinitionPage = () => {
	const params = useParams()

	const editController = useEditRecord({
		collectionName: 'merchants',
		id: params.id as string,
		defaultValues: {
			kind: 'merchant',
			id: '',
			name: '',
			glyph: { symbol: '', color: '', bg: '' },
			description: '',
		},
		getData: collectionService.get,
		updateData: taggedService.put,
		errorLoadingMessage: 'Failed to load merchant definition',
		redirectUrl: URLS.MERCHANT_DEFINITIONS,
		schema: merchantDefinitionSchema,
		handleFetchCallback: useCallback(
			(m: MerchantDef) => ({
				kind: 'merchant' as const,
				id: m.id ?? '',
				name: m.name,
				tags: m.tags,
				description: m.description,
				glyph: m.glyph,
				spriteId: m.spriteId,
				merchantType: m.merchantType,
			}),
			[],
		),
		transformData: async (data: MerchantDefinitionFormData) => {
			return data
		},
	})

	return (
		<EditFormLayout
			item={editController.data as MerchantDefinitionFormData}
			title='Edit Merchant Definition'
			fields={fields}
			isLoading={editController.isLoading}
			isSubmitting={editController.isSubmitting}
			loadingError={editController.loadingError}
			cancelUrl={URLS.MERCHANT_DEFINITIONS}
			breadcrumbs={[
				{ label: 'Merchant Definitions', href: URLS.MERCHANT_DEFINITIONS },
				{ label: editController.data?.name ?? 'Edit' },
			]}
			handleSubmit={editController.onSubmit}
			register={editController.register}
			control={editController.control}
			errors={editController.fieldErrors}
		/>
	)
}

export default EditMerchantDefinitionPage
