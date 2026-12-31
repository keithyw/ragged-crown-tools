'use client'

import { useCallback } from 'react'
import { useParams } from 'next/navigation'
import { EditFormLayout } from '@/components'
import { useEditRecord } from '@/hooks'
import { URLS } from '@/lib/constants'
import { collectionService, taggedService } from '@/lib/services'
import type { Skill } from '@/lib/types'
import { skillFormSchema, type SkillFormData } from '@/schemas'
import { useSkillFields } from '@/app/skills/useSkillFields'

const EditSkillPage = () => {
	const params = useParams()

	const editController = useEditRecord({
		collectionName: 'skills',
		id: params.id as string,
		defaultValues: {
			id: '',
			name: '',
			description: '',
			category: 'weapons',
			weaponTypes: [],
		},
		getData: collectionService.get,
		updateData: taggedService.put,
		errorLoadingMessage: 'Failed to load the skill',
		redirectUrl: URLS.SKILLS,
		schema: skillFormSchema,
		// Every field is on the form, so the full-replace PUT loses nothing.
		handleFetchCallback: useCallback(
			(r: Skill) => ({
				id: r.id,
				name: r.name,
				description: r.description,
				tags: r.tags,
				category: r.category,
				weaponTypes: r.weaponTypes,
				value: r.value,
			}),
			[],
		),
		transformData: async (data: SkillFormData) => {
			return data
		},
	})

	const fields = useSkillFields(editController.control)
	return (
		<EditFormLayout
			item={editController.data as SkillFormData}
			title='Edit Skill'
			fields={fields}
			isLoading={editController.isLoading}
			isSubmitting={editController.isSubmitting}
			loadingError={editController.loadingError}
			cancelUrl={URLS.SKILLS}
			breadcrumbs={[
				{ label: 'Skills', href: URLS.SKILLS },
				{ label: editController.data?.name ?? 'Edit' },
			]}
			handleSubmit={editController.onSubmit}
			register={editController.register}
			control={editController.control}
			errors={editController.fieldErrors}
		/>
	)
}

export default EditSkillPage
