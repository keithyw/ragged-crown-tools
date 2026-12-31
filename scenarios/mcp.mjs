// Calls one tool on a fresh MCP server, so it runs today's code. The server is
// pointed at a stand-in API: reads come from the sandbox, and a write is caught
// and answered as if it had worked, so nothing is saved.
import { createServer } from 'node:http'
import { fileURLToPath } from 'node:url'
import { Client } from '../mcp/node_modules/@modelcontextprotocol/sdk/dist/esm/client/index.js'
import { StdioClientTransport } from '../mcp/node_modules/@modelcontextprotocol/sdk/dist/esm/client/stdio.js'

const API_URL = 'http://localhost:8081'
const ROOT = fileURLToPath(new URL('..', import.meta.url))

export async function callMcp(tool, args) {
	const writes = []
	const server = createServer(async (req, res) => {
		const reply = (status, body) => {
			res.writeHead(status, { 'Content-Type': 'application/json' })
			res.end(body)
		}
		if (req.method === 'GET') {
			const real = await fetch(API_URL + req.url)
			return reply(real.status, await real.text())
		}
		let sent = ''
		for await (const chunk of req) sent += chunk
		const body = JSON.parse(sent)
		writes.push({ method: req.method, path: req.url, body })
		reply(201, JSON.stringify({ ...body, _id: '0'.repeat(24) }))
	})
	await new Promise((r) => server.listen(0, '127.0.0.1', r))
	const client = new Client({ name: 'scenario', version: '1' })
	try {
		await client.connect(
			new StdioClientTransport({
				command: process.execPath,
				args: ['mcp/node_modules/tsx/dist/cli.mjs', 'mcp/src/index.ts'],
				cwd: ROOT,
				env: {
					...process.env,
					RC_API_URL: `http://127.0.0.1:${server.address().port}`,
				},
			}),
		)
		const result = await client.callTool({ name: tool, arguments: args })
		const text = result.content.map((c) => c.text).join('\n')
		return { ok: !result.isError, text, writes }
	} finally {
		await client.close()
		server.close()
	}
}
