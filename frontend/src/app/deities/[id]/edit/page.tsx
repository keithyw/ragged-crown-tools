'use client'

import { useCallback } from 'react'
import { useParams } from 'next/navigation'
import { EditFormLayout } from '@/components'
import { useEditRecord } from '@/hooks'
import { URLS } from '@/lib/constants'
import { collectionService, taggedService } from '@/lib/services'
import type { Deity } from '@/lib/types'
import { deitySchema, type DeityFormData } from '@/schemas'
import { fields } from '@/app/deities/fields'

const EditDeityPage = () => {
	const params = useParams()

	const editController = useEditRecord({
		collectionName: 'deities',
		id: params.id as string,
		defaultValues: {
			id: '',
			name: '',
			description: '',
			ethosIds: [],
			traitIds: [],
		},
		getData: collectionService.get,
		updateData: taggedService.put,
		errorLoadingMessage: 'Failed to load the deity',
		redirectUrl: URLS.DEITIES,
		schema: deitySchema,
		// Every field is on the form, so the full-replace PUT loses nothing.
		handleFetchCallback: useCallback(
			(r: Deity) => ({
				id: r.id,
				name: r.name,
				description: r.description,
				tags: r.tags,
				ethosIds: r.ethosIds,
				traitIds: r.traitIds,
			}),
			[],
		),
		transformData: async (data: DeityFormData) => {
			return data
		},
	})

	return (
		<EditFormLayout
			item={editController.data as DeityFormData}
			title='Edit Deity'
			fields={fields}
			isLoading={editController.isLoading}
			isSubmitting={editController.isSubmitting}
			loadingError={editController.loadingError}
			cancelUrl={URLS.DEITIES}
			breadcrumbs={[
				{ label: 'Deities', href: URLS.DEITIES },
				{ label: editController.data?.name ?? 'Edit' },
			]}
			handleSubmit={editController.onSubmit}
			register={editController.register}
			control={editController.control}
			errors={editController.fieldErrors}
		/>
	)
}

export default EditDeityPage
