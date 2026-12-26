// Relative imports only: the schemas use this, and the MCP runs them through
// tsx, which doesn't resolve '@/' (ARCHITECTURE.md 6.1).
import type { RandomRoll } from '../types/core'
import type { MonsterAttack } from '../types/defs'

// A monster's attacks. One stored before lists ([Combat 34]) held a single
// `damage`, and reads as a list of one melee attack.
export const monsterAttacks = (m: {
	attacks?: MonsterAttack[]
	damage?: RandomRoll
}): MonsterAttack[] => {
	if (m.attacks) return m.attacks
	return m.damage ? [{ name: 'Attack', damage: m.damage }] : []
}
