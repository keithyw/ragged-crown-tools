// Relative imports only: the MCP uses this, and it runs through tsx, which
// doesn't resolve '@/' (ARCHITECTURE.md 6.1).
import type { LootCoin, LootDraw, PoolEntry, Range } from '../types/loot'

// Which pools each pool lists directly, by _id.
export type PoolGraph = Map<string, string[]>

export const poolGraph = (
	pools: { _id: string; entries?: PoolEntry[] }[],
): PoolGraph =>
	new Map(
		pools.map((p) => [
			p._id,
			(p.entries ?? []).flatMap((e) => (e.poolId ? [e.poolId] : [])),
		]),
	)

// Whether `target` is `from` or is listed by it at any depth. A pool may list
// `from` only when this is false for (from, the pool itself): otherwise the
// pool would contain itself ([Currency 15]).
export const reaches = (graph: PoolGraph, from: string, target: string) => {
	const seen = new Set<string>()
	const stack = [from]
	while (stack.length > 0) {
		const id = stack.pop()!
		if (id === target) return true
		if (seen.has(id)) continue
		seen.add(id)
		stack.push(...(graph.get(id) ?? []))
	}
	return false
}

// "3", or "4-8".
export const rangeText = (r: Range) =>
	r.min === r.max ? String(r.min) : `${r.min}-${r.max}`

// "Long sword x2-5 (good iron), weight 3"
export const summarizeEntry = (
	e: PoolEntry,
	name: (e: PoolEntry) => string,
) => {
	const gear = [e.qualifiers?.quality, e.qualifiers?.material]
		.filter(Boolean)
		.join(' ')
	const amount = e.amount ? ` x${rangeText(e.amount)}` : ''
	return `${name(e)}${amount}${gear ? ` (${gear})` : ''}, weight ${e.weight}`
}

// "Magic items x1-2 (30%)"
export const summarizeDraw = (d: LootDraw, poolName: (id: string) => string) =>
	`${poolName(d.poolId)} x${rangeText(d.count)}${d.chance !== undefined ? ` (${d.chance}%)` : ''}`

// "1d4 gold (50%)"
export const summarizeCoin = (currency: string, c: LootCoin) =>
	`${c.count}d${c.die} ${currency}${c.chance !== undefined ? ` (${c.chance}%)` : ''}`

// Every item `_id` a pool can give, at any depth (a pool may list pools). A
// pool that isn't in `pools` adds nothing; a loop is safe.
export const poolItemIds = (
	poolId: string,
	pools: { _id: string; entries?: PoolEntry[] }[],
): string[] => {
	const byId = new Map(pools.map((p) => [p._id, p]))
	const seen = new Set<string>()
	const items = new Set<string>()
	const stack = [poolId]
	while (stack.length > 0) {
		const id = stack.pop()!
		if (seen.has(id)) continue
		seen.add(id)
		for (const e of byId.get(id)?.entries ?? []) {
			if (e.itemId) items.add(e.itemId)
			if (e.poolId) stack.push(e.poolId)
		}
	}
	return [...items]
}
