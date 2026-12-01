import type { Path } from 'react-hook-form'
import type { FormField } from '@/lib/types'

// The tag field every definition form and the sprite form share. Add it to a
// form's field config.
export const tagField = <T extends { tags?: string[] }>(): FormField<T> => ({
	name: 'tags' as Path<T>,
	label: 'Tags',
	type: 'tags',
})
