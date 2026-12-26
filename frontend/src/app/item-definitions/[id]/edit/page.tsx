'use client'

import { useCallback } from 'react'
import { useParams } from 'next/navigation'
import { Controller } from 'react-hook-form'
import { EditFormLayout, InteractionsEditor } from '@/components'
import { useEditRecord } from '@/hooks'
import { URLS } from '@/lib/constants'
import { collectionService, taggedService } from '@/lib/services'
import { ItemDef } from '@/lib/types'
import { itemDefinitionSchema, type ItemDefinitionFormData } from '@/schemas'
import { fields } from '@/app/item-definitions/fields'

const EditItemDefinitionPage = () => {
	const params = useParams()

	const editController = useEditRecord({
		collectionName: 'items',
		id: params.id as string,
		defaultValues: {
			kind: 'item',
			id: '',
			name: '',
			glyph: { symbol: '', color: '', bg: '' },
			container: { capacity: 0, maxDepth: 0 },
			light: { radius: 0, minutes: 0, isRefillable: false },
			description: '',
		},
		getData: collectionService.get,
		updateData: taggedService.put,
		errorLoadingMessage: 'Failed to load item definition',
		redirectUrl: URLS.ITEM_DEFINITIONS,
		schema: itemDefinitionSchema,
		// Everything the doc holds except _id/updated_at, so the full-replace
		// PUT keeps every field.
		handleFetchCallback: useCallback(
			(i: ItemDef) => ({
				kind: 'item' as const,
				id: i.id ?? '',
				name: i.name,
				tags: i.tags,
				description: i.description,
				glyph: i.glyph,
				spriteId: i.spriteId,
				weight: i.weight,
				maxQuantity: i.maxQuantity,
				numberOfUses: i.numberOfUses,
				value: i.value,
				isQuestItem: i.isQuestItem ?? false,
				isCurrency: i.isCurrency ?? false,
				isFood: i.isFood ?? false,
				container: {
					capacity: i.container?.capacity ?? 0,
					maxDepth: i.container?.maxDepth ?? 0,
				},
				light: {
					radius: i.light?.radius ?? 0,
					minutes: i.light?.minutes ?? 0,
					isRefillable: i.light?.isRefillable ?? false,
				},
				litSpriteId: i.litSpriteId,
				ammoType: i.ammoType,
				interactions: i.interactions,
			}),
			[],
		),
		transformData: async (data: ItemDefinitionFormData) => {
			return data
		},
	})

	return (
		<EditFormLayout
			item={editController.data as ItemDefinitionFormData}
			title='Edit Item Definition'
			fields={fields}
			isLoading={editController.isLoading}
			isSubmitting={editController.isSubmitting}
			loadingError={editController.loadingError}
			cancelUrl={URLS.ITEM_DEFINITIONS}
			breadcrumbs={[
				{ label: 'Item Definitions', href: URLS.ITEM_DEFINITIONS },
				{ label: editController.data?.name ?? 'Edit' },
			]}
			handleSubmit={editController.onSubmit}
			register={editController.register}
			control={editController.control}
			errors={editController.fieldErrors}
		>
			<Controller
				name='interactions'
				control={editController.control}
				render={({ field }) => (
					<InteractionsEditor
						forItem
						value={field.value}
						onChange={field.onChange}
					/>
				)}
			/>
		</EditFormLayout>
	)
}

export default EditItemDefinitionPage
