---
name: races
description: Make, redo or adjust Ragged Crown character races (human, half-elf, halfling, dwarf and other peoples a player can choose) in the sandbox so the owner can review them. Use when asked to create or tweak a race, its attributes or its starting age, including several at once. Not for monsters.
---

# Races

**Read `.claude/skills/shared/RULES.md` first** for where you may write, ids, tags, batches and fixing. Its glyph, sprite and `kind` rules don't apply here: a race has none of the three. This file is only what is particular to races. The model is DATA-MODEL.md 15.

A race is a people the **player** can choose for a character. The goblins and orcs the party fights are monsters (the monsters skill), even if a playable race of the same name is made later.

- Collection: `races`.
- Batch cap: the default, 10.
- Proposal columns: `id`, name, description, each attribute that differs from the standard (`strength 12 (5-19)`), starting age, traits and starting skills (new ones marked), `tags`, and the reason it earns its place.
- Sandbox UI page: Races.

## Document

```json
{
  "id": "DWARF", "name": "dwarf",
  "description": "Stout, stubborn folk of the mountains, slow on their feet but hard to wear down.",
  "tags": ["humanoid"],
  "attributes": {
    "constitution": { "base": 12, "min": 5, "max": 19 },
    "speed": { "base": 8, "max": 16 }
  },
  "startingAge": { "min": 40, "max": 50 },
  "traitIds": ["<the _id of a trait>"],
  "skillIds": ["<the _id of a character skill>"]
}
```

- `id`, `name`, `description`, `startingAge`: **required**.
- `attributes`: optional. Keys are `strength`, `dexterity`, `intelligence`, `wisdom`, `personality`, `speed` and `constitution`, each with an optional `base`, `min` and `max`: whole numbers, 1 or more, with min <= base <= max.
  - **The standard is base 10, min 3, max 18. Send only what differs**; anything left out is the standard, and a human has no `attributes` at all. The limits are checked with the standard filled in, so a `base` of 2 needs a lower `min` too.
  - `base` is where the attribute starts in character creation (nothing is rolled; the player spends points). `min` and `max` limit creation only, not the character's later life.
  - Spell the keys exactly: a misspelt one inside `attributes` is dropped **without a warning**, so compare the stored copy with what you sent.
- `startingAge`: `min` and `max`, whole numbers, 1 or more, the youngest and oldest a new character can be.
- `traitIds`: optional, what the race is born with, `_id`s from the sandbox's `traits`.
- `skillIds`: optional, `_id`s from the sandbox's `skills`. The race knows them from the start, **even if an ethos prohibits them**, so give one only when the request asks.
- Both hold `_id`s, never the `id`, and the MCP refuses one that doesn't exist. **Create what is missing first** (the traits and character-skills skills), with its own row in the proposal, and reuse before creating.
- `tags`: optional, hidden from the player. The existing races are `humanoid`.

## Choosing numbers

Every number is a guess for the owner to correct; say so. Use the stored races for scale: a half-elf moves a few attributes by 1; a halfling, with strength 6 and dexterity 14, is about as far as one goes. A race may total more or less than a human, because it is balanced elsewhere, so don't force the sum to match. Give the total difference in the proposal all the same.

Two races earn their places by differing in their attributes, traits or skills and reading as different peoples. A mountain dwarf and a hill dwarf with the same numbers are one race.

## Never put these in the data

Special abilities, resistances and infravision are **traits**, not text on the race. The model doesn't hold size, movement, equipment or class limits, languages, lifespan or aging, or an ethos. Create the plain race and **say what you left out**; don't hide a rule in the description ("sees in the dark, immune to poison"). Flavour is fine there.

## Match what exists

Before proposing, list `races` on **both** servers, and check that a new `id` is free on both.

## Fixing one

As in RULES: read the whole document, change what is wrong, `replace_doc` with the whole thing, every attribute, trait and skill included. An attribute you leave out goes back to the standard.
