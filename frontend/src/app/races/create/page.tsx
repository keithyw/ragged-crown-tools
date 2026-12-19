'use client'

import { get } from 'react-hook-form'
import { CreateFormLayout, FormInput } from '@/components'
import { useCreateRecord } from '@/hooks'
import { standardAttributes, URLS } from '@/lib/constants'
import { taggedService } from '@/lib/services'
import { raceSchema } from '@/schemas'
import { fields } from '@/app/races/fields'

const CreateRacePage = () => {
	const {
		control,
		onSubmit,
		register,
		formState: { errors, isSubmitting },
	} = useCreateRecord({
		collectionName: 'races',
		schema: raceSchema,
		defaultValues: {
			id: '',
			name: '',
			description: '',
			attributes: standardAttributes(),
			// The human range; the other races change it.
			startingAge: { min: 15, max: 18 },
			traitIds: [],
			skillIds: [],
		},
		createFn: taggedService.create,
		redirectUrl: URLS.RACES,
		successMessage: () => {
			return `Race Created`
		},
	})
	return (
		<CreateFormLayout
			title='Create Race'
			isSubmitting={isSubmitting}
			submitText='Create'
			submittingText='Creating...'
			cancelUrl={URLS.RACES}
			breadcrumbs={[{ label: 'Races', href: URLS.RACES }, { label: 'Create' }]}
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

export default CreateRacePage
