'use client'

import { get } from 'react-hook-form'
import { CreateFormLayout, FormInput } from '@/components'
import { useCreateRecord } from '@/hooks'
import { URLS } from '@/lib/constants'
import { taggedService } from '@/lib/services'
import { characterClassSchema } from '@/schemas'
import { fields } from '@/app/classes/fields'

const CreateClassPage = () => {
	const {
		control,
		onSubmit,
		register,
		formState: { errors, isSubmitting },
	} = useCreateRecord({
		collectionName: 'classes',
		schema: characterClassSchema,
		defaultValues: {
			id: '',
			name: '',
			description: '',
			tier: 'core',
			pointCost: 1,
			connectedIds: [],
			skillIds: [],
			traitIds: [],
			ethosIds: [],
		},
		createFn: taggedService.create,
		redirectUrl: URLS.CLASSES,
		successMessage: () => {
			return 'Class Created'
		},
	})
	return (
		<CreateFormLayout
			title='Create Class'
			isSubmitting={isSubmitting}
			submitText='Create'
			submittingText='Creating...'
			cancelUrl={URLS.CLASSES}
			breadcrumbs={[
				{ label: 'Classes', href: URLS.CLASSES },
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

export default CreateClassPage
