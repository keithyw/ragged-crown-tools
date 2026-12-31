import { useWatch, type Control } from 'react-hook-form'
import type { SkillFormData } from '@/schemas'
import { fields } from '@/app/skills/fields'

// The form's fields, with the weapons only while the category, as it stands now
// and before saving, is Weapons (DATA-MODEL.md 17.1).
export const useSkillFields = (control: Control<SkillFormData>) => {
	const category = useWatch({ control, name: 'category' })
	return category === 'weapons'
		? fields
		: fields.filter((f) => f.name !== 'weaponTypes')
}
