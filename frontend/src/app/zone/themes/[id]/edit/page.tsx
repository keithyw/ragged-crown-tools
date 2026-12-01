'use client'

import { useCallback, useState } from 'react'
import { useParams } from 'next/navigation'
import { useController } from 'react-hook-form'
import { Button, EditFormLayout, ZoneRedoModal } from '@/components'
import { clearRedoDraft, loadRedoDraft } from '@/components/ui/modals/redoDraft'
import { useEditRecord } from '@/hooks'
import { URLS } from '@/lib/constants'
import { collectionService } from '@/lib/services'
import type { Theme } from '@/lib/types'
import { themeSchema, type ThemeFormData } from '@/schemas'
import { editFields } from '@/app/zone/themes/fields'

// Saves the theme, then drops the unsent redo note if it is now saved, or moot.
const saveTheme = async (
	collectionName: string,
	_id: string,
	data: ThemeFormData,
) => {
	const saved = await collectionService.put<ThemeFormData>(
		collectionName,
		_id,
		data,
	)
	if (
		data.status === 'approved' ||
		loadRedoDraft(_id)?.trim() === data.reviewNote
	) {
		clearRedoDraft(_id)
	}
	return saved
}

const EditThemePage = () => {
	const params = useParams()
	const _id = params.id as string
	const [isRedoOpen, setIsRedoOpen] = useState(false)

	const editController = useEditRecord({
		collectionName: 'themes',
		id: _id,
		defaultValues: {
			id: '',
			name: '',
			description: '',
			terrainIds: [],
			objectIds: [],
			portalIds: [],
			itemIds: [],
			monsterIds: [],
		},
		getData: collectionService.get,
		updateData: saveTheme,
		errorLoadingMessage: 'Failed to load the theme',
		redirectUrl: URLS.ZONE_THEMES,
		schema: themeSchema,
		// Every field is on the form or carried over (the review state), so the
		// full-replace PUT loses nothing.
		handleFetchCallback: useCallback(
			(t: Theme) => ({
				id: t.id,
				name: t.name,
				description: t.description,
				terrainIds: t.terrainIds ?? [],
				objectIds: t.objectIds ?? [],
				portalIds: t.portalIds ?? [],
				itemIds: t.itemIds ?? [],
				monsterIds: t.monsterIds ?? [],
				status: t.status,
				reviewNote: t.reviewNote,
			}),
			[],
		),
		transformData: async (data: ThemeFormData) => {
			return data
		},
	})

	const status = useController({
		control: editController.control,
		name: 'status',
	}).field
	const reviewNote = useController({
		control: editController.control,
		name: 'reviewNote',
	}).field
	const theme = editController.data

	// Approving or sending back saves the whole form, so entries removed just
	// before are saved with it.
	const review = async (next: 'approved' | 'redo', note: string) => {
		status.onChange(next)
		reviewNote.onChange(note)
		await editController.onSubmit()
	}

	return (
		<>
			<EditFormLayout
				item={theme as ThemeFormData}
				title='Edit Theme'
				fields={editFields}
				isLoading={editController.isLoading}
				isSubmitting={editController.isSubmitting}
				loadingError={editController.loadingError}
				cancelUrl={URLS.ZONE_THEMES}
				breadcrumbs={[
					{ label: 'Themes', href: URLS.ZONE_THEMES },
					{ label: theme?.name ?? 'Edit' },
				]}
				handleSubmit={editController.onSubmit}
				register={editController.register}
				control={editController.control}
				errors={editController.fieldErrors}
			>
				<section className='border-t border-gray-200 pt-4'>
					<p className='text-sm font-bold text-gray-700'>
						Review status:{' '}
						<span className='font-normal capitalize'>
							{status.value ?? 'none'}
						</span>
					</p>
					{status.value === 'redo' && reviewNote.value && (
						<p className='mt-1 text-sm whitespace-pre-wrap text-gray-700'>
							{reviewNote.value}
						</p>
					)}
					<div className='mt-3 flex gap-3'>
						<Button
							actionType='submit'
							type='button'
							onClick={() => review('approved', '')}
							disabled={
								editController.isSubmitting || status.value === 'approved'
							}
						>
							Save and approve
						</Button>
						<Button
							actionType='neutral'
							type='button'
							onClick={() => setIsRedoOpen(true)}
							disabled={editController.isSubmitting}
						>
							{status.value === 'redo' ? 'Edit redo note' : 'Send for redo'}
						</Button>
					</div>
				</section>
			</EditFormLayout>
			{isRedoOpen && theme && (
				<ZoneRedoModal
					zone={{
						_id,
						id: theme.id,
						name: theme.name,
						reviewNote: reviewNote.value,
					}}
					question='What needs to change in the theme?'
					onSave={async (note) => {
						setIsRedoOpen(false)
						await review('redo', note)
					}}
					onClose={() => setIsRedoOpen(false)}
				/>
			)}
		</>
	)
}

export default EditThemePage
