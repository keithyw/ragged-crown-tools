'use client'

import { useRouter } from 'next/navigation'
import {
	Breadcrumbs,
	ConfirmationModal,
	CreateItemSection,
	DataTable,
	SpinnerSection,
} from '@/components'
import { useCollection, useDeleteRecord } from '@/hooks'
import { URLS } from '@/lib/constants'
import { collectionService, StoredDoc } from '@/lib/services'
import { SpellEffect, TableColumn, TableRowAction, Trait } from '@/lib/types'

// A trait with its effects' names filled in for the table.
type StoredTrait = StoredDoc<Trait> & { effectNames: string }

const columns: TableColumn<StoredTrait>[] = [
	{ header: 'Name', accessor: 'name' },
	{ header: 'ID', accessor: 'id' },
	{ header: 'Use', render: (r) => (r.isActive ? 'Active' : 'Passive') },
	{ header: 'Effects', render: (r) => r.effectNames },
	{ header: 'Prohibits', render: (r) => r.prohibitedTags?.join(', ') ?? '' },
	{ header: 'Tags', render: (r) => r.tags?.join(', ') ?? '' },
]

const TraitsPage = () => {
	const router = useRouter()
	const {
		items: traits,
		isLoading,
		error,
		refresh,
	} = useCollection<Trait>('traits', { sort: 'name' })

	const { items: effects, isLoading: effectsLoading } =
		useCollection<SpellEffect>('spell_effects')
	const rows: StoredTrait[] = traits.map((t) => ({
		...t,
		effectNames: (t.effectIds ?? [])
			.map((_id) => effects.find((e) => e._id === _id)?.name ?? '(missing)')
			.join(', '),
	}))

	const deleteController = useDeleteRecord<StoredTrait>({
		collectionName: 'traits',
		deleteFn: collectionService.delete,
		referrerFn: collectionService.findReferrer,
		onSuccess: refresh,
		itemNameProp: 'name',
	})

	const actions: TableRowAction<StoredTrait>[] = [
		{
			label: 'Edit',
			onClick: (r) => router.push(`${URLS.TRAITS}/${r._id}/edit`),
			actionType: 'edit',
		},
		{
			label: 'Delete',
			onClick: deleteController.openDeleteModal,
			actionType: 'delete',
		},
	]

	if (isLoading || effectsLoading) {
		return <SpinnerSection spinnerMessage='Loading Traits' />
	}

	if (error) {
		return <div>{error}</div>
	}

	return (
		<>
			<Breadcrumbs items={[{ label: 'Traits' }]} />
			<CreateItemSection href={`${URLS.TRAITS}/create`}>
				Create New Trait
			</CreateItemSection>
			<DataTable
				data={rows}
				columns={columns}
				rowKey='_id'
				actions={actions}
				emptyMessage='No traits have been created yet. Click on Create New Trait to add the first one.'
			/>
			<ConfirmationModal
				isOpen={deleteController.isModalOpen}
				onClose={deleteController.closeDeleteModal}
				onConfirm={deleteController.handleDelete}
				warning={deleteController.blockedMessage}
				confirmDisabled={!deleteController.canDelete}
				title='Delete Trait'
				message={`Are you sure you want to delete ${deleteController.deleteItem?.name ?? 'this trait'}?`}
				isDeleting={deleteController.isDeleting}
				confirmButtonText={
					deleteController.isDeleting ? 'Deleting...' : 'Delete'
				}
			/>
		</>
	)
}

export default TraitsPage
