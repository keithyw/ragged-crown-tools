---
name: traits
description: Make, redo or adjust Ragged Crown character traits (inherent qualities such as infravision, sleep resistance or a sensitivity to sunlight) in the sandbox so the owner can review them. Use when asked to create or tweak a trait, including several at once ("the elf's traits"). Not for skills a character learns.
---

# Traits

**Read `.claude/skills/shared/RULES.md` first** for where you may write, ids, tags, batches and fixing. Its glyph, sprite and `kind` rules don't apply here: a trait has none of the three. This file is only what is particular to traits. The model is DATA-MODEL.md 18.

A trait is an inherent quality that a race, a class or something else gives a character. It can't be trained or leveled; something a character learns is a character skill. What a character believes, and so refuses, is an ethos.

- Collection: `traits`.
- Batch cap: the default, 10, counting any spell effects and types made for them.
- Proposal columns: `id`, name, description, active or passive, the spell effects it uses (new ones marked), `prohibitedTags`, `tags`, and the reason it earns its place.
- Sandbox UI page: Traits.

## Document

```json
{
  "id": "SLEEP_RESISTANCE", "name": "sleep resistance",
  "description": "Elven blood makes it hard to put this character to sleep by magic.",
  "effectIds": ["<the _id of its spell effect>"]
}
```

- `id`, `name`, `description`: **required**.
- `isActive`: send `true` only when the player triggers the trait, **never `false`** (absent means passive).
- `effectIds`: optional, `_id`s from the sandbox's `spell_effects`, never the `id`. The MCP refuses one that doesn't exist, so **create a missing effect first** (the spell-effects skill, with its own row in the proposal). Leave it out only when the trait has nothing to do but prohibit.
- `prohibitedTags`: optional, tags whose things are off limits to the character (`edged`). Only when the request asks for a limit, and only tags that exist and are on the things meant. Not the same as `tags`, which describe the trait itself.
- `tags`: optional. Few or none.

## Never put these in the data

The model has no numbers or conditions: how far infravision reaches, the percentage of a resistance, "only in sunlight", uses per day, a cost. Nor who has the trait: a race or deity lists its traits itself (`traitIds`), and so does a class. Create the plain trait and **say what you left out**. The description may say in words what it is, but not hide a rule ("90% resistance").

A negative trait (a drow's sensitivity to sunlight) has no flag: its effects and description say so.

## Match what exists

Before proposing, list `traits` and `spell_effects` on **both** servers, and check that a new `id` is free on both. Two traits earn their places by doing something different, not by belonging to different races.

## Fixing one

As in RULES: read the whole document, change what is wrong, `replace_doc` with the whole thing. `isActive` that is on stays; one that is off stays out.
