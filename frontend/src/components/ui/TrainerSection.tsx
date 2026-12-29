'use client'

import { CheckboxInput, TextareaInput, TextInput } from '@/components'
import { useCollection } from '@/hooks'
import type { CharacterClass, Placement, Skill } from '@/lib/types'

interface TrainerSectionProps {
	placement: Placement
	trainerName: string
	onChange: (next: Placement) => void
}

// The fields only a trainer's placement has (DATA-MODEL.md 24.5): its name and
// greeting, the classes it trains, the skills it offers (only ones those classes
// have), its max level and its price adjustment. Blank fields are removed.
export const TrainerSection = ({
	placement,
	trainerName,
	onChange,
}: TrainerSectionProps) => {
	const { items: classes, isLoading: classesLoading } =
		useCollection<CharacterClass>('classes', { sort: 'name' })
	const { items: skills, isLoading: skillsLoading } = useCollection<Skill>(
		'skills',
		{ sort: 'name' },
	)
	const classIds = placement.classIds ?? []
	const skillIds = placement.skillIds ?? []

	const set = (patch: Partial<Placement>) => {
		const next: Record<string, unknown> = { ...placement, ...patch }
		for (const k of Object.keys(next)) if (next[k] === undefined) delete next[k]
		onChange(next as unknown as Placement)
	}
	const orAbsent = (ids: string[]) => (ids.length > 0 ? ids : undefined)
	const skillsOf = (ids: string[]) =>
		new Set(
			classes.filter((c) => ids.includes(c._id)).flatMap((c) => c.skillIds),
		)

	// Dropping a class also drops the skills only it had.
	const toggleClass = (id: string, on: boolean) => {
		const next = on ? [...classIds, id] : classIds.filter((x) => x !== id)
		const fits = skillsOf(next)
		set({
			classIds: orAbsent(next),
			skillIds: on
				? placement.skillIds
				: orAbsent(skillIds.filter((s) => fits.has(s))),
		})
	}
	const toggleSkill = (id: string, on: boolean) =>
		set({
			skillIds: orAbsent(
				on ? [...skillIds, id] : skillIds.filter((x) => x !== id),
			),
		})
	// Anything but a whole number from 1 leaves the stored one.
	const setMaxLevel = (value: string) => {
		if (value.trim() === '') return set({ maxLevel: undefined })
		const n = Number(value)
		if (Number.isInteger(n) && n >= 1) set({ maxLevel: n })
	}

	// Blank or 0 removes the key; a half-typed value leaves the stored one.
	const setPriceAdjustment = (value: string) => {
		if (value.trim() === '') return set({ priceAdjustment: undefined })
		const n = Number(value)
		if (Number.isInteger(n) && n >= -100)
			set({ priceAdjustment: n === 0 ? undefined : n })
	}

	// A saved id stays listed when it no longer fits, so it can be unticked.
	const fits = skillsOf(classIds)
	const skillRows = [
		...skills.filter((s) => fits.has(s._id) || skillIds.includes(s._id)),
		...skillIds
			.filter((id) => !skills.some((s) => s._id === id))
			.map((id) => ({ _id: id, name: '(missing skill)' })),
	]
	const classRows = [
		...classes,
		...classIds
			.filter((id) => !classes.some((c) => c._id === id))
			.map((id) => ({ _id: id, name: '(missing class)' })),
	]
	const loading = classesLoading || skillsLoading

	return (
		<section className='mt-6 border-t border-gray-200 pt-4'>
			<h3 className='mb-3 text-sm font-bold text-gray-900'>
				Training at {trainerName}
			</h3>
			<TextInput
				id='trainer-name'
				label='Name (optional)'
				placeholder={trainerName}
				value={placement.name ?? ''}
				onChange={(e) => set({ name: e.target.value || undefined })}
			/>
			<TextareaInput
				id='trainer-greeting'
				label='Greeting (optional)'
				rows={3}
				value={placement.greeting ?? ''}
				onChange={(e) => set({ greeting: e.target.value || undefined })}
			/>
			{loading ? (
				<p className='text-sm text-gray-500'>Loading...</p>
			) : (
				<>
					<fieldset className='mb-3'>
						<legend className='mb-1 text-sm font-medium text-gray-700'>
							Classes it trains
						</legend>
						{classRows.map((c) => (
							<CheckboxInput
								key={c._id}
								id={`trainer-class-${c._id}`}
								label={c.name}
								checked={classIds.includes(c._id)}
								onChange={(e) => toggleClass(c._id, e.target.checked)}
							/>
						))}
					</fieldset>
					<fieldset className='mb-3'>
						<legend className='mb-1 text-sm font-medium text-gray-700'>
							Skills it offers
						</legend>
						{skillRows.length === 0 && (
							<p className='text-sm text-gray-500'>
								{classIds.length === 0
									? 'Choose a class first.'
									: 'The chosen classes have no skills.'}
							</p>
						)}
						{skillRows.map((s) => (
							<CheckboxInput
								key={s._id}
								id={`trainer-skill-${s._id}`}
								label={
									fits.has(s._id)
										? s.name
										: `${s.name} (no chosen class has it)`
								}
								checked={skillIds.includes(s._id)}
								onChange={(e) => toggleSkill(s._id, e.target.checked)}
							/>
						))}
					</fieldset>
				</>
			)}
			<TextInput
				id='trainer-max-level'
				label='Max level it trains to (blank = no limit)'
				type='number'
				inputWidth='sm'
				min={1}
				step={1}
				value={placement.maxLevel ?? ''}
				onChange={(e) => setMaxLevel(e.target.value)}
			/>
			<TextInput
				id='trainer-price-adjustment'
				label='Price adjustment (%)'
				type='number'
				inputWidth='sm'
				min={-100}
				step={1}
				placeholder='0'
				value={placement.priceAdjustment ?? ''}
				onChange={(e) => setPriceAdjustment(e.target.value)}
			/>
			<p className='mt-2 text-xs text-gray-500'>
				Raises or lowers the base price of every skill it sells.
			</p>
		</section>
	)
}
