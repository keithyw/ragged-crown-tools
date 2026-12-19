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
import { Ethos, TableColumn, TableRowAction } from '@/lib/types'

type StoredEthos = StoredDoc<Ethos>

const columns: TableColumn<StoredEthos>[] = [
	{ header: 'Name', accessor: 'name' },
	{ header: 'ID', accessor: 'id' },
	{ header: 'Stands for', render: (r) => r.tags?.join(', ') ?? '' },
	{ header: 'Prohibits', render: (r) => r.prohibitedTags?.join(', ') ?? '' },
]

const EthosPage = () => {
	const router = useRouter()
	const {
		items: ethosList,
		isLoading,
		error,
		refresh,
	} = useCollection<Ethos>('ethos', { sort: 'name' })

	const deleteController = useDeleteRecord<StoredEthos>({
		collectionName: 'ethos',
		deleteFn: collectionService.delete,
		referrerFn: collectionService.findReferrer,
		onSuccess: refresh,
		itemNameProp: 'name',
	})

	const actions: TableRowAction<StoredEthos>[] = [
		{
			label: 'Edit',
			onClick: (r) => router.push(`${URLS.ETHOS}/${r._id}/edit`),
			actionType: 'edit',
		},
		{
			label: 'Delete',
			onClick: deleteController.openDeleteModal,
			actionType: 'delete',
		},
	]

	if (isLoading) {
		return <SpinnerSection spinnerMessage='Loading Ethos' />
	}

	if (error) {
		return <div>{error}</div>
	}

	return (
		<>
			<Breadcrumbs items={[{ label: 'Ethos' }]} />
			<CreateItemSection href={`${URLS.ETHOS}/create`}>
				Create New Ethos
			</CreateItemSection>
			<DataTable
				data={ethosList}
				columns={columns}
				rowKey='_id'
				actions={actions}
				emptyMessage='No ethos has been created yet. Click on Create New Ethos to add the first one.'
			/>
			<ConfirmationModal
				isOpen={deleteController.isModalOpen}
				onClose={deleteController.closeDeleteModal}
				onConfirm={deleteController.handleDelete}
				warning={deleteController.blockedMessage}
				confirmDisabled={!deleteController.canDelete}
				title='Delete Ethos'
				message={`Are you sure you want to delete ${deleteController.deleteItem?.name ?? 'this ethos'}?`}
				isDeleting={deleteController.isDeleting}
				confirmButtonText={
					deleteController.isDeleting ? 'Deleting...' : 'Delete'
				}
			/>
		</>
	)
}

export default EthosPage
