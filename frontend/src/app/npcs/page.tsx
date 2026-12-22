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
import { GENDER_LABELS, URLS } from '@/lib/constants'
import { collectionService, StoredDoc } from '@/lib/services'
import {
	CharacterClass,
	Deity,
	Npc,
	Race,
	TableColumn,
	TableRowAction,
} from '@/lib/types'
import { namesOf } from '@/lib/utils'

// An NPC with the names of what it points at filled in for the table.
type StoredNpc = StoredDoc<Npc> & {
	raceName: string
	classNames: string
	deityName: string
}

const columns: TableColumn<StoredNpc>[] = [
	{ header: 'Name', accessor: 'name' },
	{ header: 'ID', accessor: 'id' },
	{ header: 'Gender', render: (n) => GENDER_LABELS[n.gender] },
	{ header: 'Race', render: (n) => n.raceName },
	{ header: 'Classes', render: (n) => n.classNames },
	{ header: 'HP', accessor: 'hp' },
	{ header: 'Deity', render: (n) => n.deityName },
	{ header: 'Prayers', render: (n) => n.spellIds?.length ?? '' },
]

const NpcsPage = () => {
	const router = useRouter()
	const {
		items: npcs,
		isLoading,
		error,
		refresh,
	} = useCollection<Npc>('npcs', { sort: 'name' })

	const { items: races, isLoading: racesLoading } = useCollection<Race>('races')
	const { items: classes, isLoading: classesLoading } =
		useCollection<CharacterClass>('classes')
	const { items: deities, isLoading: deitiesLoading } =
		useCollection<Deity>('deities')
	const rows: StoredNpc[] = npcs.map((n) => ({
		...n,
		raceName: namesOf([n.raceId], races),
		// e.g. "Ranger 1, Cleric 1"
		classNames: (n.classes ?? [])
			.map((c) => `${namesOf([c.classId], classes)} ${c.level}`)
			.join(', '),
		deityName: n.deityId ? namesOf([n.deityId], deities) : '',
	}))

	const deleteController = useDeleteRecord<StoredNpc>({
		collectionName: 'npcs',
		deleteFn: collectionService.delete,
		referrerFn: collectionService.findReferrer,
		onSuccess: refresh,
		itemNameProp: 'name',
	})

	const actions: TableRowAction<StoredNpc>[] = [
		{
			label: 'Edit',
			onClick: (r) => router.push(`${URLS.NPCS}/${r._id}/edit`),
			actionType: 'edit',
		},
		{
			label: 'Delete',
			onClick: deleteController.openDeleteModal,
			actionType: 'delete',
		},
	]

	if (isLoading || racesLoading || classesLoading || deitiesLoading) {
		return <SpinnerSection spinnerMessage='Loading NPCs' />
	}

	if (error) {
		return <div>{error}</div>
	}

	return (
		<>
			<Breadcrumbs items={[{ label: 'NPCs' }]} />
			<CreateItemSection href={`${URLS.NPCS}/create`}>
				Create New NPC
			</CreateItemSection>
			<DataTable
				data={rows}
				columns={columns}
				rowKey='_id'
				actions={actions}
				emptyMessage='No NPCs have been created yet. Click on Create New NPC to add the first one.'
			/>
			<ConfirmationModal
				isOpen={deleteController.isModalOpen}
				onClose={deleteController.closeDeleteModal}
				onConfirm={deleteController.handleDelete}
				warning={deleteController.blockedMessage}
				confirmDisabled={!deleteController.canDelete}
				title='Delete NPC'
				message={`Are you sure you want to delete ${deleteController.deleteItem?.name ?? 'this NPC'}?`}
				isDeleting={deleteController.isDeleting}
				confirmButtonText={
					deleteController.isDeleting ? 'Deleting...' : 'Delete'
				}
			/>
		</>
	)
}

export default NpcsPage
