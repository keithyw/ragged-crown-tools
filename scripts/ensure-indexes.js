// Creates the unique index on the user-facing `id` for each collection. `tags`
// has no `id`: it is unique on `tag` instead.
// Run through the Makefile (make db-indexes / make sandbox-indexes), which
// pipes this file into mongosh inside the right container and database.
//
// Idempotent: re-running with the same definition does nothing. A failure on
// one collection (e.g. existing duplicate ids) is reported and the rest still
// run; the exit code is 1 if anything failed.
//
// KEEP IN SYNC with validCollections in backend/internal/collection/middleware.go
// (and the copy in mcp/src/index.ts). `events` is left out on purpose: it is
// reserved and unused. To run only some collections:
//   make db-indexes COLLECTIONS="new_thing other_thing"

const all = ['tile_defs', 'items', 'entities', 'monsters', 'merchants', 'zones', 'sprites', 'zone_specs', 'difficulty_configs', 'loot_tables', 'tags', 'themes', 'races', 'spell_effect_types', 'spell_effects', 'spells', 'skills', 'traits', 'ethos', 'deities', 'classes', 'npcs']
const only = (process.env.RC_COLLECTIONS || '').split(' ').filter(Boolean)
const names = only.length > 0 ? only : all

let failed = 0
for (const name of names) {
	try {
		// Partial: documents with no string `id` are not indexed, so they
		// don't collide with each other as "null".
		const key = name === 'tags' ? 'tag' : 'id'
		db.getCollection(name).createIndex(
			{ [key]: 1 },
			{
				name: `${key}_unique`,
				unique: true,
				partialFilterExpression: { [key]: { $type: 'string' } },
			},
		)
		// Terrain also has a short `code` for zone grids ([Terrain 1]).
		if (name === 'tile_defs') {
			db.getCollection(name).createIndex(
				{ code: 1 },
				{
					name: 'code_unique',
					unique: true,
					partialFilterExpression: { code: { $type: 'string' } },
				},
			)
		}
		print(`ok      ${db.getName()}.${name}`)
	} catch (e) {
		failed++
		print(`FAILED  ${db.getName()}.${name}: ${e.message}`)
	}
}

quit(failed > 0 ? 1 : 0)
