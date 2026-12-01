import { z } from 'zod'
import { moveWeightProblem, secondLookProblem } from '../lib/constants/objects'
import { altLookSchema, objectDefSchema } from './contentSchemas'

const wholeNumber = (label: string) =>
	z
		.number({ error: `${label} must be a number` })
		.int(`${label} must be a whole number`)
		.min(0, 'Cannot be negative')

// "Same as now" arrives as null (react-hook-form can't hold a picked
// undefined) and is stored as absent.
const optionalBoolean = z
	.boolean()
	.nullable()
	.optional()
	.transform((v) => (v ?? undefined) as boolean | undefined)

// The second look's inputs. Blank, "same as now" and a 0 radius all mean the
// def's own value is kept.
const altLookForm = z
	.object({
		name: z.string().optional(),
		description: z.string().optional(),
		spriteId: z.string().optional(),
		isSolid: optionalBoolean,
		blocksView: optionalBoolean,
		light: z
			.object({ radius: wholeNumber('Light radius').optional() })
			.optional(),
	})
	.transform(({ light, ...rest }) =>
		altLookSchema.parse({
			...rest,
			light: light?.radius ? { radius: light.radius } : undefined,
		}),
	)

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
		altLook: altLookForm.optional(),
	})
	.superRefine((object, ctx) => {
		const why = moveWeightProblem(object)
		if (why) ctx.addIssue({ code: 'custom', path: ['weight'], message: why })
		// Shown under the second look's first field, since the interaction list
		// has nowhere to show an error.
		const look = secondLookProblem(object)
		if (look) {
			ctx.addIssue({ code: 'custom', path: ['altLook', 'name'], message: look })
		}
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
