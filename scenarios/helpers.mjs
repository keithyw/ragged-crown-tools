// The shared parts of the tools' card scenarios ([Infra 25]): a headless
// Chromium that drives the sandbox UI. The game's own are in its repo.
//
// Limits: no write ever reaches an API. A save is caught, kept for checking and
// answered as if it had worked, so the sandbox data never changes.
import { spawn } from 'node:child_process'
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const UI_URL = 'http://localhost:3001'
const API_URL = 'http://localhost:8081'

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

export async function until(f, ms = 30000) {
	const end = Date.now() + ms
	while (Date.now() < end) {
		if (await f().catch(() => false)) return
		await sleep(100)
	}
	throw new Error('timed out: ' + f)
}

/** Reads a sandbox collection. */
export const api = (collection) =>
	fetch(`${API_URL}/collection/${collection}`).then((r) => r.json())

export async function preflight() {
	for (const [what, url, how] of [
		['sandbox API', `${API_URL}/collection/skills`, 'make sandbox-up'],
		['sandbox UI', UI_URL, 'pnpm dev:sandbox (frontend)'],
	]) {
		const ok = await fetch(url).then(
			(r) => r.ok,
			() => false,
		)
		if (!ok) throw new Error(`The ${what} isn't up. Start it: ${how}`)
	}
}

// Playwright's download, used directly: Playwright itself isn't installed.
function findBrowser() {
	const cache = join(homedir(), 'Library/Caches/ms-playwright')
	const names = ['headless_shell', 'chrome-headless-shell']
	for (const dir of readdirSync(cache).sort().reverse()) {
		if (!dir.startsWith('chromium_headless_shell')) continue
		const found = readdirSync(join(cache, dir), {
			recursive: true,
			withFileTypes: true,
		}).find((f) => f.isFile() && names.includes(f.name))
		if (found) return join(found.parentPath, found.name)
	}
	throw new Error(`No headless Chromium under ${cache}`)
}

/** Today's scratch folder for a card: the browser profile and screenshots. */
function scratchDir(name) {
	const day = new Date().toLocaleDateString('en-CA') // YYYY-MM-DD, local
	const root = fileURLToPath(new URL('../frontend/.sandbox/', import.meta.url))
	const dir = join(root, day, 'scenarios', name)
	mkdirSync(join(dir, 'shots'), { recursive: true })
	return dir
}

export async function launch(name) {
	const dir = scratchDir(name)
	const chrome = spawn(findBrowser(), [
		'--remote-debugging-port=0',
		`--user-data-dir=${join(dir, 'profile')}`,
		'--window-size=1400,1400',
	])
	const wsUrl = await new Promise((resolve, reject) => {
		chrome.stderr.on('data', (d) => {
			const found = String(d).match(/ws:\/\/\S+/)
			if (found) resolve(found[0])
		})
		chrome.on('exit', () =>
			reject(new Error('The browser quit. Is another run still going?')),
		)
	})
	const ws = new WebSocket(wsUrl)
	await new Promise((r) => (ws.onopen = r))

	let id = 0
	let session
	const pending = new Map()
	const errors = []
	const writes = []
	// Made-up documents by collection, added to what the sandbox returns.
	const fakes = {}
	const send = (method, params = {}) =>
		new Promise((resolve, reject) => {
			pending.set(++id, { resolve, reject })
			ws.send(JSON.stringify({ id, method, params, sessionId: session }))
		})

	const answer = (requestId, responseCode, body) =>
		send('Fetch.fulfillRequest', {
			requestId,
			responseCode,
			responseHeaders: [
				{ name: 'Access-Control-Allow-Origin', value: UI_URL },
				{ name: 'Content-Type', value: 'application/json' },
			],
			body: Buffer.from(JSON.stringify(body)).toString('base64'),
		})

	const onRequest = async ({ requestId, request }) => {
		const { method, url, postData } = request
		const [, collection, docId] =
			new URL(url).pathname.match(/^\/collection\/([^/]+)\/?([^/]*)/) ?? []
		if (method === 'OPTIONS' || method === 'HEAD')
			return send('Fetch.continueRequest', { requestId })
		if (method !== 'GET') {
			const body = postData ? JSON.parse(postData) : undefined
			writes.push({ method, collection, id: docId, body })
			return answer(requestId, method === 'POST' ? 201 : 200, {
				...body,
				_id: docId || '0'.repeat(24),
			})
		}
		const extra = fakes[collection]
		if (!extra) return send('Fetch.continueRequest', { requestId })
		const one = extra.find((d) => d._id === docId)
		if (one) return answer(requestId, 200, one)
		if (docId) return send('Fetch.continueRequest', { requestId })
		return answer(requestId, 200, [...(await api(collection)), ...extra])
	}

	// The dev server's own mid-compile hiccup, not the page's: see goto.
	const addError = (e) => {
		if (!e.includes('Manifest file is empty')) errors.push(e)
	}

	ws.onmessage = ({ data }) => {
		const m = JSON.parse(data)
		if (m.id) {
			const p = pending.get(m.id)
			pending.delete(m.id)
			if (m.error) p.reject(new Error(m.error.message))
			else p.resolve(m.result)
			return
		}
		if (m.method === 'Runtime.exceptionThrown') {
			const d = m.params.exceptionDetails
			addError(d.exception?.description ?? d.text)
		}
		if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') {
			const text = m.params.args.map((a) => a.value ?? a.description)
			addError(text.join(' ').slice(0, 400))
		}
		if (m.method === 'Fetch.requestPaused')
			onRequest(m.params).catch((e) => errors.push(e.message))
	}

	const { targetId } = await send('Target.createTarget', {
		url: 'about:blank',
	})
	session = (await send('Target.attachToTarget', { targetId, flatten: true }))
		.sessionId
	await send('Page.enable')
	await send('Runtime.enable')
	await send('Fetch.enable', { patterns: [{ urlPattern: '*:808*' }] })

	/** Runs code in the page; it may await and return a value. */
	const js = async (code) => {
		const r = await send('Runtime.evaluate', {
			expression: `(async()=>{${code}})()`,
			awaitPromise: true,
			returnByValue: true,
		})
		if (r.exceptionDetails)
			throw new Error(
				r.exceptionDetails.exception?.description ?? 'eval failed',
			)
		return r.result.value
	}

	const text = () => js('return document.body.innerText')

	/** Opens a page and waits until it shows `ready`. */
	const goto = async (path, ready) => {
		// The dev server now and then answers mid-compile with an empty
		// manifest; loading the page again gets past it.
		for (let attempt = 1; ; attempt++) {
			await send('Page.navigate', { url: UI_URL + path })
			await until(async () => {
				const shown = await text()
				return shown.includes(ready) || shown.includes('Manifest file is empty')
			})
			if ((await text()).includes(ready)) break
			if (attempt === 3) throw new Error('Manifest file is empty, 3 times')
			await sleep(1000)
		}
		// Next's dev server hydrates after the first paint: a click before React
		// is attached would submit the form natively.
		await until(() =>
			js(`return [...document.querySelectorAll('form,button')].some(e=>
				Object.keys(e).some(k=>k.startsWith('__reactProps')))`),
		)
		await sleep(500)
	}

	/** Types into the input or textarea with this id, replacing its text. */
	const type = async (field, value) => {
		await js(`const e=document.getElementById(${JSON.stringify(field)});
			e.focus();e.select()`)
		await send('Input.insertText', { text: value })
	}

	const select = (field, value) =>
		js(`const e=document.getElementById(${JSON.stringify(field)});
			Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value')
				.set.call(e,${JSON.stringify(value)});
			e.dispatchEvent(new Event('change',{bubbles:true}))`)

	/** Clicks the button with exactly this text. */
	const click = async (label) => {
		await js(`[...document.querySelectorAll('button')]
			.find(b=>b.innerText.trim()===${JSON.stringify(label)}).click()`)
		await sleep(300)
	}

	const shot = async (file) => {
		const { data } = await send('Page.captureScreenshot')
		writeFileSync(
			join(dir, 'shots', `${file}.png`),
			Buffer.from(data, 'base64'),
		)
	}

	return {
		dir,
		errors,
		writes,
		fakes,
		js,
		text,
		goto,
		type,
		select,
		click,
		shot,
		close: () => {
			ws.close()
			chrome.kill()
		},
	}
}
