'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import {
	Breadcrumbs,
	ConfirmationModal,
	CreateItemSection,
	SpinnerSection,
	TileCard,
	MerchantInspector,
} from '@/components'
import { useCollection, useDeleteRecord } from '@/hooks'
import { URLS } from '@/lib/constants'
import { collectionService, StoredDoc } from '@/lib/services'
import { MerchantDef } from '@/lib/types'

const MerchantDefinitionsPage = () => {
	const router = useRouter()
	const [selected, setSelected] = useState<StoredDoc<MerchantDef> | null>(null)
	const {
		items: merchantDefs,
		isLoading,
		error,
		refresh,
	} = useCollection<MerchantDef>('merchants')

	const deleteController = useDeleteRecord<StoredDoc<MerchantDef>>({
		collectionName: 'merchants',
		deleteFn: collectionService.delete,
		referrerFn: collectionService.findReferrer,
		onSuccess: refresh,
		itemNameProp: 'name',
	})

	if (isLoading) {
		return <SpinnerSection spinnerMessage='Loading Merchants' />
	}

	if (error) {
		return <div>{error}</div>
	}

	return (
		<>
			<Breadcrumbs items={[{ label: 'Merchant Definitions' }]} />
			<CreateItemSection href={`${URLS.MERCHANT_DEFINITIONS}/create`}>
				Create Merchant Definition
			</CreateItemSection>
			{merchantDefs.length > 0 && (
				<div className='grid items-start gap-6 lg:grid-cols-[1fr_16rem]'>
					<div className='grid grid-cols-[repeat(auto-fill,7rem)] content-start gap-4'>
						{merchantDefs.map((d) => (
							<TileCard
								key={d._id}
								tile={d}
								selected={selected?._id === d._id}
								onSelect={() => setSelected(d)}
								onOpen={() =>
									router.push(`${URLS.MERCHANT_DEFINITIONS}/${d._id}/edit`)
								}
							/>
						))}
					</div>

					<aside className='sticky top-4 max-h-[calc(100vh-2rem)] overflow-y-auto rounded border border-gray-200 bg-white p-4 text-gray-900 shadow'>
						{selected ? (
							<MerchantInspector
								merchant={selected}
								onEdit={() =>
									router.push(
										`${URLS.MERCHANT_DEFINITIONS}/${selected._id}/edit`,
									)
								}
								onDelete={() => {
									deleteController.openDeleteModal(selected)
									setSelected(null)
								}}
							/>
						) : (
							<p className='text-sm text-gray-500'>
								Select a merchant to see its details.
							</p>
						)}
					</aside>
				</div>
			)}
			{merchantDefs.length === 0 && (
				<div className='w-full font-bold text-gray-900'>
					No Merchant Definitions have been created yet. Click on{' '}
					<em>Create Merchant Definition</em> to start generating new merchant
					definitions.
				</div>
			)}
			<ConfirmationModal
				isOpen={deleteController.isModalOpen}
				onClose={deleteController.closeDeleteModal}
				onConfirm={deleteController.handleDelete}
				warning={deleteController.blockedMessage}
				confirmDisabled={!deleteController.canDelete}
				title='Delete Merchant Def'
				message={`Are you sure you want to delete this merchant?`}
				isDeleting={deleteController.isDeleting}
				confirmButtonText={
					deleteController.isDeleting ? 'Deleting...' : 'Delete'
				}
			/>
		</>
	)
}

export default MerchantDefinitionsPage
