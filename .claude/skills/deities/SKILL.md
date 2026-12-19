---
name: deities
description: Make, redo or adjust Ragged Crown deities (gods a character can follow, which bring an ethos and boons) in the sandbox so the owner can review them. Use when asked to create or tweak a deity, god or religion, including several at once ("a pantheon").
---

# Deities

**Read `.claude/skills/shared/RULES.md` first** for where you may write, ids, tags, batches and fixing. Its glyph, sprite and `kind` rules don't apply here: a deity has none of the three. This file is only what is particular to deities. The model and the world behind it are in DATA-MODEL.md 20.

A deity is a god a character can follow. It brings an ethos, with its restrictions, and may give boons.

- Collection: `deities`.
- Batch cap: the default, 10, counting any ethos, traits and effects made for them.
- Proposal columns: `id`, name, description, its ethos **and what that prohibits**, its boons, `tags`, and the reason it earns its place. Mark new ethos and traits, each with its own row.
- Sandbox UI page: Deities.

## Document

```json
{
  "id": "FOREST_GOD", "name": "forest god",
  "description": "The quiet keeper of the deep woods, remembered by those who still leave offerings at the treeline.",
  "ethosIds": ["<the _id of an ethos>"],
  "traitIds": ["<the _id of a trait>"]
}
```

- `id`, `name`, `description`: **required**. Names and lore are the owner's world: use what the request gives, and otherwise propose them for approval.
- `ethosIds`: **required**, one or more `_id`s from the sandbox's `ethos`.
- `traitIds`: optional, the boons, `_id`s from the sandbox's `traits`. Leave it out for a deity with none.
- Both hold `_id`s, never the `id`, and the MCP refuses one that doesn't exist. **Create what is missing first**, bottom up (the ethos, traits and spell-effects skills), and reuse before creating.
- `tags`: optional. Few or none.

If a deity has several ethos, say when one forbids what another stands for.

## Never put these in the data

The model doesn't hold who may follow the deity (race, class), prayers, powers or numbers, holy symbols or places, rival gods, alignment, or how it is discovered. Create the plain deity and **say what you left out**. Lore may go in the description in a sentence; a rule may not ("elves only").

## Match what exists

Before proposing, list `deities`, `ethos` and `traits` on **both** servers, and check that a new `id` is free on both. Two earn their places by bringing a different ethos or boons, or by a clearly different place in the world.

## Fixing one

As in RULES: read the whole document, change what is wrong, `replace_doc` with the whole thing, both lists included.
