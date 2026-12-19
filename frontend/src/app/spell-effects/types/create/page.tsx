'use client'

import { get } from 'react-hook-form'
import { CreateFormLayout, FormInput } from '@/components'
import { useCreateRecord } from '@/hooks'
import { URLS } from '@/lib/constants'
import { taggedService } from '@/lib/services'
import { spellEffectTypeSchema } from '@/schemas'
import { fields } from '@/app/spell-effects/types/fields'

const CreateSpellEffectTypePage = () => {
	const {
		control,
		onSubmit,
		register,
		formState: { errors, isSubmitting },
	} = useCreateRecord({
		collectionName: 'spell_effect_types',
		schema: spellEffectTypeSchema,
		defaultValues: {
			id: '',
			name: '',
			description: '',
		},
		createFn: taggedService.create,
		redirectUrl: URLS.SPELL_EFFECT_TYPES,
		successMessage: () => {
			return 'Effect Type Created'
		},
	})
	return (
		<CreateFormLayout
			title='Create Effect Type'
			isSubmitting={isSubmitting}
			submitText='Create'
			submittingText='Creating...'
			cancelUrl={URLS.SPELL_EFFECT_TYPES}
			breadcrumbs={[
				{ label: 'Effect Types', href: URLS.SPELL_EFFECT_TYPES },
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

export default CreateSpellEffectTypePage
