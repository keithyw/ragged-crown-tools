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
import { ItemPool, TableColumn, TableRowAction } from '@/lib/types'

type StoredPool = StoredDoc<ItemPool>

const COLUMNS: TableColumn<StoredPool>[] = [
	{ header: 'Name', accessor: 'name' },
	{ header: 'ID', accessor: 'id' },
	{
		header: 'Items',
		render: (p) => String(p.entries.filter((e) => e.itemId).length),
	},
	{
		header: 'Pools',
		render: (p) => String(p.entries.filter((e) => e.poolId).length),
	},
]

const ItemPoolsPage = () => {
	const router = useRouter()
	const {
		items: pools,
		isLoading,
		error,
		refresh,
	} = useCollection<ItemPool>('loot_tables', {
		filter: { kind: 'pool' },
		sort: 'name',
	})

	const deleteController = useDeleteRecord<StoredPool>({
		collectionName: 'loot_tables',
		deleteFn: collectionService.delete,
		referrerFn: collectionService.findReferrer,
		onSuccess: refresh,
		itemNameProp: 'name',
	})

	const actions: TableRowAction<StoredPool>[] = [
		{
			label: 'Edit',
			onClick: (p) => router.push(`${URLS.LOOT_POOLS}/${p._id}/edit`),
			actionType: 'edit',
		},
		{
			label: 'Delete',
			onClick: deleteController.openDeleteModal,
			actionType: 'delete',
		},
	]

	if (isLoading) {
		return <SpinnerSection spinnerMessage='Loading Item Pools' />
	}

	if (error) {
		return <div>{error}</div>
	}

	return (
		<>
			<Breadcrumbs items={[{ label: 'Item Pools' }]} />
			<CreateItemSection href={`${URLS.LOOT_POOLS}/create`}>
				Create New Item Pool
			</CreateItemSection>
			<DataTable
				data={pools}
				columns={COLUMNS}
				rowKey='_id'
				actions={actions}
				emptyMessage='No item pools yet. Click on Create New Item Pool to list what can drop.'
			/>
			<ConfirmationModal
				isOpen={deleteController.isModalOpen}
				onClose={deleteController.closeDeleteModal}
				onConfirm={deleteController.handleDelete}
				warning={deleteController.blockedMessage}
				confirmDisabled={!deleteController.canDelete}
				title='Delete Item Pool'
				message={`Are you sure you want to delete ${deleteController.deleteItem?.name ?? 'this pool'}?`}
				isDeleting={deleteController.isDeleting}
				confirmButtonText={
					deleteController.isDeleting ? 'Deleting...' : 'Delete'
				}
			/>
		</>
	)
}

export default ItemPoolsPage
