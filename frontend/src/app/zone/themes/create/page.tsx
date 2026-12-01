'use client'

import { get } from 'react-hook-form'
import { CreateFormLayout, FormInput } from '@/components'
import { useCreateRecord } from '@/hooks'
import { URLS } from '@/lib/constants'
import { collectionService } from '@/lib/services'
import { themeSchema } from '@/schemas'
import { fields } from '@/app/zone/themes/fields'

const CreateThemePage = () => {
	const {
		control,
		onSubmit,
		register,
		formState: { errors, isSubmitting },
	} = useCreateRecord({
		collectionName: 'themes',
		schema: themeSchema,
		defaultValues: {
			id: '',
			name: '',
			description: '',
		},
		createFn: collectionService.create,
		redirectUrl: URLS.ZONE_THEMES,
		successMessage: () => {
			return `Theme Created`
		},
	})
	return (
		<CreateFormLayout
			title='Create Theme'
			isSubmitting={isSubmitting}
			submitText='Create'
			submittingText='Creating...'
			cancelUrl={URLS.ZONE_THEMES}
			breadcrumbs={[
				{ label: 'Themes', href: URLS.ZONE_THEMES },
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

export default CreateThemePage
