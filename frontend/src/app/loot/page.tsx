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
import { CURRENCIES, URLS } from '@/lib/constants'
import { collectionService, StoredDoc } from '@/lib/services'
import { LootTable, TableColumn, TableRowAction } from '@/lib/types'
import { summarizeCoin } from '@/lib/utils'

type StoredTable = StoredDoc<LootTable>

const COLUMNS: TableColumn<StoredTable>[] = [
	{ header: 'Name', accessor: 'name' },
	{ header: 'ID', accessor: 'id' },
	{
		header: 'Coins',
		render: (t) =>
			CURRENCIES.flatMap((c) => {
				const coin = t.currency?.[c]
				return coin ? [summarizeCoin(c, coin)] : []
			}).join(', ') || 'none',
	},
	{ header: 'Draws', render: (t) => String(t.draws?.length ?? 0) },
]

const LootTablesPage = () => {
	const router = useRouter()
	const {
		items: tables,
		isLoading,
		error,
		refresh,
	} = useCollection<LootTable>('loot_tables', {
		filter: { kind: 'loot' },
		sort: 'name',
	})

	const deleteController = useDeleteRecord<StoredTable>({
		collectionName: 'loot_tables',
		deleteFn: collectionService.delete,
		referrerFn: collectionService.findReferrer,
		onSuccess: refresh,
		itemNameProp: 'name',
	})

	const actions: TableRowAction<StoredTable>[] = [
		{
			label: 'Edit',
			onClick: (t) => router.push(`${URLS.LOOT_TABLES}/${t._id}/edit`),
			actionType: 'edit',
		},
		{
			label: 'Delete',
			onClick: deleteController.openDeleteModal,
			actionType: 'delete',
		},
	]

	if (isLoading) {
		return <SpinnerSection spinnerMessage='Loading Loot Tables' />
	}

	if (error) {
		return <div>{error}</div>
	}

	return (
		<>
			<Breadcrumbs items={[{ label: 'Loot Tables' }]} />
			<CreateItemSection href={`${URLS.LOOT_TABLES}/create`}>
				Create New Loot Table
			</CreateItemSection>
			<DataTable
				data={tables}
				columns={COLUMNS}
				rowKey='_id'
				actions={actions}
				emptyMessage='No loot tables yet. Make an item pool first, then a table that draws from it.'
			/>
			<ConfirmationModal
				isOpen={deleteController.isModalOpen}
				onClose={deleteController.closeDeleteModal}
				onConfirm={deleteController.handleDelete}
				warning={deleteController.blockedMessage}
				confirmDisabled={!deleteController.canDelete}
				title='Delete Loot Table'
				message={`Are you sure you want to delete ${deleteController.deleteItem?.name ?? 'this loot table'}?`}
				isDeleting={deleteController.isDeleting}
				confirmButtonText={
					deleteController.isDeleting ? 'Deleting...' : 'Delete'
				}
			/>
		</>
	)
}

export default LootTablesPage
