// What spell effects are made of (DATA-MODEL.md 16). Shared with the game
// (listed in shared.ts): types only, nothing tools-only.

// A document of the `spell_effect_types` collection: one kind of thing an
// effect can do, such as fire damage or healing. The tags say what it is
// (fire, dot, elemental, damage).
export interface SpellEffectType {
	id: string // business key, e.g. FIRE_DAMAGE
	name: string
	description: string
	tags?: string[] // the shared list (DATA-MODEL.md 1.7)
}

// Who an effect is applied to. `character` and `party` mean the same as in
// StatTarget; the rest are for a fight.
export type SpellEffectTarget =
	'character' | 'party' | 'monster' | 'monsterGroup' | 'allMonsters'

// A document of the `spell_effects` collection: a fireball, a frostfire bolt.
// It may combine several types.
export interface SpellEffect {
	id: string
	name: string
	description: string
	tags?: string[] // its own, on top of its types' tags
	typeIds: string[] // spell effect types' _ids, at least one
	target?: SpellEffectTarget // absent = nothing to target, or not decided
}
