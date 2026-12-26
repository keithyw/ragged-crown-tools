'use client'

import { useCallback } from 'react'
import { useParams } from 'next/navigation'
import { EditFormLayout } from '@/components'
import { useEditRecord } from '@/hooks'
import { URLS } from '@/lib/constants'
import { collectionService, taggedService } from '@/lib/services'
import type { Npc } from '@/lib/types'
import { npcSchema, type NpcFormData } from '@/schemas'
import { npcDefaults } from '@/app/npcs/defaults'
import { useNpcFields } from '@/app/npcs/useNpcFields'

const EditNpcPage = () => {
	const params = useParams()

	const editController = useEditRecord({
		collectionName: 'npcs',
		id: params.id as string,
		defaultValues: npcDefaults,
		getData: collectionService.get,
		updateData: taggedService.put,
		errorLoadingMessage: 'Failed to load the NPC',
		redirectUrl: URLS.NPCS,
		schema: npcSchema,
		// Every field is on the form, so the full-replace PUT loses nothing.
		handleFetchCallback: useCallback(
			(r: Npc) => ({
				id: r.id,
				name: r.name,
				description: r.description,
				tags: r.tags,
				gender: r.gender,
				raceId: r.raceId,
				classes: r.classes,
				age: r.age,
				hp: r.hp,
				sp: r.sp,
				attributes: r.attributes,
				skills: r.skills,
				deityId: r.deityId,
				spellIds: r.spellIds,
				inventory: r.inventory,
				currency: r.currency,
			}),
			[],
		),
		transformData: async (data: NpcFormData) => {
			return data
		},
	})

	const fields = useNpcFields(editController.control)
	return (
		<EditFormLayout
			item={editController.data as NpcFormData}
			title='Edit NPC'
			fields={fields}
			isLoading={editController.isLoading}
			isSubmitting={editController.isSubmitting}
			loadingError={editController.loadingError}
			cancelUrl={URLS.NPCS}
			breadcrumbs={[
				{ label: 'NPCs', href: URLS.NPCS },
				{ label: editController.data?.name ?? 'Edit' },
			]}
			handleSubmit={editController.onSubmit}
			register={editController.register}
			control={editController.control}
			errors={editController.fieldErrors}
		/>
	)
}

export default EditNpcPage
