'use client'

import { SelectDropdown, TextInput } from '@/components'
import { useCollection } from '@/hooks'
import type { ConditionLeaf, Skill } from '@/lib/types'
import { parseNumberInput } from '@/lib/utils'

type SkillCheck = Extract<ConditionLeaf, { type: 'SKILL_CHECK' }>

// A skill check's skill and, unless each placement sets it, its target number.
export const SkillCheckFields = ({
	id,
	draft,
	onChange,
}: {
	id: string
	draft: SkillCheck
	onChange: (next: SkillCheck) => void
}) => {
	const { items: skills, isLoading } = useCollection<Skill>('skills', {
		sort: 'name',
	})
	return (
		<>
			<SelectDropdown
				id={`${id}-skill`}
				label='Skill'
				placeholder={isLoading ? 'Loading...' : 'Choose a skill'}
				// Weapon skills are for fights, not checks (DATA-MODEL.md 17.1).
				options={skills
					.filter((s) => s.category !== 'weapons')
					.map((s) => ({ value: s._id, label: s.name }))}
				selectedValue={draft.skillId}
				onSelect={(v) => v && onChange({ ...draft, skillId: String(v) })}
			/>
			{!draft.custom && (
				<TextInput
					id={`${id}-target`}
					label='Target number (blank = having the skill is enough)'
					type='number'
					inputWidth='sm'
					min={1}
					step={1}
					value={
						Number.isNaN(draft.targetNumber) ? '' : (draft.targetNumber ?? '')
					}
					onChange={(e) => {
						const rest = { ...draft }
						delete rest.targetNumber
						const n = parseNumberInput(e.target.value)
						onChange(Number.isNaN(n) ? rest : { ...rest, targetNumber: n })
					}}
				/>
			)}
		</>
	)
}
