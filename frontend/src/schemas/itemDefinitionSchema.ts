import { z } from 'zod'
import type { ItemLightSpec, ItemValue } from '@/lib/types'
import { currencyIdProblem } from '../lib/constants/currency'
import { ammoProblem, itemUseProblems } from '../lib/constants/items'
import { itemDefSchema } from './contentSchemas'
import { addValueIssues, saveValue, valueFormSchema } from './valueForm'

const wholeNumber = (label: string) =>
	z
		.number({ error: `${label} must be a number` })
		.int(`${label} must be a whole number`)
		.min(0, 'Cannot be negative')

// The item form: the stored item def, plus a required legacy id (the edit hook
// needs one), the container as two inputs that default to 0, and the light's
// inputs. Same idea as the object form: capacity 0 means "not a container" and
// radius 0 "not a light", so each is left out.
export const itemDefinitionSchema = itemDefSchema
	.extend({
		id: z
			.string()
			.trim()
			.min(1, 'ID is required')
			.regex(/^[A-Za-z0-9_-]+$/, 'Letters, numbers, - and _ only'), // user generated for now
		container: z
			.object({
				capacity: wholeNumber('Capacity'),
				maxDepth: wholeNumber('Depth'),
			})
			.optional(),
		value: valueFormSchema,
		light: z
			.object({
				radius: wholeNumber('Light radius').optional(),
				minutes: wholeNumber('Minutes').optional(),
				isRefillable: z.boolean().optional(),
			})
			.optional(),
	})
	.superRefine((item, ctx) => {
		const light = item.light?.radius ? item.light : undefined
		if (light && !light.minutes) {
			ctx.addIssue({
				code: 'custom',
				path: ['light', 'minutes'],
				message: 'Enter how many minutes it burns',
			})
		}
		// Shown under the radius, which is what a use or lit sprite is missing.
		for (const problem of itemUseProblems({ ...item, light })) {
			ctx.addIssue({
				code: 'custom',
				path: ['light', 'radius'],
				message: problem.message,
			})
		}
		addValueIssues(item, ctx)
		const ammo = ammoProblem(item)
		if (ammo) {
			ctx.addIssue({ code: 'custom', path: ['maxQuantity'], message: ammo })
		}
		const why = item.isCurrency && currencyIdProblem(item.id)
		if (why) ctx.addIssue({ code: 'custom', path: ['id'], message: why })
	})
	// Typed as its own input, so the form keeps a plain boolean for the flags.
	// Only the light is retyped: it comes out as the stored one.
	.transform((item) => {
		const { light } = item
		const saved: Omit<typeof item, 'light' | 'value'> & {
			light?: ItemLightSpec
			value?: ItemValue
		} = {
			...item,
			value: saveValue(item.value),
			// A flag that is off is left out ("absent = false"), not saved as false.
			isQuestItem: item.isQuestItem || undefined,
			isCurrency: item.isCurrency || undefined,
			container:
				item.container && item.container.capacity > 0
					? item.container
					: undefined,
			light: light?.radius
				? {
						radius: light.radius,
						minutes: light.minutes ?? 0, // checked above
						isRefillable: (light.isRefillable || undefined) as
							boolean | undefined,
					}
				: undefined,
			// No uses is saved as no key, not an empty array.
			interactions: item.interactions?.length ? item.interactions : undefined,
		}
		return saved
	})

export type ItemDefinitionFormData = z.infer<typeof itemDefinitionSchema>
