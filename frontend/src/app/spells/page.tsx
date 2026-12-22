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
import { Spell, SpellEffect, TableColumn, TableRowAction } from '@/lib/types'

// A spell with its effects' names filled in for the table.
type StoredSpell = StoredDoc<Spell> & { effectNames: string }

const columns: TableColumn<StoredSpell>[] = [
	{ header: 'Name', accessor: 'name' },
	{ header: 'ID', accessor: 'id' },
	{ header: 'Kind', render: (s) => (s.isPrayer ? 'Prayer' : 'Spell') },
	{ header: 'Mana', accessor: 'spCost' },
	{
		header: 'Target',
		render: (s) => (s.target ? SPELL_EFFECT_TARGET_LABELS[s.target] : ''),
	},
	{ header: 'Effects', render: (s) => s.effectNames },
	{ header: 'Tags', render: (s) => s.tags?.join(', ') ?? '' },
]

const SpellsPage = () => {
	const router = useRouter()
	const {
		items: spells,
		isLoading,
		error,
		refresh,
	} = useCollection<Spell>('spells', { sort: 'name' })

	const { items: effects, isLoading: effectsLoading } =
		useCollection<SpellEffect>('spell_effects')
	const rows: StoredSpell[] = spells.map((s) => ({
		...s,
		effectNames: s.effects
			.map(
				(u) => effects.find((e) => e._id === u.effectId)?.name ?? '(missing)',
			)
			.join(', '),
	}))

	const deleteController = useDeleteRecord<StoredSpell>({
		collectionName: 'spells',
		deleteFn: collectionService.delete,
		referrerFn: collectionService.findReferrer,
		onSuccess: refresh,
		itemNameProp: 'name',
	})

	const actions: TableRowAction<StoredSpell>[] = [
		{
			label: 'Edit',
			onClick: (r) => router.push(`${URLS.SPELLS}/${r._id}/edit`),
			actionType: 'edit',
		},
		{
			label: 'Delete',
			onClick: deleteController.openDeleteModal,
			actionType: 'delete',
		},
	]

	if (isLoading || effectsLoading) {
		return <SpinnerSection spinnerMessage='Loading Spells' />
	}

	if (error) {
		return <div>{error}</div>
	}

	return (
		<>
			<Breadcrumbs items={[{ label: 'Spells' }]} />
			<CreateItemSection href={`${URLS.SPELLS}/create`}>
				Create New Spell
			</CreateItemSection>
			<DataTable
				data={rows}
				columns={columns}
				rowKey='_id'
				actions={actions}
				emptyMessage='No spells have been created yet. Click on Create New Spell to add the first one.'
			/>
			<ConfirmationModal
				isOpen={deleteController.isModalOpen}
				onClose={deleteController.closeDeleteModal}
				onConfirm={deleteController.handleDelete}
				warning={deleteController.blockedMessage}
				confirmDisabled={!deleteController.canDelete}
				title='Delete Spell'
				message={`Are you sure you want to delete ${deleteController.deleteItem?.name ?? 'this spell'}?`}
				isDeleting={deleteController.isDeleting}
				confirmButtonText={
					deleteController.isDeleting ? 'Deleting...' : 'Delete'
				}
			/>
		</>
	)
}

export default SpellsPage
