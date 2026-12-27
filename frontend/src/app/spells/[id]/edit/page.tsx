'use client'

import { useCallback } from 'react'
import { useParams } from 'next/navigation'
import { EditFormLayout } from '@/components'
import { useEditRecord } from '@/hooks'
import { URLS } from '@/lib/constants'
import { collectionService, taggedService } from '@/lib/services'
import type { Spell } from '@/lib/types'
import { spellSchema, type SpellFormData } from '@/schemas'
import { fields, spellDefaults } from '@/app/spells/fields'

const EditSpellPage = () => {
	const params = useParams()

	const editController = useEditRecord({
		collectionName: 'spells',
		id: params.id as string,
		defaultValues: spellDefaults,
		getData: collectionService.get,
		updateData: taggedService.put,
		errorLoadingMessage: 'Failed to load the spell',
		redirectUrl: URLS.SPELLS,
		schema: spellSchema,
		// Every field is on the form, so the full-replace PUT loses nothing.
		handleFetchCallback: useCallback(
			(r: Spell) => ({
				id: r.id,
				name: r.name,
				description: r.description,
				tags: r.tags,
				isPrayer: r.isPrayer,
				spCost: r.spCost,
				target: r.target,
				range: r.range,
				duration: r.duration,
				durationPerLevel: r.durationPerLevel,
				light: r.light,
				effects: r.effects,
			}),
			[],
		),
		transformData: async (data: SpellFormData) => {
			return data
		},
	})

	return (
		<EditFormLayout
			item={editController.data as SpellFormData}
			title='Edit Spell'
			fields={fields}
			isLoading={editController.isLoading}
			isSubmitting={editController.isSubmitting}
			loadingError={editController.loadingError}
			cancelUrl={URLS.SPELLS}
			breadcrumbs={[
				{ label: 'Spells', href: URLS.SPELLS },
				{ label: editController.data?.name ?? 'Edit' },
			]}
			handleSubmit={editController.onSubmit}
			register={editController.register}
			control={editController.control}
			errors={editController.fieldErrors}
		/>
	)
}

export default EditSpellPage
