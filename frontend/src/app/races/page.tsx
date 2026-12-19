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
import { ATTRIBUTES, URLS } from '@/lib/constants'
import { collectionService, StoredDoc } from '@/lib/services'
import { Race, Skill, TableColumn, TableRowAction, Trait } from '@/lib/types'
import { namesOf } from '@/lib/utils'

// A race with the names of its traits and skills filled in for the table.
type StoredRace = StoredDoc<Race> & { traitNames: string; skillNames: string }

// Only what differs from the standard, e.g. "STR 6 (2-17)".
const describeAttributes = (r: StoredRace) =>
	ATTRIBUTES.flatMap((a) => {
		const v = r.attributes?.[a.value]
		if (!v) return []
		const range = v.min || v.max ? ` (${v.min ?? '-'}-${v.max ?? '-'})` : ''
		return [`${a.label.slice(0, 3).toUpperCase()} ${v.base ?? '-'}${range}`]
	}).join(', ')

const columns: TableColumn<StoredRace>[] = [
	{ header: 'Name', accessor: 'name' },
	{ header: 'ID', accessor: 'id' },
	{ header: 'Tags', render: (r) => r.tags?.join(', ') ?? '' },
	{
		header: 'Starting age',
		render: (r) => `${r.startingAge.min}-${r.startingAge.max}`,
	},
	{ header: 'Attributes', render: describeAttributes },
	{ header: 'Traits', render: (r) => r.traitNames },
	{ header: 'Starting skills', render: (r) => r.skillNames },
]

const RacesPage = () => {
	const router = useRouter()
	const {
		items: races,
		isLoading,
		error,
		refresh,
	} = useCollection<Race>('races', { sort: 'name' })

	const { items: traits, isLoading: traitsLoading } =
		useCollection<Trait>('traits')
	const { items: skills, isLoading: skillsLoading } =
		useCollection<Skill>('skills')
	const rows: StoredRace[] = races.map((r) => ({
		...r,
		traitNames: namesOf(r.traitIds, traits),
		skillNames: namesOf(r.skillIds, skills),
	}))

	const deleteController = useDeleteRecord<StoredRace>({
		collectionName: 'races',
		deleteFn: collectionService.delete,
		referrerFn: collectionService.findReferrer,
		onSuccess: refresh,
		itemNameProp: 'name',
	})

	const actions: TableRowAction<StoredRace>[] = [
		{
			label: 'Edit',
			onClick: (r) => router.push(`${URLS.RACES}/${r._id}/edit`),
			actionType: 'edit',
		},
		{
			label: 'Delete',
			onClick: deleteController.openDeleteModal,
			actionType: 'delete',
		},
	]

	if (isLoading || traitsLoading || skillsLoading) {
		return <SpinnerSection spinnerMessage='Loading Races' />
	}

	if (error) {
		return <div>{error}</div>
	}

	return (
		<>
			<Breadcrumbs items={[{ label: 'Races' }]} />
			<CreateItemSection href={`${URLS.RACES}/create`}>
				Create New Race
			</CreateItemSection>
			<DataTable
				data={rows}
				columns={columns}
				rowKey='_id'
				actions={actions}
				emptyMessage='No races have been created yet. Click on Create New Race to add the first one.'
			/>
			<ConfirmationModal
				isOpen={deleteController.isModalOpen}
				onClose={deleteController.closeDeleteModal}
				onConfirm={deleteController.handleDelete}
				warning={deleteController.blockedMessage}
				confirmDisabled={!deleteController.canDelete}
				title='Delete Race'
				message={`Are you sure you want to delete ${deleteController.deleteItem?.name ?? 'this race'}?`}
				isDeleting={deleteController.isDeleting}
				confirmButtonText={
					deleteController.isDeleting ? 'Deleting...' : 'Delete'
				}
			/>
		</>
	)
}

export default RacesPage
