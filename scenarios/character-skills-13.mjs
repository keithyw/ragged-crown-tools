// [Character Skills 13]: an object can ask for a skill check.
import { api, sleep, until } from './helpers.mjs'
import { callMcp } from './mcp.mjs'

export const card = 'Character Skills 13'

export const criteria = {
	set: 'A check can be set on a definition, and its difficulty on a placement.',
	fail: 'Failure actions can be authored beside the success actions.',
	refs: "The MCP refuses a check that names a skill that doesn't exist, and deleting a skill that a check names warns first.",
}

export const manual = [
	'`DATA-MODEL.md` describes it.',
	'How the editor reads and feels.',
]

const CHEST = 'TRAPPED_CHEST'
const MISSING = 'e'.repeat(24)

const sorted = (v) =>
	JSON.stringify(v, (_, x) =>
		x && typeof x === 'object' && !Array.isArray(x)
			? Object.fromEntries(Object.entries(x).sort())
			: x,
	)

const save = async (ui, button) => {
	const before = ui.writes.length
	await ui.click(button)
	await until(async () => ui.writes.length > before, 5000)
	return ui.writes.at(-1)
}

const exists = (ui, id) =>
	ui.js(`return !!document.getElementById(${JSON.stringify(id)})`)

const value = (ui, id) =>
	ui.js(`return document.getElementById(${JSON.stringify(id)})?.value`)

/** Clicks the nth button with exactly this text. */
const clickNth = async (ui, label, n) => {
	await ui.js(`[...document.querySelectorAll('button')]
		.filter(b=>b.innerText.trim()===${JSON.stringify(label)})[${n}].click()`)
	await sleep(400)
}

const byId = async (collection, id) =>
	(await api(collection)).find((d) => d.id === id)

const openChest = async (ui) => {
	const chest = await byId('entities', CHEST)
	await ui.goto(`/object-definitions/${chest._id}/edit`, 'Interactions')
	await until(async () => (await ui.text()).includes('checks disarm traps'))
	return chest
}

/** An object of the chest's shape, for the MCP to judge. */
const object = (interaction) => ({
	collection: 'entities',
	doc: {
		id: 'SCENARIO_OBJECT',
		kind: 'object',
		name: 'scenario object',
		glyph: { symbol: '?', color: 'text-white', bg: 'bg-black' },
		isSolid: true,
		interactions: [{ id: 'a', on: 'SEARCH', ...interaction }],
	},
})

const say = { type: 'SHOW_DIALOG', text: 'x' }

export const scenarios = [
	{
		name: 'The stored chest in the editor',
		covers: ['set', 'fail'],
		async run(ui, check) {
			const chest = await openChest(ui)
			const listed = await ui.text()
			check(
				'set',
				'the list shows the skill and target number',
				listed.includes('checks disarm traps against 4'),
			)
			check(
				'fail',
				'the list shows the failure actions',
				listed.includes('on failure:'),
			)
			await ui.shot('chest interactions')

			const sent = await save(ui, 'Save')
			check(
				'fail',
				'saving the chest unchanged keeps every interaction',
				sorted(sent.body.interactions) === sorted(chest.interactions),
				sorted(sent.body.interactions),
			)
		},
	},
	{
		name: 'Editing a check and its failure actions',
		covers: ['set', 'fail'],
		async run(ui, check) {
			await openChest(ui)
			await clickNth(ui, 'Edit', 0)
			await until(() => exists(ui, 'condition-2-skill-target'))
			check(
				'set',
				'the modal shows the target number',
				(await value(ui, 'condition-2-skill-target')) === '4',
			)
			check(
				'fail',
				'and the failure actions under the success ones',
				(await exists(ui, 'action-0-type')) &&
					(await exists(ui, 'fail-action-2-type')) &&
					(await ui.text()).includes('On failure'),
			)
			await ui.shot('chest modal')
			await ui.type('condition-2-skill-target', '6')
			await ui.click('Save interaction')
			const sent = await save(ui, 'Save')
			check(
				'set',
				'a changed target number is sent',
				sent.body.interactions[0].conditions[1].targetNumber === 6,
				sorted(sent.body.interactions[0]),
			)
		},
	},
	{
		name: 'Building a check from nothing',
		covers: ['set', 'fail'],
		async run(ui, check) {
			const skill = await byId('skills', 'DISARM_TRAPS')
			await openChest(ui)
			await ui.click('Add interaction')
			await until(() => exists(ui, 'interaction-on'))
			await ui.select('interaction-on', 'SEARCH')
			await ui.click('Add condition')
			await ui.select('condition-1-type', 'SKILL_CHECK')
			check(
				'fail',
				'choosing Skill check brings up On failure',
				(await ui.text()).includes('On failure'),
			)
			check(
				null,
				'a skill check has no Not box',
				!(await exists(ui, 'condition-1-not')),
			)
			await until(async () =>
				ui.js(
					`return !!document.querySelector('#condition-1-skill-skill option[value="${skill._id}"]')`,
				),
			)
			const weapons = (await api('skills')).filter(
				(s) => s.category === 'weapons',
			)
			check(
				null,
				'no weapon skill is offered',
				!(await ui.js(
					`return ${JSON.stringify(weapons.map((s) => s._id))}.some(id=>
						document.querySelector('#condition-1-skill-skill option[value="'+id+'"]'))`,
				)),
			)
			await ui.select('condition-1-skill-skill', skill._id)
			await ui.type('condition-1-skill-target', '5')
			await clickNth(ui, 'Add action', 1)
			await ui.select('fail-action-0-type', 'SHOW_DIALOG')
			await ui.type('fail-action-0-text', 'It goes off.')
			await ui.select('action-0-type', 'SHOW_DIALOG')
			await ui.type('action-0-text', 'Disarmed.')
			await ui.click('Save interaction')
			const sent = await save(ui, 'Save')
			const added = sent.body.interactions.at(-1)
			check(
				'set',
				'the new interaction holds the check',
				sorted(added.conditions) ===
					sorted([
						{ type: 'SKILL_CHECK', skillId: skill._id, targetNumber: 5 },
					]),
				sorted(added),
			)
			check(
				'fail',
				'and both lists of actions',
				added.actions[0].text === 'Disarmed.' &&
					added.failActions?.[0].text === 'It goes off.',
				sorted(added),
			)
		},
	},
	{
		name: 'The target number on a placement',
		covers: ['set'],
		async run(ui, check) {
			const skill = await byId('skills', 'DISARM_TRAPS')
			const chest = await byId('entities', CHEST)
			const zone = (await api('zones'))[0]
			const def = {
				...chest,
				_id: 'c'.repeat(24),
				id: 'SCENARIO_CHEST',
				name: 'scenario chest',
				interactions: [
					{
						id: 'a',
						on: 'SEARCH',
						conditions: [
							{
								type: 'SKILL_CHECK',
								skillId: skill._id,
								custom: true,
								slot: 'number',
							},
						],
						actions: [say],
					},
				],
			}
			const fake = {
				...zone,
				_id: 'd'.repeat(24),
				id: 'SCENARIO_ZONE',
				name: 'scenario zone',
				placements: {
					'1,1': [{ uid: 'p1', defKind: 'object', defId: def._id }],
				},
			}
			ui.fakes.entities = [def]
			ui.fakes.zones = [fake]
			await ui.goto(`/zone/${fake._id}/edit`, 'Manage stack')
			await sleep(1000)
			await ui.click('Manage stack')
			await ui.js(`const e=document.querySelector('[data-x="1"][data-y="1"]')
				e.scrollIntoView({block:'center'})
				const r=e.getBoundingClientRect()
				e.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,button:0,
					clientX:r.x+r.width/2,clientY:r.y+r.height/2}))`)
			await until(async () => (await ui.text()).includes('Stack at x 1, y 1'))
			// Its values show once the placement's row is picked.
			await sleep(500)
			await ui.js(`[...document.querySelectorAll('[role="dialog"] *')]
				.find(e=>e.childElementCount===0&&e.innerText==='scenario chest')
				.click()`)
			await until(() => exists(ui, 'custom-number'), 8000)
			// The name arrives with its own fetch.
			const named = await until(
				async () => (await ui.text()).includes('Skill check: disarm traps'),
				8000,
			).then(
				() => true,
				() => false,
			)
			check(
				'set',
				'the drawer asks for the target number, naming the skill',
				named,
			)
			await ui.type('custom-number', '7')
			await ui.shot('placement number')
			await ui.js(`[...document.querySelectorAll('[role="dialog"] button')]
				.find(b=>/close|done/i.test(b.innerText+b.getAttribute('aria-label')))?.click()`)
			await sleep(500)
			const sent = await save(ui, 'Save Zone')
			const stored = sent.body.placements['1,1'][0].customValues
			check(
				'set',
				'the zone saves it on the placement',
				sorted(stored) ===
					sorted({ number: { type: 'SKILL_CHECK', targetNumber: 7 } }),
				sorted(stored),
			)
		},
	},
	{
		name: 'Through the MCP',
		covers: ['refs'],
		async run(_, check) {
			const skills = await api('skills')
			const real = skills.find((s) => s.id === 'DISARM_TRAPS')._id
			const weapon = skills.find((s) => s.category === 'weapons')._id
			const call = (skillId) =>
				callMcp(
					'create_doc',
					object({
						conditions: [{ type: 'SKILL_CHECK', skillId, targetNumber: 4 }],
						actions: [say],
						failActions: [say],
					}),
				)
			const good = await call(real)
			check(
				null,
				'a check naming a real skill is sent',
				good.ok && good.writes.length === 1,
				good.text,
			)
			const missing = await call(MISSING)
			check(
				'refs',
				'a skill that does not exist is refused',
				!missing.ok &&
					missing.writes.length === 0 &&
					missing.text.includes('no skill with _id'),
				missing.text,
			)
			const bad = await call(weapon)
			check(
				null,
				'so is a weapon skill',
				!bad.ok && bad.writes.length === 0,
				bad.text,
			)
			const inFail = await callMcp(
				'create_doc',
				object({
					conditions: [{ type: 'SKILL_CHECK', skillId: real }],
					actions: [say],
					failActions: [{ type: 'TAKE_ITEM', itemId: MISSING }],
				}),
			)
			check(
				null,
				'a missing item in a failure action is refused',
				!inFail.ok && inFail.text.includes('failActions.0'),
				inFail.text,
			)
		},
	},
	{
		name: 'Deleting a skill a check names',
		covers: ['refs'],
		async run(ui, check) {
			await ui.goto('/skills', 'disarm traps')
			await sleep(500)
			// The row's menu, then Delete.
			await ui.js(`const row=[...document.querySelectorAll('tr')]
				.find(r=>r.innerText.includes('disarm traps'))
				row.querySelector('button').click()`)
			await sleep(500)
			await ui.js(`[...document.querySelectorAll('[role="menuitem"]')]
				.find(e=>e.innerText.trim()==='Delete').click()`)
			await until(async () => (await ui.text()).includes('Used by'), 8000)
			check(
				'refs',
				'the delete modal names the trapped chest',
				(await ui.text()).includes(`Used by trapped treasure chest (${CHEST})`),
			)
			await ui.shot('delete warning')
			check(null, 'and nothing is deleted', ui.writes.length === 0)
		},
	},
]
