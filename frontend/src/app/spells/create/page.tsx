'use client'

import { get } from 'react-hook-form'
import { CreateFormLayout, FormInput } from '@/components'
import { useCreateRecord } from '@/hooks'
import { URLS } from '@/lib/constants'
import { taggedService } from '@/lib/services'
import { spellSchema } from '@/schemas'
import { fields, spellDefaults } from '@/app/spells/fields'

const CreateSpellPage = () => {
	const {
		control,
		onSubmit,
		register,
		formState: { errors, isSubmitting },
	} = useCreateRecord({
		collectionName: 'spells',
		schema: spellSchema,
		defaultValues: spellDefaults,
		createFn: taggedService.create,
		redirectUrl: URLS.SPELLS,
		successMessage: () => {
			return 'Spell Created'
		},
	})
	return (
		<CreateFormLayout
			title='Create Spell'
			isSubmitting={isSubmitting}
			submitText='Create'
			submittingText='Creating...'
			cancelUrl={URLS.SPELLS}
			breadcrumbs={[
				{ label: 'Spells', href: URLS.SPELLS },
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

export default CreateSpellPage
