'use client'

import { useCallback } from 'react'
import { useParams } from 'next/navigation'
import { EditFormLayout } from '@/components'
import { useEditRecord } from '@/hooks'
import { ATTRIBUTES, standardAttributes, URLS } from '@/lib/constants'
import { collectionService, taggedService } from '@/lib/services'
import type { Race } from '@/lib/types'
import { raceSchema, type RaceFormData } from '@/schemas'
import { fields } from '@/app/races/fields'

const EditRacePage = () => {
	const params = useParams()

	const editController = useEditRecord({
		collectionName: 'races',
		id: params.id as string,
		defaultValues: {
			id: '',
			name: '',
			description: '',
			attributes: standardAttributes(),
			startingAge: { min: 15, max: 18 },
			traitIds: [],
			skillIds: [],
		},
		getData: collectionService.get,
		updateData: taggedService.put,
		errorLoadingMessage: 'Failed to load the race',
		redirectUrl: URLS.RACES,
		schema: raceSchema,
		// Every field is on the form, so the full-replace PUT loses nothing.
		handleFetchCallback: useCallback(
			(r: Race) => ({
				id: r.id,
				name: r.name,
				description: r.description,
				tags: r.tags,
				// Shown against the standard; what equals it is dropped on save.
				attributes: Object.fromEntries(
					ATTRIBUTES.map((a) => [
						a.value,
						{ ...standardAttributes()[a.value], ...r.attributes?.[a.value] },
					]),
				),
				startingAge: r.startingAge,
				traitIds: r.traitIds,
				skillIds: r.skillIds,
			}),
			[],
		),
		transformData: async (data: RaceFormData) => {
			return data
		},
	})

	return (
		<EditFormLayout
			item={editController.data as RaceFormData}
			title='Edit Race'
			fields={fields}
			isLoading={editController.isLoading}
			isSubmitting={editController.isSubmitting}
			loadingError={editController.loadingError}
			cancelUrl={URLS.RACES}
			breadcrumbs={[
				{ label: 'Races', href: URLS.RACES },
				{ label: editController.data?.name ?? 'Edit' },
			]}
			handleSubmit={editController.onSubmit}
			register={editController.register}
			control={editController.control}
			errors={editController.fieldErrors}
		/>
	)
}

export default EditRacePage
