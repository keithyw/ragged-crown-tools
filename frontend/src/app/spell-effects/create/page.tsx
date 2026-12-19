'use client'

import { get } from 'react-hook-form'
import { CreateFormLayout, FormInput } from '@/components'
import { useCreateRecord } from '@/hooks'
import { URLS } from '@/lib/constants'
import { taggedService } from '@/lib/services'
import { spellEffectSchema } from '@/schemas'
import { fields } from '@/app/spell-effects/fields'

const CreateSpellEffectPage = () => {
	const {
		control,
		onSubmit,
		register,
		formState: { errors, isSubmitting },
	} = useCreateRecord({
		collectionName: 'spell_effects',
		schema: spellEffectSchema,
		defaultValues: {
			id: '',
			name: '',
			description: '',
			typeIds: [],
		},
		createFn: taggedService.create,
		redirectUrl: URLS.SPELL_EFFECTS,
		successMessage: () => {
			return 'Spell Effect Created'
		},
	})
	return (
		<CreateFormLayout
			title='Create Spell Effect'
			isSubmitting={isSubmitting}
			submitText='Create'
			submittingText='Creating...'
			cancelUrl={URLS.SPELL_EFFECTS}
			breadcrumbs={[
				{ label: 'Spell Effects', href: URLS.SPELL_EFFECTS },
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

export default CreateSpellEffectPage
