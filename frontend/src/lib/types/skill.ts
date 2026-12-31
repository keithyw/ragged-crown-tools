import type { ItemValue } from './defs'
import type { WeaponType } from './gear'

export type SkillCategory =
	'weapons' | 'academic' | 'spiritual' | 'sleightOfHand'

// Where a level's points may go: one category, or `free` for any.
export type SkillPointPool = SkillCategory | 'free'

// A document of the `skills` collection (DATA-MODEL.md 17): something a
// character learns. Shared with the game (listed in shared.ts): types only,
// nothing tools-only.
export interface Skill {
	id: string // business key, e.g. SWORDS
	name: string
	description: string
	tags?: string[] // the shared list (DATA-MODEL.md 1.7)
	category: SkillCategory // which skill points raise it (21.3)
	// The weapons it covers: at least one in the `weapons` category, absent in
	// the others (17.1).
	weaponTypes?: WeaponType[]
	value?: ItemValue // base price at a trainer (24.5), before its adjustment
}
