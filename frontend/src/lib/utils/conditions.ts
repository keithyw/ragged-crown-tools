// Relative imports only: the MCP runs this through tsx.
import type { Condition, ConditionLeaf } from '../types/interactions'

// The single checks inside a condition, however NOT, ALL and ANY wrap them.
export const conditionLeaves = (c: Condition): ConditionLeaf[] => {
	switch (c.type) {
		case 'NOT':
			return [c.condition]
		case 'ALL':
		case 'ANY':
			return c.conditions.flatMap(conditionLeaves)
		default:
			return [c]
	}
}
