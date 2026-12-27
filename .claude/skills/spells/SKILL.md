---
name: spells
description: Make, redo or adjust Ragged Crown spells and prayers (a fireball, a healing prayer, a light spell) in the sandbox so the owner can review them. Use when asked to create or tweak a spell or prayer, including several at once ("the cleric's first prayers"). Not for the spell effects they are built from.
---

# Spells

**Read `.claude/skills/shared/RULES.md` first** for where you may write, ids, tags, batches and fixing. Its glyph, sprite and `kind` rules don't apply here: a spell has none of the three. This file is only what is particular to spells. The model is DATA-MODEL.md 23.

A spell is what a character casts, built from spell effects (16). The effect says what happens (fire damage, healing); the spell says how much, to whom, how far, for how long and at what cost. Effects don't scale; spells do, with the caster's level.

- Collection: `spells`. Sandbox UI page: Spells.
- Batch cap: the default, 10.
- Proposal columns: `id`, name, spell or prayer, description, mana cost, target, range, duration, each effect with its amount, `tags`.

## Document

```json
{
  "id": "CURE_LIGHT_WOUNDS", "name": "cure light wounds",
  "description": "a prayer that closes minor wounds",
  "isPrayer": true,
  "spCost": 2,
  "target": "character",
  "effects": [
    { "effectId": "<the _id of HEAL>",
      "amount": { "base": { "count": 1, "die": 6 }, "bonus": 2, "perLevel": 1 } }
  ]
}
```

- `id`, `name`, `description`, `spCost`, `effects`: **required**. `effects` has at least one, each `effectId` a different `_id` from the sandbox's `spell_effects`, never the `id`. The MCP refuses one that doesn't exist, so **create a missing effect first** with the spell-effects skill, as its own row in the proposal.
- `isPrayer`: `true` for a prayer, which draws its power from a deity. Leave it out for a spell; never store `false`.
- `spCost`: mana (`sp`) **per level**, a whole number, 0 or more. The caster picks the level to cast at, up to their caster level, and pays `spCost` times it, so keep the base small.
- `target`: optional, one of `character`, `party`, `monster`, `monsterGroup`, `allMonsters` (`frontend/src/lib/constants/spellEffect.ts` wins). It **replaces** its effects' targets, so set it whenever the spell has one.
- `range`: optional, a plain whole number for now. Nothing in the game measures it yet; leave it out unless the request names one.
- `duration`: optional. A whole number of minutes (a combat round is one), or `"combat"` for the whole fight. Leave it out for an instant spell.
- `durationPerLevel`: optional, minutes added per level cast at. Only with a `duration` in minutes. When the time comes from the level alone (10 minutes per level), `duration` is 0.
- `light`: optional, `{ radius, everyLevels?, maxRadius? }`, for a spell that lights the dark. With `everyLevels`, the radius grows by 1 at level 1 and every N levels after it, up to `maxRadius`. A torch is radius 3, a lantern 4.
- `tags`: optional, from the shared list, as in RULES.

## Amounts

An effect's `amount` is `(base roll + bonus + perLevel x level + steps) x (timesLevel ? level : 1)`, with the level the caster chose to cast at (at most the level of the class that casts it; the highest, if several can).

- `base`: dice, `{ count, die }` (`die` is 4, 6, 8, 10, 12, 20 or 100). Leave it out for a flat amount.
- `everyLevels`: `steps` is 1 at level 1 and 1 more every N levels after it (+1 to hit every other level is `{ "everyLevels": 2 }`). Optional.
- `bonus`: a set number added to the roll (1d6 + 2). Optional.
- `perLevel`: added once per caster level. Optional, 0 or more.
- `timesLevel`: `true` to multiply the total by the level; leave it out otherwise.
- An effect that needs no number (a teleport, a light) has no `amount`. **Per effect**: a frostfire bolt sets its fire and its ice apart.
- The numbers are the designer's to tune. Propose small, plain ones and say they are a first guess.

## Never put these in the data

No schools (not built; a cleric is the only caster, so `isPrayer` does the job), spell level, minimum level, components, oratory, cast time, cooldown, or who may learn it. **Say what you left out**, and don't hide it in the description. The owner is collecting use cases for these, so name any that a request clearly needed.

## Match what exists

Before proposing, list `spells` and `spell_effects` on **both** servers, and check a new `id` in `spells` on both. Reuse an effect over creating a near-copy.

## Fixing one

As in RULES: read the whole document, change what is wrong, `replace_doc` with the whole thing.
