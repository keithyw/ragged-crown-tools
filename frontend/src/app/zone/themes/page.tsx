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
import { TableColumn, TableRowAction, Theme } from '@/lib/types'

type StoredTheme = StoredDoc<Theme>

const columns: TableColumn<StoredTheme>[] = [
	{ header: 'Name', accessor: 'name' },
	{ header: 'ID', accessor: 'id' },
	{ header: 'Status', render: (t) => t.status ?? 'none' },
	{ header: 'Terrain', render: (t) => t.terrainIds?.length ?? 0 },
	{ header: 'Objects', render: (t) => t.objectIds?.length ?? 0 },
	{ header: 'Portals', render: (t) => t.portalIds?.length ?? 0 },
	{ header: 'Items', render: (t) => t.itemIds?.length ?? 0 },
	{ header: 'Monsters', render: (t) => t.monsterIds?.length ?? 0 },
]

const ThemesPage = () => {
	const router = useRouter()
	const {
		items: themes,
		isLoading,
		error,
		refresh,
	} = useCollection<Theme>('themes', { sort: 'name' })

	const deleteController = useDeleteRecord<StoredTheme>({
		collectionName: 'themes',
		deleteFn: collectionService.delete,
		referrerFn: collectionService.findReferrer,
		onSuccess: refresh,
		itemNameProp: 'name',
	})

	const actions: TableRowAction<StoredTheme>[] = [
		{
			label: 'Edit',
			onClick: (t) => router.push(`${URLS.ZONE_THEMES}/${t._id}/edit`),
			actionType: 'edit',
		},
		{
			label: 'Delete',
			onClick: deleteController.openDeleteModal,
			actionType: 'delete',
		},
	]

	if (isLoading) {
		return <SpinnerSection spinnerMessage='Loading Themes' />
	}

	if (error) {
		return <div>{error}</div>
	}

	return (
		<>
			<Breadcrumbs items={[{ label: 'Themes' }]} />
			<CreateItemSection href={`${URLS.ZONE_THEMES}/create`}>
				Create New Theme
			</CreateItemSection>
			<DataTable
				data={themes}
				columns={columns}
				rowKey='_id'
				actions={actions}
				emptyMessage='No themes have been created yet. Click on Create New Theme to describe your first one.'
			/>
			<ConfirmationModal
				isOpen={deleteController.isModalOpen}
				onClose={deleteController.closeDeleteModal}
				onConfirm={deleteController.handleDelete}
				warning={deleteController.blockedMessage}
				confirmDisabled={!deleteController.canDelete}
				title='Delete Theme'
				message={`Are you sure you want to delete ${deleteController.deleteItem?.name ?? 'this theme'}?`}
				isDeleting={deleteController.isDeleting}
				confirmButtonText={
					deleteController.isDeleting ? 'Deleting...' : 'Delete'
				}
			/>
		</>
	)
}

export default ThemesPage
