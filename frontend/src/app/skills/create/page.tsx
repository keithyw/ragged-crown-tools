'use client'

import { get } from 'react-hook-form'
import { CreateFormLayout, FormInput } from '@/components'
import { useCreateRecord } from '@/hooks'
import { URLS } from '@/lib/constants'
import { taggedService } from '@/lib/services'
import { skillFormSchema } from '@/schemas'
import { useSkillFields } from '@/app/skills/useSkillFields'

const CreateSkillPage = () => {
	const {
		control,
		onSubmit,
		register,
		formState: { errors, isSubmitting },
	} = useCreateRecord({
		collectionName: 'skills',
		schema: skillFormSchema,
		defaultValues: {
			id: '',
			name: '',
			description: '',
			category: 'weapons',
			weaponTypes: [],
		},
		createFn: taggedService.create,
		redirectUrl: URLS.SKILLS,
		successMessage: () => {
			return 'Skill Created'
		},
	})
	const fields = useSkillFields(control)
	return (
		<CreateFormLayout
			title='Create Skill'
			isSubmitting={isSubmitting}
			submitText='Create'
			submittingText='Creating...'
			cancelUrl={URLS.SKILLS}
			breadcrumbs={[
				{ label: 'Skills', href: URLS.SKILLS },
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

export default CreateSkillPage
