'use client'

import { useCallback } from 'react'
import { useParams } from 'next/navigation'
import { EditFormLayout } from '@/components'
import { useEditRecord } from '@/hooks'
import { URLS } from '@/lib/constants'
import { collectionService, taggedService } from '@/lib/services'
import type { CharacterClass } from '@/lib/types'
import { characterClassSchema, type CharacterClassFormData } from '@/schemas'
import { fields } from '@/app/classes/fields'

const EditClassPage = () => {
	const params = useParams()

	const editController = useEditRecord({
		collectionName: 'classes',
		id: params.id as string,
		defaultValues: {
			id: '',
			name: '',
			description: '',
			tier: 'core',
			pointCost: 1,
			connectedIds: [],
			skillIds: [],
			traitIds: [],
			ethosIds: [],
		},
		getData: collectionService.get,
		updateData: taggedService.put,
		errorLoadingMessage: 'Failed to load the class',
		redirectUrl: URLS.CLASSES,
		schema: characterClassSchema,
		// Every field is on the form, so the full-replace PUT loses nothing.
		handleFetchCallback: useCallback(
			(r: CharacterClass) => ({
				id: r.id,
				name: r.name,
				description: r.description,
				tags: r.tags,
				tier: r.tier,
				pointCost: r.pointCost,
				levelsPerAttackDie: r.levelsPerAttackDie,
				xpPercent: r.xpPercent,
				hpPerLevel: r.hpPerLevel,
				spPerLevel: r.spPerLevel,
				spAttribute: r.spAttribute,
				skillPoints: r.skillPoints,
				connectedIds: r.connectedIds,
				skillIds: r.skillIds,
				traitIds: r.traitIds,
				ethosIds: r.ethosIds,
				prohibitedTags: r.prohibitedTags,
				minimums: r.minimums,
			}),
			[],
		),
		transformData: async (data: CharacterClassFormData) => {
			return data
		},
	})

	return (
		<EditFormLayout
			item={editController.data as CharacterClassFormData}
			title='Edit Class'
			// A class can't be connected to itself.
			fields={fields.map((f) =>
				f.name === 'connectedIds'
					? { ...f, recordExclude: params.id as string }
					: f,
			)}
			isLoading={editController.isLoading}
			isSubmitting={editController.isSubmitting}
			loadingError={editController.loadingError}
			cancelUrl={URLS.CLASSES}
			breadcrumbs={[
				{ label: 'Classes', href: URLS.CLASSES },
				{ label: editController.data?.name ?? 'Edit' },
			]}
			handleSubmit={editController.onSubmit}
			register={editController.register}
			control={editController.control}
			errors={editController.fieldErrors}
		/>
	)
}

export default EditClassPage
