'use client'

import { useCallback } from 'react'
import { useParams } from 'next/navigation'
import { EditFormLayout } from '@/components'
import { useEditRecord } from '@/hooks'
import { URLS } from '@/lib/constants'
import { collectionService, taggedService } from '@/lib/services'
import type { SpellEffect } from '@/lib/types'
import { spellEffectSchema, type SpellEffectFormData } from '@/schemas'
import { fields } from '@/app/spell-effects/fields'

const EditSpellEffectPage = () => {
	const params = useParams()

	const editController = useEditRecord({
		collectionName: 'spell_effects',
		id: params.id as string,
		defaultValues: {
			id: '',
			name: '',
			description: '',
			typeIds: [],
		},
		getData: collectionService.get,
		updateData: taggedService.put,
		errorLoadingMessage: 'Failed to load the spell effect',
		redirectUrl: URLS.SPELL_EFFECTS,
		schema: spellEffectSchema,
		// Every field is on the form, so the full-replace PUT loses nothing.
		handleFetchCallback: useCallback(
			(r: SpellEffect) => ({
				id: r.id,
				name: r.name,
				description: r.description,
				tags: r.tags,
				typeIds: r.typeIds,
				target: r.target,
			}),
			[],
		),
		transformData: async (data: SpellEffectFormData) => {
			return data
		},
	})

	return (
		<EditFormLayout
			item={editController.data as SpellEffectFormData}
			title='Edit Spell Effect'
			fields={fields}
			isLoading={editController.isLoading}
			isSubmitting={editController.isSubmitting}
			loadingError={editController.loadingError}
			cancelUrl={URLS.SPELL_EFFECTS}
			breadcrumbs={[
				{ label: 'Spell Effects', href: URLS.SPELL_EFFECTS },
				{ label: editController.data?.name ?? 'Edit' },
			]}
			handleSubmit={editController.onSubmit}
			register={editController.register}
			control={editController.control}
			errors={editController.fieldErrors}
		/>
	)
}

export default EditSpellEffectPage
