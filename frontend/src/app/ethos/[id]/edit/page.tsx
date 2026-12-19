'use client'

import { useCallback } from 'react'
import { useParams } from 'next/navigation'
import { EditFormLayout } from '@/components'
import { useEditRecord } from '@/hooks'
import { URLS } from '@/lib/constants'
import { collectionService, taggedService } from '@/lib/services'
import type { Ethos } from '@/lib/types'
import { ethosSchema, type EthosFormData } from '@/schemas'
import { fields } from '@/app/ethos/fields'

const EditEthosPage = () => {
	const params = useParams()

	const editController = useEditRecord({
		collectionName: 'ethos',
		id: params.id as string,
		defaultValues: {
			id: '',
			name: '',
			description: '',
		},
		getData: collectionService.get,
		updateData: taggedService.put,
		errorLoadingMessage: 'Failed to load the ethos',
		redirectUrl: URLS.ETHOS,
		schema: ethosSchema,
		// Every field is on the form, so the full-replace PUT loses nothing.
		handleFetchCallback: useCallback(
			(r: Ethos) => ({
				id: r.id,
				name: r.name,
				description: r.description,
				tags: r.tags,
				prohibitedTags: r.prohibitedTags,
			}),
			[],
		),
		transformData: async (data: EthosFormData) => {
			return data
		},
	})

	return (
		<EditFormLayout
			item={editController.data as EthosFormData}
			title='Edit Ethos'
			fields={fields}
			isLoading={editController.isLoading}
			isSubmitting={editController.isSubmitting}
			loadingError={editController.loadingError}
			cancelUrl={URLS.ETHOS}
			breadcrumbs={[
				{ label: 'Ethos', href: URLS.ETHOS },
				{ label: editController.data?.name ?? 'Edit' },
			]}
			handleSubmit={editController.onSubmit}
			register={editController.register}
			control={editController.control}
			errors={editController.fieldErrors}
		/>
	)
}

export default EditEthosPage
