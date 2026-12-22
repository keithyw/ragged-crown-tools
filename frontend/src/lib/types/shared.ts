// Everything in this list is shared with the game, which imports it through a
// `@shared/types` path alias ([Game 10], ARCHITECTURE.md 5). Tools-only types
// (sprite, zoneSpec, zoneReview, ...) stay out of it. The MCP maps `@/lib/types` here, so it doesn't pull in the
// UI types.
export * from './core'
export * from './defs'
export * from './gear'
export * from './interactions'
export * from './map'
export * from './difficulty'
export * from './currency'
export * from './loot'
export * from './race'
export * from './spellEffect'
export * from './spell'
export * from './skill'
export * from './trait'
export * from './ethos'
export * from './deity'
export * from './characterClass'
export * from './npc'
