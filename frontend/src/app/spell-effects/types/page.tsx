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
import { SpellEffectType, TableColumn, TableRowAction } from '@/lib/types'

type StoredSpellEffectType = StoredDoc<SpellEffectType>

const columns: TableColumn<StoredSpellEffectType>[] = [
	{ header: 'Name', accessor: 'name' },
	{ header: 'ID', accessor: 'id' },
	{ header: 'Tags', render: (r) => r.tags?.join(', ') ?? '' },
]

const SpellEffectTypesPage = () => {
	const router = useRouter()
	const {
		items: types,
		isLoading,
		error,
		refresh,
	} = useCollection<SpellEffectType>('spell_effect_types', { sort: 'name' })

	const deleteController = useDeleteRecord<StoredSpellEffectType>({
		collectionName: 'spell_effect_types',
		deleteFn: collectionService.delete,
		referrerFn: collectionService.findReferrer,
		onSuccess: refresh,
		itemNameProp: 'name',
	})

	const actions: TableRowAction<StoredSpellEffectType>[] = [
		{
			label: 'Edit',
			onClick: (r) => router.push(`${URLS.SPELL_EFFECT_TYPES}/${r._id}/edit`),
			actionType: 'edit',
		},
		{
			label: 'Delete',
			onClick: deleteController.openDeleteModal,
			actionType: 'delete',
		},
	]

	if (isLoading) {
		return <SpinnerSection spinnerMessage='Loading Effect Types' />
	}

	if (error) {
		return <div>{error}</div>
	}

	return (
		<>
			<Breadcrumbs items={[{ label: 'Effect Types' }]} />
			<CreateItemSection href={`${URLS.SPELL_EFFECT_TYPES}/create`}>
				Create New Effect Type
			</CreateItemSection>
			<DataTable
				data={types}
				columns={columns}
				rowKey='_id'
				actions={actions}
				emptyMessage='No effect types have been created yet. Click on Create New Effect Type to add the first one.'
			/>
			<ConfirmationModal
				isOpen={deleteController.isModalOpen}
				onClose={deleteController.closeDeleteModal}
				onConfirm={deleteController.handleDelete}
				warning={deleteController.blockedMessage}
				confirmDisabled={!deleteController.canDelete}
				title='Delete Effect Type'
				message={`Are you sure you want to delete ${deleteController.deleteItem?.name ?? 'this effect type'}?`}
				isDeleting={deleteController.isDeleting}
				confirmButtonText={
					deleteController.isDeleting ? 'Deleting...' : 'Delete'
				}
			/>
		</>
	)
}

export default SpellEffectTypesPage
