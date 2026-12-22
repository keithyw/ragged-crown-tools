'use client'

import { useCollection } from '@/hooks'
import type { NpcSkill, Skill } from '@/lib/types'
import { parseNumberInput } from '@/lib/utils'

interface SkillPointsFieldProps {
	label: string
	value: NpcSkill[]
	onChange: (next: NpcSkill[]) => void
}

// Every skill with a points box: a number means the NPC knows it, blank means
// it doesn't (DATA-MODEL.md 22). For short lists: there is no search.
export const SkillPointsField = ({
	label,
	value,
	onChange,
}: SkillPointsFieldProps) => {
	const {
		items: skills,
		isLoading,
		error,
	} = useCollection<Skill>('skills', { sort: 'name' })

	const set = (skillId: string, points: number | undefined) => {
		const rest = value.filter((s) => s.skillId !== skillId)
		onChange(points === undefined ? rest : [...rest, { skillId, points }])
	}
	// Known skills whose record is gone: shown so they can still be removed.
	const missing = value.filter((s) => !skills.some((k) => k._id === s.skillId))

	return (
		<fieldset className='mb-4 rounded border border-gray-300 p-4'>
			<legend className='px-2 text-lg font-semibold text-gray-800'>
				{label}
			</legend>
			{isLoading ? (
				<p className='text-sm text-gray-500'>Loading...</p>
			) : error ? (
				<p className='text-sm text-red-600'>{error}</p>
			) : skills.length === 0 && missing.length === 0 ? (
				<p className='text-sm text-gray-500'>None yet. Create one first.</p>
			) : (
				<>
					{skills.map((k) => (
						<label
							key={k._id}
							title={k.description}
							className='mb-2 flex items-center gap-3 text-sm text-gray-700'
						>
							<span className='w-40 shrink-0 font-bold'>{k.name}</span>
							<input
								type='number'
								placeholder='Not known'
								min={0}
								step={1}
								value={value.find((s) => s.skillId === k._id)?.points ?? ''}
								onChange={(e) => {
									const n = parseNumberInput(e.target.value)
									set(k._id, Number.isNaN(n) ? undefined : n)
								}}
								className='focus:shadow-outline w-28 rounded border px-2 py-1 leading-tight text-gray-700 shadow focus:border-blue-500 focus:outline-none'
							/>
						</label>
					))}
					{missing.map((s) => (
						<p
							key={s.skillId}
							className='mb-2 flex items-center gap-3 text-sm text-red-600'
						>
							(missing skill)
							<button
								type='button'
								onClick={() => set(s.skillId, undefined)}
								className='cursor-pointer underline'
							>
								Remove
							</button>
						</p>
					))}
				</>
			)}
		</fieldset>
	)
}
