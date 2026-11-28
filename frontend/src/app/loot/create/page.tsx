'use client'

import { get } from 'react-hook-form'
import { CreateFormLayout, FormInput, LootDrawList } from '@/components'
import { useCreateRecord } from '@/hooks'
import { URLS } from '@/lib/constants'
import { collectionService } from '@/lib/services'
import { lootTableSchema } from '@/schemas'
import { defaultValues } from '@/app/loot/defaults'
import { fields } from '@/app/loot/fields'

const CreateLootTablePage = () => {
	const {
		control,
		onSubmit,
		register,
		formState: { errors, isSubmitting },
	} = useCreateRecord({
		collectionName: 'loot_tables',
		schema: lootTableSchema,
		defaultValues,
		createFn: collectionService.create,
		redirectUrl: URLS.LOOT_TABLES,
		successMessage: () => 'Loot Table Created',
	})

	return (
		<CreateFormLayout
			title='Create Loot Table'
			isSubmitting={isSubmitting}
			submitText='Create'
			submittingText='Creating...'
			cancelUrl={URLS.LOOT_TABLES}
			breadcrumbs={[
				{ label: 'Loot Tables', href: URLS.LOOT_TABLES },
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
			<LootDrawList control={control} />
		</CreateFormLayout>
	)
}

export default CreateLootTablePage
