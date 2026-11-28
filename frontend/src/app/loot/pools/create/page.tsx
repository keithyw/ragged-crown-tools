'use client'

import { get } from 'react-hook-form'
import { CreateFormLayout, FormInput, PoolEntryList } from '@/components'
import { useCreateRecord } from '@/hooks'
import { URLS } from '@/lib/constants'
import { collectionService } from '@/lib/services'
import { itemPoolSchema } from '@/schemas'
import { defaultValues } from '@/app/loot/pools/defaults'
import { fields } from '@/app/loot/pools/fields'

const CreateItemPoolPage = () => {
	const {
		control,
		onSubmit,
		register,
		formState: { errors, isSubmitting },
	} = useCreateRecord({
		collectionName: 'loot_tables',
		schema: itemPoolSchema,
		defaultValues,
		createFn: collectionService.create,
		redirectUrl: URLS.LOOT_POOLS,
		successMessage: () => 'Item Pool Created',
	})

	return (
		<CreateFormLayout
			title='Create Item Pool'
			isSubmitting={isSubmitting}
			submitText='Create'
			submittingText='Creating...'
			cancelUrl={URLS.LOOT_POOLS}
			breadcrumbs={[
				{ label: 'Item Pools', href: URLS.LOOT_POOLS },
				{ label: 'Create' },
			]}
			handleSubmit={onSubmit}
		>
			{fields.map((f, idx) => (
				<FormInput
					key={idx}
					control={control}
					field={f}
					register={register}
					errorMessage={get(errors, f.name)?.message}
				/>
			))}
			<PoolEntryList control={control} />
		</CreateFormLayout>
	)
}

export default CreateItemPoolPage
