// A document of the `traits` collection (DATA-MODEL.md 18): an inherent quality
// a race, a class or something else gives a character. Not a skill: it can't be
// trained. Shared with the game (listed in shared.ts): types only, nothing
// tools-only.
export interface Trait {
	id: string // business key, e.g. INFRAVISION
	name: string
	description: string
	tags?: string[] // the shared list (DATA-MODEL.md 1.7)
	isActive?: boolean // the player triggers it; absent = passive
	effectIds?: string[] // spell effects' _ids
	prohibitedTags?: string[] // what carries one of these tags is off limits
}
