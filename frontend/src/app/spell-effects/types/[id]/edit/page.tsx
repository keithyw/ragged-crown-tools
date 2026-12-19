'use client'

import { useCallback } from 'react'
import { useParams } from 'next/navigation'
import { EditFormLayout } from '@/components'
import { useEditRecord } from '@/hooks'
import { URLS } from '@/lib/constants'
import { collectionService, taggedService } from '@/lib/services'
import type { SpellEffectType } from '@/lib/types'
import { spellEffectTypeSchema, type SpellEffectTypeFormData } from '@/schemas'
import { fields } from '@/app/spell-effects/types/fields'

const EditSpellEffectTypePage = () => {
	const params = useParams()

	const editController = useEditRecord({
		collectionName: 'spell_effect_types',
		id: params.id as string,
		defaultValues: {
			id: '',
			name: '',
			description: '',
		},
		getData: collectionService.get,
		updateData: taggedService.put,
		errorLoadingMessage: 'Failed to load the effect type',
		redirectUrl: URLS.SPELL_EFFECT_TYPES,
		schema: spellEffectTypeSchema,
		// Every field is on the form, so the full-replace PUT loses nothing.
		handleFetchCallback: useCallback(
			(r: SpellEffectType) => ({
				id: r.id,
				name: r.name,
				description: r.description,
				tags: r.tags,
			}),
			[],
		),
		transformData: async (data: SpellEffectTypeFormData) => {
			return data
		},
	})

	return (
		<EditFormLayout
			item={editController.data as SpellEffectTypeFormData}
			title='Edit Effect Type'
			fields={fields}
			isLoading={editController.isLoading}
			isSubmitting={editController.isSubmitting}
			loadingError={editController.loadingError}
			cancelUrl={URLS.SPELL_EFFECT_TYPES}
			breadcrumbs={[
				{ label: 'Effect Types', href: URLS.SPELL_EFFECT_TYPES },
				{ label: editController.data?.name ?? 'Edit' },
			]}
			handleSubmit={editController.onSubmit}
			register={editController.register}
			control={editController.control}
			errors={editController.fieldErrors}
		/>
	)
}

export default EditSpellEffectTypePage
