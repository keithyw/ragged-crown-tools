---
name: npcs
description: Make, redo or adjust Ragged Crown NPCs (characters the designer authors in full, with a race, classes and levels, attributes, skills, a deity and gear, which the player can recruit) in the sandbox so the owner can review them. Use when asked to create or tweak an NPC, a recruit or a companion. Not for monsters, and not for townspeople who only talk (those are objects).
---

# NPCs

**Read `.claude/skills/shared/RULES.md` first** for where you may write, ids, tags, batches and fixing. Its glyph, sprite and `kind` rules don't apply here: an NPC has none of the three (a portrait comes later). This file is only what is particular to NPCs. The model is in DATA-MODEL.md 22.

An NPC is a character the player can recruit: a full sheet, unlike a monster. A townsperson who only talks is an object with dialog (the objects skill), not an NPC.

- Collection: `npcs`.
- Batch cap: 3. Each NPC is a lot to review, and its story matters more than its numbers.
- Proposal columns: `id`, name, gender, race, classes with level and XP, age, hp, sp, the seven attributes, skills with points, deity, gear (with qualifiers and slot), and a line on who they are. Mark anything new that it needs (a skill, an item), each with its own row.
- Sandbox UI page: NPCs.

## Document

```json
{
  "id": "GRIMARROW", "name": "Grimarrow", "gender": "male",
  "description": "Who they are, in a paragraph or two.",
  "raceId": "<the _id of a race>",
  "classes": [
    { "classId": "<the _id of the cleric>", "level": 1, "xp": 0 },
    { "classId": "<the _id of the ranger>", "level": 1, "xp": 0 }
  ],
  "age": 45, "hp": 24, "sp": 0,
  "attributes": { "strength": 16, "dexterity": 15, "intelligence": 14, "wisdom": 15, "personality": 12, "speed": 17, "constitution": 16 },
  "skills": [{ "skillId": "<the _id of a skill>", "points": 1 }],
  "deityId": "<the _id of a deity>",
  "inventory": [
    { "uid": "<a new uuid>", "itemId": "<a long bow's _id>", "qualifiers": { "quality": "good", "material": "wood" }, "slot": "hand1" },
    { "uid": "<a new uuid>", "itemId": "<arrows' _id>", "quantity": 20 }
  ]
}
```

- `id`, `name`, `description`, `gender`, `raceId`, `classes`, `age`, `hp`, `sp`, `attributes`: **required**.
- `gender`: `male`, `female` or `non-binary`.
- `classes`: **required, at least one** (only the starting characters are level 0; [NPCs 10]). **Each class has its own level (1 or more) and XP** (owner, 2026-12-21): XP a multi-class character gains is split evenly between its classes, and a trainer levels one class at a time, so the levels may differ. **XP is what the level needs** ([NPCs 11]), from the chart in DATA-MODEL 21.1 with the class's `xpPercent`: at 100%, level 1 is 0, 2 is 1000, 3 is 3000, 4 is 6000, 5 is 10000 (a level 3 cleric at 90% has 2700).
- `attributes`: all seven, whole numbers, 1 or more. **No creation limits**: an NPC can go past the race's maximum. A misspelt key is refused.
- `hp`, `sp`: the maximums; a recruit joins at full.
- `skills`: optional. Nothing uses `points` yet; 1 per skill unless asked.
- `spellIds`: optional, spells' `_id`s from the sandbox's `spells`, **prayers only, and only for an NPC with the `CLERIC` class** (the MCP refuses otherwise). A place to list what the NPC knows; nothing else restricts it (no deity or school check), so pick prayers that suit the story.
- `inventory`: optional, one entry per thing carried, each with a fresh `uid`.
  - `quantity` only on an item with a `maxQuantity`, and at most that.
  - `qualifiers` only on weapons and armor, with a material the type allows. Blank means rolled when the NPC is recruited.
  - `slot` marks it equipped: a weapon or a carried light in `hand1` or `hand2`; armor in the slot of its `type` (`ring1` to `ring10`, `earring1` and `earring2`). One thing per slot. A shield and a two-handed weapon don't go together, and a brooch needs a cloak: the MCP doesn't check those, so you do.
- Every `_id` (race, classes, skills, deity, items) is from the sandbox, never the `id`, and the MCP refuses one that doesn't exist. **Reuse before creating**; anything missing is made first with its own skill.
- `currency`: optional, the coins they join with, such as `{ "gold": 10, "silver": 15 }`: whole numbers, 1 or more. Coins are never `inventory` entries.
- `tags`: optional. Few or none.

## Choosing numbers

Attributes, hp and age are guesses for the owner to correct; say so. Keep them within reach of the race's limits unless the story calls for more, and meet each class's `minimums`. Check the deity's ethos against the classes and skills, and say when something conflicts (a cleric whose ethos forbids edged weapons, with a sword skill); a skill the race grants beats a prohibition (DATA-MODEL.md 15).

## Never put these in the data

The model doesn't hold a portrait, where the NPC stands in the world, or how they are recruited ([NPCs 4]). Create the sheet and **say what you left out**; don't hide a rule in the description.

## Match what exists

Before proposing, list `npcs`, `races`, `classes`, `skills`, `deities` and the items on **both** servers, and check that a new `id` is free on both.

## Fixing one

As in RULES: read the whole document, change what is wrong, `replace_doc` with the whole thing, every list included. Keep each gear entry's `uid`.
