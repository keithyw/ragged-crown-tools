// A document of the `tags` collection (DATA-MODEL.md 1.7). Tools only: the game
// reads the values on a def (`BaseDef.tags`), not these documents.
export interface Tag {
	tag: string // unique, trimmed and lowercased
}
