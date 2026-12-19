'use client'

import { get } from 'react-hook-form'
import { CreateFormLayout, FormInput } from '@/components'
import { useCreateRecord } from '@/hooks'
import { URLS } from '@/lib/constants'
import { taggedService } from '@/lib/services'
import { deitySchema } from '@/schemas'
import { fields } from '@/app/deities/fields'

const CreateDeityPage = () => {
	const {
		control,
		onSubmit,
		register,
		formState: { errors, isSubmitting },
	} = useCreateRecord({
		collectionName: 'deities',
		schema: deitySchema,
		defaultValues: {
			id: '',
			name: '',
			description: '',
			ethosIds: [],
			traitIds: [],
		},
		createFn: taggedService.create,
		redirectUrl: URLS.DEITIES,
		successMessage: () => {
			return 'Deity Created'
		},
	})
	return (
		<CreateFormLayout
			title='Create Deity'
			isSubmitting={isSubmitting}
			submitText='Create'
			submittingText='Creating...'
			cancelUrl={URLS.DEITIES}
			breadcrumbs={[
				{ label: 'Deities', href: URLS.DEITIES },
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
		</CreateFormLayout>
	)
}

export default CreateDeityPage
