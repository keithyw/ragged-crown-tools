'use client'

import { useCallback } from 'react'
import { useParams } from 'next/navigation'
import { EditFormLayout, LootDrawList } from '@/components'
import { useEditRecord } from '@/hooks'
import { URLS } from '@/lib/constants'
import { collectionService } from '@/lib/services'
import type { LootTable } from '@/lib/types'
import { lootTableSchema, type LootTableFormData } from '@/schemas'
import { defaultValues } from '@/app/loot/defaults'
import { fields } from '@/app/loot/fields'

const EditLootTablePage = () => {
	const params = useParams()

	const editController = useEditRecord({
		collectionName: 'loot_tables',
		id: params.id as string,
		defaultValues,
		getData: collectionService.get,
		updateData: collectionService.put,
		errorLoadingMessage: 'Failed to load the loot table',
		redirectUrl: URLS.LOOT_TABLES,
		schema: lootTableSchema,
		// Every field is on the form, so the full-replace PUT loses nothing.
		handleFetchCallback: useCallback(
			(t: LootTable) => ({
				id: t.id,
				name: t.name,
				kind: 'loot' as const,
				currency: t.currency ?? {},
				draws: t.draws ?? [],
			}),
			[],
		),
		transformData: async (data: LootTableFormData) => data,
	})

	return (
		<EditFormLayout
			item={editController.data as LootTableFormData}
			title='Edit Loot Table'
			fields={fields}
			isLoading={editController.isLoading}
			isSubmitting={editController.isSubmitting}
			loadingError={editController.loadingError}
			cancelUrl={URLS.LOOT_TABLES}
			breadcrumbs={[
				{ label: 'Loot Tables', href: URLS.LOOT_TABLES },
				{ label: editController.data?.name ?? 'Edit' },
			]}
			handleSubmit={editController.onSubmit}
			register={editController.register}
			control={editController.control}
			errors={editController.fieldErrors}
		>
			<LootDrawList control={editController.control} />
		</EditFormLayout>
	)
}

export default EditLootTablePage
