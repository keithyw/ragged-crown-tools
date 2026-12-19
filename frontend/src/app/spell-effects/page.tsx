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
import { SPELL_EFFECT_TARGET_LABELS, URLS } from '@/lib/constants'
import { collectionService, StoredDoc } from '@/lib/services'
import {
	SpellEffect,
	SpellEffectType,
	TableColumn,
	TableRowAction,
} from '@/lib/types'

// An effect with its types' names filled in for the table.
type StoredSpellEffect = StoredDoc<SpellEffect> & { typeNames: string }

const columns: TableColumn<StoredSpellEffect>[] = [
	{ header: 'Name', accessor: 'name' },
	{ header: 'ID', accessor: 'id' },
	{ header: 'Tags', render: (r) => r.tags?.join(', ') ?? '' },
	{ header: 'Types', render: (e) => e.typeNames },
	{
		header: 'Applied to',
		render: (e) => (e.target ? SPELL_EFFECT_TARGET_LABELS[e.target] : ''),
	},
]

const SpellEffectsPage = () => {
	const router = useRouter()
	const {
		items: effects,
		isLoading,
		error,
		refresh,
	} = useCollection<SpellEffect>('spell_effects', { sort: 'name' })

	const { items: types, isLoading: typesLoading } =
		useCollection<SpellEffectType>('spell_effect_types')
	const rows: StoredSpellEffect[] = effects.map((e) => ({
		...e,
		typeNames: e.typeIds
			.map((_id) => types.find((t) => t._id === _id)?.name ?? '(missing)')
			.join(', '),
	}))

	const deleteController = useDeleteRecord<StoredSpellEffect>({
		collectionName: 'spell_effects',
		deleteFn: collectionService.delete,
		referrerFn: collectionService.findReferrer,
		onSuccess: refresh,
		itemNameProp: 'name',
	})

	const actions: TableRowAction<StoredSpellEffect>[] = [
		{
			label: 'Edit',
			onClick: (r) => router.push(`${URLS.SPELL_EFFECTS}/${r._id}/edit`),
			actionType: 'edit',
		},
		{
			label: 'Delete',
			onClick: deleteController.openDeleteModal,
			actionType: 'delete',
		},
	]

	if (isLoading || typesLoading) {
		return <SpinnerSection spinnerMessage='Loading Spell Effects' />
	}

	if (error) {
		return <div>{error}</div>
	}

	return (
		<>
			<Breadcrumbs items={[{ label: 'Spell Effects' }]} />
			<CreateItemSection href={`${URLS.SPELL_EFFECTS}/create`}>
				Create New Spell Effect
			</CreateItemSection>
			<DataTable
				data={rows}
				columns={columns}
				rowKey='_id'
				actions={actions}
				emptyMessage='No spell effects have been created yet. Click on Create New Spell Effect to add the first one.'
			/>
			<ConfirmationModal
				isOpen={deleteController.isModalOpen}
				onClose={deleteController.closeDeleteModal}
				onConfirm={deleteController.handleDelete}
				warning={deleteController.blockedMessage}
				confirmDisabled={!deleteController.canDelete}
				title='Delete Spell Effect'
				message={`Are you sure you want to delete ${deleteController.deleteItem?.name ?? 'this spell effect'}?`}
				isDeleting={deleteController.isDeleting}
				confirmButtonText={
					deleteController.isDeleting ? 'Deleting...' : 'Delete'
				}
			/>
		</>
	)
}

export default SpellEffectsPage
