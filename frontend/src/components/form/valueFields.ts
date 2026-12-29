import type { Path } from 'react-hook-form'
import { CURRENCIES } from '@/lib/constants'
import type { FormField } from '@/lib/types'

// The price fields item, weapon and armor forms share ([Merchants 2]): an
// amount of one currency. The currency has no default; the designer chooses.
export const valueFields = <T extends object>(
	amountLabel = 'Value (0 or blank = worth nothing; a quest item has none)',
): FormField<T>[] => [
	{
		name: 'value.amount' as Path<T>,
		label: amountLabel,
		type: 'number',
		inputWidth: 'xs',
		inputAttrs: { min: 0, step: 1 },
	},
	{
		name: 'value.currency' as Path<T>,
		label: 'Value currency (needed once there is a value)',
		type: 'select',
		placeholder: 'Choose a currency',
		options: CURRENCIES.map((c) => ({
			value: c,
			label: c.charAt(0).toUpperCase() + c.slice(1),
		})),
	},
]
