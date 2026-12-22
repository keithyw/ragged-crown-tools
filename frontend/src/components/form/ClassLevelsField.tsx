'use client'

import { useCollection } from '@/hooks'
import type { CharacterClass, NpcClass } from '@/lib/types'
import { parseNumberInput } from '@/lib/utils'

interface ClassLevelsFieldProps {
	label: string
	value: NpcClass[]
	onChange: (next: NpcClass[]) => void
}

const inputClass =
	'focus:shadow-outline w-24 rounded border px-2 py-1 leading-tight text-gray-700 shadow focus:border-blue-500 focus:outline-none'

// Every class with a level and an XP box (DATA-MODEL.md 22): a level means the
// NPC has the class, blank means it doesn't. Each class keeps its own XP.
export const ClassLevelsField = ({
	label,
	value,
	onChange,
}: ClassLevelsFieldProps) => {
	const {
		items: classes,
		isLoading,
		error,
	} = useCollection<CharacterClass>('classes', { sort: 'name' })

	const set = (classId: string, patch: Partial<NpcClass> | null) => {
		const current = value.find((c) => c.classId === classId)
		const rest = value.filter((c) => c.classId !== classId)
		if (patch === null) return onChange(rest)
		onChange([...rest, { classId, level: 1, xp: 0, ...current, ...patch }])
	}
	// Classes whose record is gone: shown so they can still be removed.
	const missing = value.filter((c) => !classes.some((k) => k._id === c.classId))

	return (
		<fieldset className='mb-4 rounded border border-gray-300 p-4'>
			<legend className='px-2 text-lg font-semibold text-gray-800'>
				{label}
			</legend>
			{isLoading ? (
				<p className='text-sm text-gray-500'>Loading...</p>
			) : error ? (
				<p className='text-sm text-red-600'>{error}</p>
			) : classes.length === 0 && missing.length === 0 ? (
				<p className='text-sm text-gray-500'>None yet. Create one first.</p>
			) : (
				<>
					{classes.map((k) => {
						const taken = value.find((c) => c.classId === k._id)
						return (
							<div
								key={k._id}
								title={k.description}
								className='mb-2 flex flex-wrap items-center gap-3 text-sm text-gray-700'
							>
								<span className='w-40 shrink-0 font-bold'>{k.name}</span>
								<label className='flex items-center gap-1'>
									level
									<input
										type='number'
										placeholder='Not taken'
										min={1}
										step={1}
										value={taken?.level ?? ''}
										onChange={(e) => {
											const n = parseNumberInput(e.target.value)
											set(k._id, Number.isNaN(n) ? null : { level: n })
										}}
										className={inputClass}
									/>
								</label>
								{taken && (
									<label className='flex items-center gap-1'>
										XP
										<input
											type='number'
											min={0}
											step={1}
											value={taken.xp}
											onChange={(e) => {
												const n = parseNumberInput(e.target.value)
												set(k._id, { xp: Number.isNaN(n) ? 0 : n })
											}}
											className={inputClass}
										/>
									</label>
								)}
							</div>
						)
					})}
					{missing.map((c) => (
						<p
							key={c.classId}
							className='mb-2 flex items-center gap-3 text-sm text-red-600'
						>
							(missing class)
							<button
								type='button'
								onClick={() => set(c.classId, null)}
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
