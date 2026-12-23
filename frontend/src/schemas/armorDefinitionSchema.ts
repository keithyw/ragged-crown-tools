import { z } from 'zod'
import type { ItemValue } from '../lib/types/defs'
import { armorDefSchema } from './contentSchemas'
import { addValueIssues, saveValue, valueFormSchema } from './valueForm'

// The armor form: the stored armor def, plus a required legacy id (the edit
// hook needs one). The transform leaves a quest flag that is off out
// ("absent = false"), not saved as false.
export const armorDefinitionSchema = armorDefSchema
	.extend({
		id: z
			.string()
			.trim()
			.min(1, 'ID is required')
			.regex(/^[A-Za-z0-9_-]+$/, 'Letters, numbers, - and _ only'), // user generated for now
		value: valueFormSchema,
	})
	.superRefine(addValueIssues)
	.transform((a): Omit<typeof a, 'value'> & { value?: ItemValue } => ({
		...a,
		value: saveValue(a.value),
		isQuestItem: a.isQuestItem || undefined,
	}))

export type ArmorDefinitionFormData = z.infer<typeof armorDefinitionSchema>
