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
import { Deity, Ethos, TableColumn, TableRowAction, Trait } from '@/lib/types'

// A deity with the names of its ethos and boons filled in for the table.
type StoredDeity = StoredDoc<Deity> & { ethosNames: string; boonNames: string }

const namesOf = (_ids: string[] = [], records: StoredDoc<{ name: string }>[]) =>
	_ids
		.map((_id) => records.find((r) => r._id === _id)?.name ?? '(missing)')
		.join(', ')

const columns: TableColumn<StoredDeity>[] = [
	{ header: 'Name', accessor: 'name' },
	{ header: 'ID', accessor: 'id' },
	{ header: 'Ethos', render: (r) => r.ethosNames },
	{ header: 'Boons', render: (r) => r.boonNames },
	{ header: 'Tags', render: (r) => r.tags?.join(', ') ?? '' },
]

const DeitiesPage = () => {
	const router = useRouter()
	const {
		items: deities,
		isLoading,
		error,
		refresh,
	} = useCollection<Deity>('deities', { sort: 'name' })

	const { items: ethosList, isLoading: ethosLoading } =
		useCollection<Ethos>('ethos')
	const { items: traits, isLoading: traitsLoading } =
		useCollection<Trait>('traits')
	const rows: StoredDeity[] = deities.map((d) => ({
		...d,
		ethosNames: namesOf(d.ethosIds, ethosList),
		boonNames: namesOf(d.traitIds, traits),
	}))

	const deleteController = useDeleteRecord<StoredDeity>({
		collectionName: 'deities',
		deleteFn: collectionService.delete,
		referrerFn: collectionService.findReferrer,
		onSuccess: refresh,
		itemNameProp: 'name',
	})

	const actions: TableRowAction<StoredDeity>[] = [
		{
			label: 'Edit',
			onClick: (r) => router.push(`${URLS.DEITIES}/${r._id}/edit`),
			actionType: 'edit',
		},
		{
			label: 'Delete',
			onClick: deleteController.openDeleteModal,
			actionType: 'delete',
		},
	]

	if (isLoading || ethosLoading || traitsLoading) {
		return <SpinnerSection spinnerMessage='Loading Deities' />
	}

	if (error) {
		return <div>{error}</div>
	}

	return (
		<>
			<Breadcrumbs items={[{ label: 'Deities' }]} />
			<CreateItemSection href={`${URLS.DEITIES}/create`}>
				Create New Deity
			</CreateItemSection>
			<DataTable
				data={rows}
				columns={columns}
				rowKey='_id'
				actions={actions}
				emptyMessage='No deities have been created yet. Click on Create New Deity to add the first one.'
			/>
			<ConfirmationModal
				isOpen={deleteController.isModalOpen}
				onClose={deleteController.closeDeleteModal}
				onConfirm={deleteController.handleDelete}
				warning={deleteController.blockedMessage}
				confirmDisabled={!deleteController.canDelete}
				title='Delete Deity'
				message={`Are you sure you want to delete ${deleteController.deleteItem?.name ?? 'this deity'}?`}
				isDeleting={deleteController.isDeleting}
				confirmButtonText={
					deleteController.isDeleting ? 'Deleting...' : 'Delete'
				}
			/>
		</>
	)
}

export default DeitiesPage
