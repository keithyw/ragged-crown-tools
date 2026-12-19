'use client'

import { get } from 'react-hook-form'
import { CreateFormLayout, FormInput } from '@/components'
import { useCreateRecord } from '@/hooks'
import { URLS } from '@/lib/constants'
import { taggedService } from '@/lib/services'
import { traitSchema } from '@/schemas'
import { fields } from '@/app/traits/fields'

const CreateTraitPage = () => {
	const {
		control,
		onSubmit,
		register,
		formState: { errors, isSubmitting },
	} = useCreateRecord({
		collectionName: 'traits',
		schema: traitSchema,
		defaultValues: {
			id: '',
			name: '',
			description: '',
			isActive: false,
			effectIds: [],
		},
		createFn: taggedService.create,
		redirectUrl: URLS.TRAITS,
		successMessage: () => {
			return 'Trait Created'
		},
	})
	return (
		<CreateFormLayout
			title='Create Trait'
			isSubmitting={isSubmitting}
			submitText='Create'
			submittingText='Creating...'
			cancelUrl={URLS.TRAITS}
			breadcrumbs={[
				{ label: 'Traits', href: URLS.TRAITS },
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

export default CreateTraitPage
