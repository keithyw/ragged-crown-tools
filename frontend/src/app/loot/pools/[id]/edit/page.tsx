'use client'

import { useCallback } from 'react'
import { useParams } from 'next/navigation'
import { EditFormLayout, PoolEntryList } from '@/components'
import { useEditRecord } from '@/hooks'
import { URLS } from '@/lib/constants'
import { collectionService } from '@/lib/services'
import type { ItemPool } from '@/lib/types'
import { itemPoolSchema, type ItemPoolFormData } from '@/schemas'
import { defaultValues } from '@/app/loot/pools/defaults'
import { fields } from '@/app/loot/pools/fields'

const EditItemPoolPage = () => {
	const params = useParams()

	const editController = useEditRecord({
		collectionName: 'loot_tables',
		id: params.id as string,
		defaultValues,
		getData: collectionService.get,
		updateData: collectionService.put,
		errorLoadingMessage: 'Failed to load the item pool',
		redirectUrl: URLS.LOOT_POOLS,
		schema: itemPoolSchema,
		// Every field is on the form, so the full-replace PUT loses nothing.
		handleFetchCallback: useCallback(
			(p: ItemPool) => ({
				id: p.id,
				name: p.name,
				kind: 'pool' as const,
				entries: p.entries,
			}),
			[],
		),
		transformData: async (data: ItemPoolFormData) => data,
	})

	return (
		<EditFormLayout
			item={editController.data as ItemPoolFormData}
			title='Edit Item Pool'
			fields={fields}
			isLoading={editController.isLoading}
			isSubmitting={editController.isSubmitting}
			loadingError={editController.loadingError}
			cancelUrl={URLS.LOOT_POOLS}
			breadcrumbs={[
				{ label: 'Item Pools', href: URLS.LOOT_POOLS },
				{ label: editController.data?.name ?? 'Edit' },
			]}
			handleSubmit={editController.onSubmit}
			register={editController.register}
			control={editController.control}
			errors={editController.fieldErrors}
		>
			{/* This pool's own _id, so a pool that lists it is never offered. */}
			<PoolEntryList
				control={editController.control}
				selfId={params.id as string}
			/>
		</EditFormLayout>
	)
}

export default EditItemPoolPage
