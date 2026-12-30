// Skill categories (DATA-MODEL.md 21.3). A class locks most of its points per
// level to one.
//
// The relative import is for the MCP, which runs schema files through tsx and
// doesn't resolve '@/' (ARCHITECTURE.md 6.1).
import type { SkillCategory, SkillPointPool } from '../types/skill'

// `Record` makes tsc fail if a category is missing here.
export const SKILL_CATEGORY_LABELS: Record<SkillCategory, string> = {
	weapons: 'Weapons',
	academic: 'Academic',
	spiritual: 'Spiritual',
	sleightOfHand: 'Sleight of hand',
}

export const SKILL_CATEGORIES = Object.keys(
	SKILL_CATEGORY_LABELS,
) as SkillCategory[]

// A class's points: one amount per category, plus points for any of them.
export const SKILL_POINT_LABELS: Record<SkillPointPool, string> = {
	...SKILL_CATEGORY_LABELS,
	free: 'Free',
}

export const SKILL_POINT_POOLS = Object.keys(
	SKILL_POINT_LABELS,
) as SkillPointPool[]
