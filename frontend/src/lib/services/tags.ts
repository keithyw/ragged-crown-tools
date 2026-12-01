import type { Tag } from '@/lib/types'
import { collectionService, type StoredDoc } from './collection'

// Creates the tags that don't exist yet. The values are already trimmed,
// lowercased and unique (tagListSchema).
const createMissingTags = async (tags: string[] | undefined) => {
	if (!tags?.length) return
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
	create: async <TData extends { tags?: string[] }>(
		collectionName: string,
		data: TData,
	): Promise<StoredDoc<TData>> => {
		await createMissingTags(data.tags)
		return collectionService.create<TData>(collectionName, data)
	},
	put: async <TData extends { tags?: string[] }>(
		collectionName: string,
		id: string,
		data: TData,
	): Promise<StoredDoc<TData>> => {
		await createMissingTags(data.tags)
		return collectionService.put<TData>(collectionName, id, data)
	},
}
