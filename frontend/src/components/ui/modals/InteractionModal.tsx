'use client'

import { useState } from 'react'
import { DialogTitle } from '@headlessui/react'
import {
	ActionList,
	BaseModal,
	Button,
	ConditionList,
	SelectDropdown,
	TextareaInput,
	TextInput,
} from '@/components'
import type { PlaceableDef } from '@/hooks'
import type {
	Action,
	Condition,
	Interaction,
	InteractionType,
	Kind,
} from '@/lib/types'
import {
	actionTypesFor,
	conditionLeaves,
	conditionTypesFor,
	INTERACTION_TRIGGERS,
} from '@/lib/utils'
import { interactionSchema } from '@/schemas'

const CARRIED_KINDS: Kind[] = ['item', 'weapon', 'armor']

// The editor's own wording for a zod problem.
const issueText = (issue: { path: PropertyKey[]; message: string }): string => {
	// The failure list reads like the action list, under its own name.
	if (issue.path[0] === 'failActions' && typeof issue.path[1] === 'number') {
		const path = ['actions', ...issue.path.slice(1)]
		return `Failure ${issueText({ ...issue, path }).replace('Action', 'action')}`
	}
	if (issue.path[0] === 'conditions' && typeof issue.path[1] === 'number') {
		// "2.1" for the first check inside the second condition, a group.
		const n = issue.path
			.filter((p) => typeof p === 'number')
			.map((p) => p + 1)
			.join('.')
		const field = issue.path[issue.path.length - 1]
		if (field === 'itemId') return `Condition ${n}: choose an item`
		if (field === 'targetNumber') {
			return `Condition ${n}: enter a target number of 1 or more, or leave it blank`
		}
		if (field === 'amount') {
			return `Condition ${n}: enter an amount of 1 or more`
		}
		return `Condition ${n}: ${issue.message}`
	}
	if (
		issue.path[0] === 'actions' &&
		typeof issue.path[1] === 'number' &&
		issue.path[2] === 'items'
	) {
		const item =
			typeof issue.path[3] === 'number' ? `, item ${issue.path[3] + 1}` : ''
		return `Action ${issue.path[1] + 1}${item}: ${issue.message}`
	}
	if (
		issue.path[0] === 'actions' &&
		typeof issue.path[1] === 'number' &&
		issue.path[2] === 'itemId'
	) {
		return `Action ${issue.path[1] + 1}: choose an item`
	}
	if (
		issue.path[0] === 'actions' &&
		typeof issue.path[1] === 'number' &&
		issue.path[2] === 'attribute'
	) {
		return `Action ${issue.path[1] + 1}: choose a stat`
	}
	if (issue.message.includes('expected number')) {
		const field = issue.path[issue.path.length - 1]
		return issue.path[0] === 'actions' && typeof issue.path[1] === 'number'
			? `Action ${issue.path[1] + 1}: enter a number for ${String(field)}`
			: 'Enter a number'
	}
	if (issue.path[0] === 'actions' && typeof issue.path[1] === 'number') {
		return `Action ${issue.path[1] + 1}: ${issue.message}`
	}
	if (issue.path[0] === 'limit') return `Limit: ${issue.message}`
	return issue.message
}

interface InteractionFormProps {
	forItem: boolean
	forObject: boolean
	forPortal: boolean
	initial: Interaction
	defs: PlaceableDef[]
	defsLoading: boolean
	onClose: () => void
	onSave: (interaction: Interaction) => void
}

// Lives inside the modal, so it unmounts on close and its draft resets each
// time the modal opens. Not a <form>: this modal sits inside the object's own
// form, and a nested form's submit would also submit that one.
const InteractionForm = ({
	forItem,
	forObject,
	forPortal,
	initial,
	defs,
	defsLoading,
	onClose,
	onSave,
}: InteractionFormProps) => {
	const actionTypes = actionTypesFor(forItem, forObject)
	const conditionTypes = conditionTypesFor(forItem)
	const [on, setOn] = useState<InteractionType>(initial.on)
	const [limit, setLimit] = useState(initial.limit ? String(initial.limit) : '')
	const [actions, setActions] = useState<Action[]>(initial.actions)
	const [conditions, setConditions] = useState<Condition[]>(
		initial.conditions ?? [],
	)
	const [failActions, setFailActions] = useState<Action[]>(
		initial.failActions ?? [],
	)
	const [hint, setHint] = useState(initial.hint ?? '')
	const [problems, setProblems] = useState<string[]>([])

	// Items, weapons and armor are all carried, so all can be given, taken or held.
	const items = defs.filter((d) => CARRIED_KINDS.includes(d.kind))

	const hasCheck = conditions
		.flatMap(conditionLeaves)
		.some((c) => c.type === 'SKILL_CHECK')

	const handleSave = () => {
		// An entry gate may be conditions and a hint alone.
		if (actions.length === 0 && on !== 'ENTER') {
			setProblems(['Add at least one action.'])
			return
		}
		// `initial` carries the id. A hint only means something next to
		// conditions, so it goes with the last one.
		const result = interactionSchema.safeParse({
			...initial,
			on,
			conditions: conditions.length > 0 ? conditions : undefined,
			hint: conditions.length > 0 ? hint : undefined,
			actions,
			// Hidden without a check, so not saved without one.
			failActions: hasCheck ? failActions : undefined,
			limit: limit === '' ? undefined : Number(limit),
		})
		if (!result.success) {
			setProblems(result.error.issues.map(issueText))
			return
		}
		onSave(result.data)
	}

	return (
		<div>
			<DialogTitle
				as='h3'
				className='text-lg leading-6 font-medium text-gray-900'
			>
				{forItem ? 'Use' : 'Interaction'}
			</DialogTitle>

			<div className='mt-4 flex flex-wrap gap-4'>
				{/* An item's is always USE, so there is nothing to pick. */}
				{!forItem && (
					<div className='min-w-40'>
						<SelectDropdown
							id='interaction-on'
							label='Trigger'
							options={INTERACTION_TRIGGERS.filter(
								(t) => forPortal || t.value !== 'ENTER',
							)}
							selectedValue={on}
							onSelect={(v) => v && setOn(v as InteractionType)}
						/>
					</div>
				)}
				<div>
					<TextInput
						id='interaction-limit'
						label='Limit (blank = unlimited)'
						type='number'
						inputWidth='sm'
						min={1}
						step={1}
						value={limit}
						onChange={(e) => setLimit(e.target.value)}
					/>
				</div>
			</div>

			<h4 className='mb-2 text-sm font-bold text-gray-700'>Conditions</h4>
			<p className='mb-2 text-xs text-gray-500'>
				All conditions must pass for the actions to run.
			</p>
			<ConditionList
				conditions={conditions}
				onChange={setConditions}
				types={conditionTypes}
				items={items}
				itemsLoading={defsLoading}
				forItem={forItem}
			/>
			{conditions.length > 0 && (
				<TextareaInput
					id='interaction-hint'
					label='Hint (shown when the requirements are not met; blank = default)'
					placeholder='Halt. Only those with the castle seal may pass.'
					rows={2}
					value={hint}
					onChange={(e) => setHint(e.target.value)}
				/>
			)}

			<h4 className='mb-2 text-sm font-bold text-gray-700'>Actions</h4>
			<ActionList
				actions={actions}
				onChange={setActions}
				types={actionTypes}
				defs={defs}
				items={items}
				defsLoading={defsLoading}
				forItem={forItem}
			/>

			{hasCheck && (
				<>
					<h4 className='mt-4 mb-2 text-sm font-bold text-gray-700'>
						On failure
					</h4>
					<p className='mb-2 text-xs text-gray-500'>
						Run when the skill check&apos;s roll fails.
					</p>
					<ActionList
						actions={failActions}
						onChange={setFailActions}
						types={actionTypes}
						defs={defs}
						items={items}
						defsLoading={defsLoading}
						forItem={forItem}
						idPrefix='fail-action'
						label='Failure action'
					/>
				</>
			)}

			{problems.length > 0 && (
				<ul className='mt-4 list-disc pl-5 text-sm text-red-600'>
					{problems.map((p, i) => (
						<li key={i}>{p}</li>
					))}
				</ul>
			)}

			<div className='mt-6 flex justify-end space-x-3'>
				<Button type='button' actionType='neutral' onClick={onClose}>
					Cancel
				</Button>
				<Button type='button' actionType='submit' onClick={handleSave}>
					{forItem ? 'Save use' : 'Save interaction'}
				</Button>
			</div>
		</div>
	)
}

interface InteractionModalProps {
	forItem?: boolean // editing an item's use
	forObject?: boolean // offers the actions only an object has
	forPortal?: boolean // offers the Enter trigger
	isOpen: boolean
	// The interaction to edit, or a blank one when adding.
	initial: Interaction | null
	defs: PlaceableDef[]
	defsLoading: boolean
	onClose: () => void
	onSave: (interaction: Interaction) => void
}

export const InteractionModal = ({
	isOpen,
	initial,
	defs,
	defsLoading,
	onClose,
	onSave,
	forItem = false,
	forObject = false,
	forPortal = false,
}: InteractionModalProps) => (
	<BaseModal isOpen={isOpen} onClose={onClose} panelClassName='max-w-xl'>
		{initial && (
			<InteractionForm
				forItem={forItem}
				forObject={forObject}
				forPortal={forPortal}
				initial={initial}
				defs={defs}
				defsLoading={defsLoading}
				onClose={onClose}
				onSave={onSave}
			/>
		)}
	</BaseModal>
)
