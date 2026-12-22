import { useWatch, type Control } from 'react-hook-form'
import { useCollection } from '@/hooks'
import { PRAYER_CLASS_ID } from '@/lib/constants'
import type { CharacterClass } from '@/lib/types'
import type { NpcFormData } from '@/schemas'
import { fields } from '@/app/npcs/fields'

// The form's fields, without the prayers until the Classes box, as it stands
// now and before saving, holds the class that casts them (DATA-MODEL.md 22).
export const useNpcFields = (control: Control<NpcFormData>) => {
	const { items: classes } = useCollection<CharacterClass>('classes')
	const picked = useWatch({ control, name: 'classes' })
	const casterId = classes.find((c) => c.id === PRAYER_CLASS_ID)?._id
	const casts = !!casterId && !!picked?.some((c) => c.classId === casterId)
	return casts ? fields : fields.filter((f) => f.name !== 'spellIds')
}
