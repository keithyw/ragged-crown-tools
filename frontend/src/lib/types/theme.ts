import type { ZoneStatus } from './zoneReview'

// A document of the `themes` collection (DATA-MODEL.md 2.6): the feeling of a
// zone and the defs that suit it. Tools only: the game never reads one.
export interface Theme {
	id: string
	name: string
	description: string // what the theme is about; the theme skill's prompt
	// Each list holds def _ids. A def may be in any number of themes.
	terrainIds?: string[] // terrain defs
	objectIds?: string[] // object defs
	portalIds?: string[] // portal defs
	itemIds?: string[] // item, weapon and armor defs
	monsterIds?: string[] // monster defs
	status?: ZoneStatus // as on a generated zone (DATA-MODEL.md 2.4)
	reviewNote?: string // a redo needs one
}
