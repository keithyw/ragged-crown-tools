import { z } from 'zod'
import { merchantDefSchema } from './contentSchemas'

// The merchant form: the stored merchant def, plus a required legacy id (the
// edit hook needs one).
export const merchantDefinitionSchema = merchantDefSchema.extend({
	id: z
		.string()
		.trim()
		.min(1, 'ID is required')
		.regex(/^[A-Za-z0-9_-]+$/, 'Letters, numbers, - and _ only'),
})

export type MerchantDefinitionFormData = z.infer<
	typeof merchantDefinitionSchema
>
