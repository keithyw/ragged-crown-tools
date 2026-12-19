'use client'

import { get } from 'react-hook-form'
import { CreateFormLayout, FormInput } from '@/components'
import { useCreateRecord } from '@/hooks'
import { URLS } from '@/lib/constants'
import { taggedService } from '@/lib/services'
import { ethosSchema } from '@/schemas'
import { fields } from '@/app/ethos/fields'

const CreateEthosPage = () => {
	const {
		control,
		onSubmit,
		register,
		formState: { errors, isSubmitting },
	} = useCreateRecord({
		collectionName: 'ethos',
		schema: ethosSchema,
		defaultValues: {
			id: '',
			name: '',
			description: '',
		},
		createFn: taggedService.create,
		redirectUrl: URLS.ETHOS,
		successMessage: () => {
			return 'Ethos Created'
		},
	})
	return (
		<CreateFormLayout
			title='Create Ethos'
			isSubmitting={isSubmitting}
			submitText='Create'
			submittingText='Creating...'
			cancelUrl={URLS.ETHOS}
			breadcrumbs={[{ label: 'Ethos', href: URLS.ETHOS }, { label: 'Create' }]}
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
		</CreateFormLayout>
	)
}

export default CreateEthosPage
