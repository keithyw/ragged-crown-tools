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
import { SKILL_CATEGORY_LABELS, URLS } from '@/lib/constants'
import { collectionService, StoredDoc } from '@/lib/services'
import { Skill, TableColumn, TableRowAction } from '@/lib/types'

type StoredSkill = StoredDoc<Skill>

const columns: TableColumn<StoredSkill>[] = [
	{ header: 'Name', accessor: 'name' },
	{ header: 'ID', accessor: 'id' },
	{
		header: 'Category',
		render: (r) => SKILL_CATEGORY_LABELS[r.category],
	},
	{ header: 'Weapons', render: (r) => r.weaponTypes?.join(', ') ?? '' },
	{
		header: 'Base price',
		render: (r) => (r.value ? `${r.value.amount} ${r.value.currency}` : ''),
	},
	{ header: 'Tags', render: (r) => r.tags?.join(', ') ?? '' },
]

const SkillsPage = () => {
	const router = useRouter()
	const {
		items: skills,
		isLoading,
		error,
		refresh,
	} = useCollection<Skill>('skills', { sort: 'name' })

	const deleteController = useDeleteRecord<StoredSkill>({
		collectionName: 'skills',
		deleteFn: collectionService.delete,
		referrerFn: collectionService.findReferrer,
		onSuccess: refresh,
		itemNameProp: 'name',
	})

	const actions: TableRowAction<StoredSkill>[] = [
		{
			label: 'Edit',
			onClick: (r) => router.push(`${URLS.SKILLS}/${r._id}/edit`),
			actionType: 'edit',
		},
		{
			label: 'Delete',
			onClick: deleteController.openDeleteModal,
			actionType: 'delete',
		},
	]

	if (isLoading) {
		return <SpinnerSection spinnerMessage='Loading Skills' />
	}

	if (error) {
		return <div>{error}</div>
	}

	return (
		<>
			<Breadcrumbs items={[{ label: 'Skills' }]} />
			<CreateItemSection href={`${URLS.SKILLS}/create`}>
				Create New Skill
			</CreateItemSection>
			<DataTable
				data={skills}
				columns={columns}
				rowKey='_id'
				actions={actions}
				emptyMessage='No skills have been created yet. Click on Create New Skill to add the first one.'
			/>
			<ConfirmationModal
				isOpen={deleteController.isModalOpen}
				onClose={deleteController.closeDeleteModal}
				onConfirm={deleteController.handleDelete}
				warning={deleteController.blockedMessage}
				confirmDisabled={!deleteController.canDelete}
				title='Delete Skill'
				message={`Are you sure you want to delete ${deleteController.deleteItem?.name ?? 'this skill'}?`}
				isDeleting={deleteController.isDeleting}
				confirmButtonText={
					deleteController.isDeleting ? 'Deleting...' : 'Delete'
				}
			/>
		</>
	)
}

export default SkillsPage
