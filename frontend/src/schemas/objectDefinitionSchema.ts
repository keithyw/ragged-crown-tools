import { z } from 'zod'
import { moveWeightProblem } from '../lib/constants/objects'
import { objectDefSchema } from './contentSchemas'

const wholeNumber = (label: string) =>
	z
		.number({ error: `${label} must be a number` })
		.int(`${label} must be a whole number`)
		.min(0, 'Cannot be negative')

// The object form: the stored object def, plus a required legacy id (the edit
// hook needs one), and the container's two inputs and the light's radius, which
// default to 0.
// The transform turns the form's shape back into the stored one:
//   - capacity 0 means "not a container", so the container is left out
//   - a 0 or blank light radius means no light, so the light is left out
//   - moveCost only applies to spaces, so a solid object doesn't keep one
//   - an empty interactions list is left out
//   - isInvisible is stored only when true
// A moveable object needs a weight.
export const objectDefinitionSchema = objectDefSchema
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
		light: z
			.object({ radius: wholeNumber('Light radius').optional() })
			.optional(),
	})
	.superRefine((object, ctx) => {
		const why = moveWeightProblem(object)
		if (why) ctx.addIssue({ code: 'custom', path: ['weight'], message: why })
	})
	.transform(
		({
			container,
			light,
			isSolid,
			isInvisible,
			moveCost,
			interactions,
			...rest
		}) => ({
			...rest,
			isSolid,
			// Typed as the input's boolean so the form keeps a plain checkbox.
			isInvisible: (isInvisible || undefined) as boolean | undefined,
			moveCost: isSolid ? undefined : moveCost,
			container: container && container.capacity > 0 ? container : undefined,
			light: light?.radius ? { radius: light.radius } : undefined,
			// No interactions is saved as no key, not an empty array.
			interactions: interactions?.length ? interactions : undefined,
		}),
	)

export type ObjectDefinitionFormData = z.infer<typeof objectDefinitionSchema>
