'use client'

import { useState } from 'react'
import { Button, InteractionModal, ReorderableList } from '@/components'
import { useCollection, usePlaceableDefs } from '@/hooks'
import type {
	Condition,
	FlagType,
	Interaction,
	InteractionType,
	Npc,
	Skill,
} from '@/lib/types'
import { blankInteraction, summarizeInteraction } from '@/lib/utils'

interface InteractionsEditorProps {
	value: Interaction[] | undefined
	onChange: (next: Interaction[]) => void
	defaultTrigger?: InteractionType // what a new interaction starts on
	forItem?: boolean // the list is an item's uses (on: USE)
	forObject?: boolean // offers the actions only an object has
	forPortal?: boolean // offers the Enter trigger
	title?: string // in place of the default heading
	// Lists each flag with its value and each dialog in full under the summary.
	showDetails?: boolean
}

// What a one-line summary cuts short or leaves out.
const detailLines = ({
	conditions = [],
	actions,
	failActions = [],
}: Interaction) => {
	const flagName = (f: { flag: string; flagType?: FlagType }) =>
		`${f.flagType === 'GLOBAL' ? 'global' : 'zone'} flag ${f.flag}`
	const flagChecks = (c: Condition, negated = false): string[] => {
		switch (c.type) {
			case 'NOT':
				return flagChecks(c.condition, true)
			case 'ALL':
			case 'ANY':
				return c.conditions.flatMap((member) => flagChecks(member))
			case 'FLAG_SET':
				return [`Checks ${flagName(c)} is ${negated ? 'unset' : 'set'}`]
			default:
				return []
		}
	}
	return [
		...conditions.flatMap((c) => flagChecks(c)),
		...[...actions, ...failActions].flatMap((a) =>
			a.type === 'SET_FLAG'
				? [`Sets ${flagName(a)} = ${String(a.value ?? true)}`]
				: a.type === 'SHOW_DIALOG' && !a.custom
					? [`Dialog: "${a.text}"`]
					: [],
		),
	]
}

// The list of an object's interactions, with a modal to add and edit one.
// It knows nothing about the form around it, so a placement's own interactions
// can reuse it later.
export const InteractionsEditor = ({
	value,
	onChange,
	defaultTrigger,
	forItem = false,
	forObject = false,
	forPortal = false,
	title,
	showDetails = false,
}: InteractionsEditorProps) => {
	const list = value ?? []
	const { defs, isLoading, defName } = usePlaceableDefs()
	const npcs = useCollection<Npc>('npcs')
	const skills = useCollection<Skill>('skills')
	const names = {
		defName,
		skillName: (id: string) =>
			skills.isLoading
				? '...'
				: (skills.items.find((s) => s._id === id)?.name ?? '(missing skill)'),
		npcName: (id: string) =>
			npcs.isLoading
				? '...'
				: (npcs.items.find((n) => n._id === id)?.name ?? '(missing NPC)'),
	}
	// index is null while adding a new one.
	const [editing, setEditing] = useState<{
		index: number | null
		interaction: Interaction
	} | null>(null)

	return (
		<section>
			<h3 className='mb-2 text-sm font-bold text-gray-700'>
				{title ?? (forItem ? 'Uses (the use command)' : 'Interactions')}
			</h3>
			{list.length === 0 ? (
				<p className='mb-3 text-sm text-gray-500'>
					{forItem ? "No uses: the item can't be used." : 'No interactions.'}
				</p>
			) : (
				// Dragged by the grip, since the order is behaviour: the first
				// interaction whose conditions pass runs (DATA-MODEL 4.1). Nothing
				// is selected, so there are no arrows.
				<div className='mb-3'>
					<ReorderableList
						items={list}
						getKey={(it) => it.id}
						onReorder={onChange}
						selectedKey={null}
						onSelect={() => {}}
						showArrows={false}
						renderItem={(it, index) => (
							<div className='flex items-center justify-between gap-3 text-sm text-gray-900'>
								<span className='min-w-0'>
									{summarizeInteraction(it, names)}
									{showDetails &&
										detailLines(it).map((line, i) => (
											<span
												key={i}
												className='mt-1 block text-xs text-gray-600'
											>
												{line}
											</span>
										))}
								</span>
								<span className='flex shrink-0 gap-2'>
									<Button
										type='button'
										actionType='edit'
										onClick={() => setEditing({ index, interaction: it })}
									>
										Edit
									</Button>
									<Button
										type='button'
										actionType='delete'
										onClick={() => onChange(list.filter((_, i) => i !== index))}
									>
										Remove
									</Button>
								</span>
							</div>
						)}
					/>
				</div>
			)}
			<Button
				type='button'
				actionType='submit'
				onClick={() =>
					setEditing({
						index: null,
						interaction: blankInteraction(forItem ? 'USE' : defaultTrigger),
					})
				}
			>
				{forItem ? 'Add use' : 'Add interaction'}
			</Button>

			<InteractionModal
				forItem={forItem}
				forObject={forObject}
				forPortal={forPortal}
				isOpen={editing !== null}
				initial={editing?.interaction ?? null}
				defs={defs}
				defsLoading={isLoading}
				onClose={() => setEditing(null)}
				onSave={(saved) => {
					if (!editing) return
					onChange(
						editing.index === null
							? [...list, saved]
							: list.map((it, i) => (i === editing.index ? saved : it)),
					)
					setEditing(null)
				}}
			/>
		</section>
	)
}
