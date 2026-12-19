'use client'

import { useCallback } from 'react'
import { useParams } from 'next/navigation'
import { EditFormLayout } from '@/components'
import { useEditRecord } from '@/hooks'
import { URLS } from '@/lib/constants'
import { collectionService, taggedService } from '@/lib/services'
import type { Trait } from '@/lib/types'
import { traitSchema, type TraitFormData } from '@/schemas'
import { fields } from '@/app/traits/fields'

const EditTraitPage = () => {
	const params = useParams()

	const editController = useEditRecord({
		collectionName: 'traits',
		id: params.id as string,
		defaultValues: {
			id: '',
			name: '',
			description: '',
			isActive: false,
			effectIds: [],
		},
		getData: collectionService.get,
		updateData: taggedService.put,
		errorLoadingMessage: 'Failed to load the trait',
		redirectUrl: URLS.TRAITS,
		schema: traitSchema,
		// Every field is on the form, so the full-replace PUT loses nothing.
		handleFetchCallback: useCallback(
			(r: Trait) => ({
				id: r.id,
				name: r.name,
				description: r.description,
				tags: r.tags,
				isActive: r.isActive,
				effectIds: r.effectIds,
				prohibitedTags: r.prohibitedTags,
			}),
			[],
		),
		transformData: async (data: TraitFormData) => {
			return data
		},
	})

	return (
		<EditFormLayout
			item={editController.data as TraitFormData}
			title='Edit Trait'
			fields={fields}
			isLoading={editController.isLoading}
			isSubmitting={editController.isSubmitting}
			loadingError={editController.loadingError}
			cancelUrl={URLS.TRAITS}
			breadcrumbs={[
				{ label: 'Traits', href: URLS.TRAITS },
				{ label: editController.data?.name ?? 'Edit' },
			]}
			handleSubmit={editController.onSubmit}
			register={editController.register}
			control={editController.control}
			errors={editController.fieldErrors}
		/>
	)
}

export default EditTraitPage
