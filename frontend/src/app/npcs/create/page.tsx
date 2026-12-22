'use client'

import { get } from 'react-hook-form'
import { CreateFormLayout, FormInput } from '@/components'
import { useCreateRecord } from '@/hooks'
import { URLS } from '@/lib/constants'
import { taggedService } from '@/lib/services'
import { npcSchema } from '@/schemas'
import { npcDefaults } from '@/app/npcs/defaults'
import { useNpcFields } from '@/app/npcs/useNpcFields'

const CreateNpcPage = () => {
	const {
		control,
		onSubmit,
		register,
		formState: { errors, isSubmitting },
	} = useCreateRecord({
		collectionName: 'npcs',
		schema: npcSchema,
		defaultValues: npcDefaults,
		createFn: taggedService.create,
		redirectUrl: URLS.NPCS,
		successMessage: () => {
			return 'NPC Created'
		},
	})
	const fields = useNpcFields(control)
	return (
		<CreateFormLayout
			title='Create NPC'
			isSubmitting={isSubmitting}
			submitText='Create'
			submittingText='Creating...'
			cancelUrl={URLS.NPCS}
			breadcrumbs={[{ label: 'NPCs', href: URLS.NPCS }, { label: 'Create' }]}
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

export default CreateNpcPage
