// Who a spell effect is applied to (DATA-MODEL.md 16).
//
// The relative import is for the MCP, which runs schema files through tsx and
// doesn't resolve '@/' (ARCHITECTURE.md 6.1).
import type { SpellEffectTarget } from '../types/spellEffect'

// `Record` makes tsc fail if a target is missing here.
export const SPELL_EFFECT_TARGET_LABELS: Record<SpellEffectTarget, string> = {
	character: 'One character',
	party: 'The whole party',
	monster: 'One monster',
	monsterGroup: 'A group of monsters',
	allMonsters: 'All monsters in the fight',
}

export const SPELL_EFFECT_TARGETS = Object.keys(
	SPELL_EFFECT_TARGET_LABELS,
) as SpellEffectTarget[]
