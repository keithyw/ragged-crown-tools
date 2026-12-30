import type { Attribute } from './race'
import type { SkillPointPool } from './skill'

// A document of the `classes` collection (DATA-MODEL.md 21): a class a
// character can take, pieced together from skills, traits and ethos. Shared
// with the game (listed in shared.ts): types only, nothing tools-only.

// Fighter is a core class, ranger a subclass, kensai a discipline.
export type ClassTier = 'core' | 'subclass' | 'discipline'

// Not `Class`, which reads too much like the keyword.
export interface CharacterClass {
	id: string // business key, e.g. FIGHTER
	name: string
	description: string
	tier: ClassTier
	connectedIds?: string[] // classes' _ids: having one makes this one cheaper
	pointCost: number // class points
	levelsPerAttackDie: number // to-hit: one extra d6 per this many levels (29)
	xpPercent: number // percentage of the shared XP chart (DATA-MODEL.md 21.1)
	hpPerLevel: number // hit points each level gives (DATA-MODEL.md 21.2)
	// Spell points each level gives, and the attribute whose bonus adds to it
	// (21.4). Both or neither: a class that doesn't cast has no SP.
	spPerLevel?: number
	spAttribute?: Attribute
	skillPoints: Partial<Record<SkillPointPool, number>> // per level (21.3)
	tags?: string[] // the shared list (DATA-MODEL.md 1.7)
	prohibitedTags?: string[] // tags whose things are off limits
	minimums?: Partial<Record<Attribute, number>> // left out = no minimum
	skillIds?: string[] // skills' _ids
	traitIds?: string[] // traits' _ids
	ethosIds?: string[] // ethos _ids
}
