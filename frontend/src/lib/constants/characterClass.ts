// The levels of class (DATA-MODEL.md 21).
//
// The relative import is for the MCP, which runs schema files through tsx and
// doesn't resolve '@/' (ARCHITECTURE.md 6.1).
import type { ClassTier } from '../types/characterClass'

// `Record` makes tsc fail if a tier is missing here.
export const CLASS_TIER_LABELS: Record<ClassTier, string> = {
	core: 'Core class',
	subclass: 'Sub-class',
	discipline: 'Discipline',
}

export const CLASS_TIERS = Object.keys(CLASS_TIER_LABELS) as ClassTier[]
