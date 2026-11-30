'use client'

import { Controller, get } from 'react-hook-form'
import { CreateFormLayout, FormInput, InteractionsEditor } from '@/components'
import { useCreateRecord } from '@/hooks'
import { URLS } from '@/lib/constants'
import { collectionService } from '@/lib/services'
import { itemDefinitionSchema } from '@/schemas'
import { fields } from '@/app/item-definitions/fields'

const CreateItemDefinitionPage = () => {
	const {
		control,
		onSubmit,
		register,
		formState: { errors, isSubmitting },
	} = useCreateRecord({
		collectionName: 'items',
		schema: itemDefinitionSchema,
		defaultValues: {
			kind: 'item', // not a visible field, but submitted with the form
			id: '',
			name: '',
			// The backfill glyph, so a def can be saved before it has a sprite.
			glyph: { symbol: '??', color: 'text-white', bg: 'bg-black' },
			isQuestItem: false,
			isCurrency: false,
			isFood: false,
			container: { capacity: 0, maxDepth: 0 },
			light: { radius: 0, minutes: 0, isRefillable: false },
			description: '',
		},
		createFn: collectionService.create,
		redirectUrl: URLS.ITEM_DEFINITIONS,
		successMessage: () => {
			return `Item Definition Created`
		},
	})
	return (
		<CreateFormLayout
			title='Create Item Definition'
			isSubmitting={isSubmitting}
			submitText='Create'
			submittingText='Creating...'
			cancelUrl={URLS.ITEM_DEFINITIONS}
			breadcrumbs={[
				{ label: 'Item Definitions', href: URLS.ITEM_DEFINITIONS },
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
			<Controller
				name='interactions'
				control={control}
				render={({ field }) => (
					<InteractionsEditor
						forItem
						value={field.value}
						onChange={field.onChange}
					/>
				)}
			/>
		</CreateFormLayout>
	)
}

export default CreateItemDefinitionPage
