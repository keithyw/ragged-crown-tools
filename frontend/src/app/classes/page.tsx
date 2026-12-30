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
import {
	ATTRIBUTES,
	CLASS_TIER_LABELS,
	SKILL_POINT_LABELS,
	SKILL_POINT_POOLS,
	URLS,
} from '@/lib/constants'
import { collectionService, StoredDoc } from '@/lib/services'
import {
	CharacterClass,
	Ethos,
	Skill,
	TableColumn,
	TableRowAction,
	Trait,
} from '@/lib/types'
import { namesOf } from '@/lib/utils'

// A class with the names of everything it points at filled in for the table.
type StoredClass = StoredDoc<CharacterClass> & {
	connectedNames: string
	skillNames: string
	traitNames: string
	ethosNames: string
}

// e.g. "STR 12, CON 10"
const describeMinimums = (c: StoredClass) =>
	ATTRIBUTES.flatMap((a) => {
		const min = c.minimums?.[a.value]
		return min ? [`${a.label.slice(0, 3).toUpperCase()} ${min}`] : []
	}).join(', ')

// e.g. "Weapons 4, Free 1"
const describeSkillPoints = (c: StoredClass) =>
	SKILL_POINT_POOLS.flatMap((p) => {
		const points = c.skillPoints?.[p]
		return points ? [`${SKILL_POINT_LABELS[p]} ${points}`] : []
	}).join(', ')

const columns: TableColumn<StoredClass>[] = [
	{ header: 'Name', accessor: 'name' },
	{ header: 'ID', accessor: 'id' },
	{ header: 'Tier', render: (c) => CLASS_TIER_LABELS[c.tier] },
	{ header: 'Cost', accessor: 'pointCost' },
	{ header: 'Levels per attack die', accessor: 'levelsPerAttackDie' },
	{ header: 'XP %', accessor: 'xpPercent' },
	{ header: 'HP per level', accessor: 'hpPerLevel' },
	{
		header: 'SP per level',
		render: (c) => (c.spPerLevel ? `${c.spPerLevel} (${c.spAttribute})` : ''),
	},
	{ header: 'Skill points', render: describeSkillPoints },
	{ header: 'Connected to', render: (c) => c.connectedNames },
	{ header: 'Skills', render: (c) => c.skillNames },
	{ header: 'Traits', render: (c) => c.traitNames },
	{ header: 'Ethos', render: (c) => c.ethosNames },
	{ header: 'Prohibits', render: (c) => c.prohibitedTags?.join(', ') ?? '' },
	{ header: 'Minimums', render: describeMinimums },
]

const ClassesPage = () => {
	const router = useRouter()
	const {
		items: classes,
		isLoading,
		error,
		refresh,
	} = useCollection<CharacterClass>('classes', { sort: 'name' })

	const { items: skills, isLoading: skillsLoading } =
		useCollection<Skill>('skills')
	const { items: traits, isLoading: traitsLoading } =
		useCollection<Trait>('traits')
	const { items: ethosList, isLoading: ethosLoading } =
		useCollection<Ethos>('ethos')
	const rows: StoredClass[] = classes.map((c) => ({
		...c,
		connectedNames: namesOf(c.connectedIds, classes),
		skillNames: namesOf(c.skillIds, skills),
		traitNames: namesOf(c.traitIds, traits),
		ethosNames: namesOf(c.ethosIds, ethosList),
	}))

	const deleteController = useDeleteRecord<StoredClass>({
		collectionName: 'classes',
		deleteFn: collectionService.delete,
		referrerFn: collectionService.findReferrer,
		onSuccess: refresh,
		itemNameProp: 'name',
	})

	const actions: TableRowAction<StoredClass>[] = [
		{
			label: 'Edit',
			onClick: (r) => router.push(`${URLS.CLASSES}/${r._id}/edit`),
			actionType: 'edit',
		},
		{
			label: 'Delete',
			onClick: deleteController.openDeleteModal,
			actionType: 'delete',
		},
	]

	if (isLoading || skillsLoading || traitsLoading || ethosLoading) {
		return <SpinnerSection spinnerMessage='Loading Classes' />
	}

	if (error) {
		return <div>{error}</div>
	}

	return (
		<>
			<Breadcrumbs items={[{ label: 'Classes' }]} />
			<CreateItemSection href={`${URLS.CLASSES}/create`}>
				Create New Class
			</CreateItemSection>
			<DataTable
				data={rows}
				columns={columns}
				rowKey='_id'
				actions={actions}
				emptyMessage='No classes have been created yet. Click on Create New Class to add the first one.'
			/>
			<ConfirmationModal
				isOpen={deleteController.isModalOpen}
				onClose={deleteController.closeDeleteModal}
				onConfirm={deleteController.handleDelete}
				warning={deleteController.blockedMessage}
				confirmDisabled={!deleteController.canDelete}
				title='Delete Class'
				message={`Are you sure you want to delete ${deleteController.deleteItem?.name ?? 'this class'}?`}
				isDeleting={deleteController.isDeleting}
				confirmButtonText={
					deleteController.isDeleting ? 'Deleting...' : 'Delete'
				}
			/>
		</>
	)
}

export default ClassesPage
