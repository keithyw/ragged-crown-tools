// A document of the `ethos` collection (DATA-MODEL.md 19): a character's belief
// system, what it stands for and what it forbids. Shared with the game (listed
// in shared.ts): types only, nothing tools-only.
export interface Ethos {
	id: string // business key, e.g. PALADIN
	name: string
	description: string
	tags?: string[] // what it stands for, from the shared list (DATA-MODEL.md 1.7)
	prohibitedTags?: string[] // what it forbids, as on a trait
}
