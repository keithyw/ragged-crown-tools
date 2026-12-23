import { z } from 'zod'
import { CURRENCIES, valueProblem } from '../lib/constants/currency'
import type { ItemValue } from '../lib/types/defs'

// The price as the item, weapon and armor forms hold it ([Merchants 2]): an
// amount that may be blank or 0 (no value) and a currency the designer must
// choose, left blank until they do. Saved as the stored `value`, or left out.
export const valueFormSchema = z
	.object({
		amount: z
			.number({ error: 'Value must be a number' })
			.int('Value must be a whole number')
			.min(0, 'Cannot be negative')
			.optional(),
		currency: z.preprocess(
			(v) => v || undefined,
			z.enum(CURRENCIES).optional(),
		),
	})
	.optional()

type ValueForm = z.infer<typeof valueFormSchema>

// A value needs a currency, and a quest item can't have one.
export const addValueIssues = (
	def: { isQuestItem?: boolean; value?: ValueForm },
	ctx: z.RefinementCtx,
) => {
	const amount = def.value?.amount ?? 0
	if (amount > 0 && !def.value?.currency) {
		ctx.addIssue({
			code: 'custom',
			path: ['value', 'currency'],
			message: 'Choose a currency',
		})
	}
	const why = amount > 0 && valueProblem({ ...def, value: def.value })
	if (why) {
		ctx.addIssue({ code: 'custom', path: ['value', 'amount'], message: why })
	}
}

export const saveValue = (v: ValueForm): ItemValue | undefined =>
	v?.amount && v.currency
		? { amount: v.amount, currency: v.currency }
		: undefined
