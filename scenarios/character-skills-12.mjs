// [Character Skills 12]: non-weapon skills in the tools' forms and the MCP.
import { api, until } from './helpers.mjs'
import { callMcp } from './mcp.mjs'

export const card = 'Character Skills 12'

export const criteria = {
	form: 'A lock picking skill (sleight of hand, no weapon types) can be saved from the form and through the MCP.',
	weapon: 'A weapon skill with no weapon type is still refused.',
	existing: 'Existing skills load and save unchanged.',
}

export const manual = [
	'The `character-skills` Claude skill can make a non-weapon skill.',
	'Both repos pass their type checks.',
]

const WEAPONS = 'Weapons it covers'

const fill = async (ui, category) => {
	await ui.goto('/skills/create', 'Create Skill')
	await ui.type('id', 'LOCK_PICKING')
	await ui.type('name', 'lock picking')
	await ui.type('description', 'opens locks without a key')
	await ui.select('category', category)
}

/** Submits and waits for the save the form sends. */
const save = async (ui, button) => {
	const before = ui.writes.length
	await ui.click(button)
	await until(async () => ui.writes.length > before, 5000)
	return ui.writes.at(-1)
}

const sorted = (v) =>
	JSON.stringify(v, (_, x) =>
		x && typeof x === 'object' && !Array.isArray(x)
			? Object.fromEntries(Object.entries(x).sort())
			: x,
	)

const skill = (extra) => ({
	collection: 'skills',
	doc: {
		id: 'SCENARIO_SKILL',
		name: 'scenario skill',
		description: 'only for a scenario',
		...extra,
	},
})

export const scenarios = [
	{
		name: 'Through the MCP',
		covers: ['form', 'weapon'],
		async run(_, check) {
			const lock = await callMcp(
				'create_doc',
				skill({ category: 'sleightOfHand' }),
			)
			check(
				'form',
				'the MCP sends a sleight of hand skill with no weapon types',
				lock.ok &&
					lock.writes.length === 1 &&
					!('weaponTypes' in lock.writes[0].body),
				lock.text,
			)
			const bare = await callMcp('create_doc', skill({ category: 'weapons' }))
			check(
				'weapon',
				'the MCP refuses a weapon skill with no weapon type',
				!bare.ok &&
					bare.writes.length === 0 &&
					bare.text.includes('Pick at least one weapon type'),
				bare.text,
			)
		},
	},
	{
		name: 'Creating lock picking',
		covers: ['form'],
		async run(ui, check) {
			await fill(ui, 'weapons')
			check(
				null,
				'weapons are offered for Weapons',
				(await ui.text()).includes(WEAPONS),
			)
			// Ticked before changing the category: it must not be saved.
			await ui.click('Sword')
			await ui.select('category', 'sleightOfHand')
			check(
				null,
				'and hidden for Sleight of hand',
				!(await ui.text()).includes(WEAPONS),
			)
			await ui.shot('create lock picking')
			const sent = await save(ui, 'Create')
			check(
				'form',
				'the form sends a sleight of hand skill with no weapon types',
				sent.method === 'POST' &&
					sent.body.category === 'sleightOfHand' &&
					!('weaponTypes' in sent.body),
				sorted(sent.body),
			)
		},
	},
	{
		name: 'A weapon skill with no weapon',
		covers: ['weapon'],
		async run(ui, check) {
			await fill(ui, 'weapons')
			await ui.click('Create')
			check(
				'weapon',
				'it says to pick a weapon type',
				(await ui.text()).includes('Pick at least one weapon type'),
			)
			check('weapon', 'and sends nothing', ui.writes.length === 0)
			await ui.shot('weapon skill refused')
		},
	},
	{
		name: 'Saving every existing skill unchanged',
		covers: ['existing'],
		async run(ui, check) {
			const skills = await api('skills')
			check(null, 'there are skills to try', skills.length > 0)
			for (const skill of skills) {
				const { _id, updated_at: _, ...stored } = skill
				await ui.goto(`/skills/${_id}/edit`, 'Edit Skill')
				await until(async () =>
					ui.js(
						`return document.getElementById('id')?.value===${JSON.stringify(stored.id)}`,
					),
				)
				const sent = await save(ui, 'Save')
				check(
					'existing',
					`${stored.id} saves as it is stored`,
					sorted(sent.body) === sorted(stored),
					`sent ${sorted(sent.body)} stored ${sorted(stored)}`,
				)
			}
		},
	},
	{
		name: 'A stored non-weapon skill in the list and the edit form',
		covers: [],
		async run(ui, check) {
			const _id = 'f'.repeat(24)
			ui.fakes.skills = [
				{
					_id,
					id: 'LOCK_PICKING',
					name: 'lock picking',
					description: 'opens locks without a key',
					category: 'sleightOfHand',
				},
			]
			await ui.goto('/skills', 'lock picking')
			check(
				null,
				'the list shows it',
				(await ui.text()).includes('Sleight of hand'),
			)
			await ui.shot('list')
			await ui.goto(`/skills/${_id}/edit`, 'Edit Skill')
			await until(async () =>
				ui.js(`return document.getElementById('id')?.value==='LOCK_PICKING'`),
			)
			check(
				null,
				'its edit form has no weapons',
				!(await ui.text()).includes(WEAPONS),
			)
			const sent = await save(ui, 'Save')
			check(
				null,
				'and saves none',
				sent.method === 'PUT' && !('weaponTypes' in sent.body),
				sorted(sent.body),
			)
		},
	},
]
