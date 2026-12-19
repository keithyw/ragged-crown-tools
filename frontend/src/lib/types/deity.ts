// A document of the `deities` collection (DATA-MODEL.md 20): a god a character
// can follow, which brings an ethos and boons. Shared with the game (listed in
// shared.ts): types only, nothing tools-only.
export interface Deity {
	id: string // business key
	name: string
	description: string
	tags?: string[] // the shared list (DATA-MODEL.md 1.7)
	ethosIds: string[] // ethos _ids, at least one
	traitIds?: string[] // the boons: traits' _ids
}
