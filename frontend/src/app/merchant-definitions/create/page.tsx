'use client'

import { get } from 'react-hook-form'
import { CreateFormLayout, FormInput } from '@/components'
import { useCreateRecord } from '@/hooks'
import { URLS } from '@/lib/constants'
import { taggedService } from '@/lib/services'
import { merchantDefinitionSchema } from '@/schemas'
import { fields } from '@/app/merchant-definitions/fields'

const CreateMerchantDefinitionPage = () => {
	const {
		control,
		onSubmit,
		register,
		formState: { errors, isSubmitting },
	} = useCreateRecord({
		collectionName: 'merchants',
		schema: merchantDefinitionSchema,
		defaultValues: {
			kind: 'merchant', // not a visible field, but submitted with the form
			id: '',
			name: '',
			// The backfill glyph, so a def can be saved before it has a sprite.
			glyph: { symbol: '??', color: 'text-white', bg: 'bg-black' },
			description: '',
		},
		createFn: taggedService.create,
		redirectUrl: URLS.MERCHANT_DEFINITIONS,
		successMessage: () => {
			return `Merchant Definition Created`
		},
	})
	return (
		<CreateFormLayout
			title='Create Merchant Definition'
			isSubmitting={isSubmitting}
			submitText='Create'
			submittingText='Creating...'
			cancelUrl={URLS.MERCHANT_DEFINITIONS}
			breadcrumbs={[
				{ label: 'Merchant Definitions', href: URLS.MERCHANT_DEFINITIONS },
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

export default CreateMerchantDefinitionPage
