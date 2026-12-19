import type { Tag } from '@/lib/types'
import { collectionService, type StoredDoc } from './collection'

// The fields of a document that hold tag values: its own tags, and the ones it
// forbids (a trait, an ethos or a class).
interface Tagged {
	tags?: string[]
	prohibitedTags?: string[]
}

// Creates the tags that don't exist yet. The values are already trimmed and
// lowercased (tagListSchema).
const createMissingTags = async (data: Tagged) => {
	const tags = [
		...new Set([...(data.tags ?? []), ...(data.prohibitedTags ?? [])]),
	]
	if (tags.length === 0) return
	const stored = await collectionService.fetch<Tag>('tags', {
		filter: { tag: tags },
	})
	const known = new Set(stored.map((t) => t.tag))
	for (const tag of tags) {
		if (!known.has(tag)) {
			await collectionService.create<Tag>('tags', { tag })
		}
	}
}

// create and put for documents that carry tags (defs and sprites): a new value
// becomes a tag before the document is saved, so a saved document never names
// a tag that isn't in the collection (DATA-MODEL.md 1.7).
export const taggedService = {
	create: async <TData extends Tagged>(
		collectionName: string,
		data: TData,
	): Promise<StoredDoc<TData>> => {
		await createMissingTags(data)
		return collectionService.create<TData>(collectionName, data)
	},
	put: async <TData extends Tagged>(
		collectionName: string,
		id: string,
		data: TData,
	): Promise<StoredDoc<TData>> => {
		await createMissingTags(data)
		return collectionService.put<TData>(collectionName, id, data)
	},
}
