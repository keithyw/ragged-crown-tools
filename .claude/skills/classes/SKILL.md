---
name: classes
description: Make, redo or adjust Ragged Crown character classes (fighter, cleric, ranger, kensai and other things a character trains as) in the sandbox so the owner can review them. Use when asked to create or tweak a class, sub-class or discipline, including several at once ("the fighter disciplines"). Not for races, single skills or an ethos.
---

# Classes

**Read `.claude/skills/shared/RULES.md` first** for where you may write, ids, tags, batches and fixing. Its glyph, sprite and `kind` rules don't apply here: a class has none of the three. This file is only what is particular to classes. The model is in DATA-MODEL.md 21.

A class is what a character becomes by training. It is pieced together from skills, traits and ethos.

- Collection: `classes`.
- Batch cap: the default, 10, counting any skills, traits, effects and ethos made for them.
- Proposal columns: `id`, name, description, tier, cost, levels per attack die, XP percentage, HP per level, SP per level, skill points per level, connected classes, skills, traits, ethos, what it prohibits, minimums, and the reason it earns its place. Mark anything new that it needs, each with its own row.
- Sandbox UI page: Classes.

## Document

```json
{
  "id": "PALADIN", "name": "paladin",
  "description": "A holy warrior who fights for those who can't.",
  "tier": "subclass", "pointCost": 2, "levelsPerAttackDie": 1, "xpPercent": 120, "hpPerLevel": 10,
  "skillPoints": { "weapons": 4, "free": 1 },
  "connectedIds": ["<the _id of the fighter>", "<the _id of the cleric>"],
  "minimums": { "strength": 12, "wisdom": 12 },
  "skillIds": ["<the _id of a character skill>"],
  "ethosIds": ["<the _id of an ethos>"]
}
```

- `id`, `name`, `description`, `tier`, `pointCost`, `levelsPerAttackDie`, `xpPercent`, `hpPerLevel`, `skillPoints`: **required**.
- `xpPercent`: whole number, the class's percentage of the XP chart (DATA-MODEL.md 21.1); higher levels more slowly. Core: thief 80, cleric 90, fighter 100, mage 130. A subclass is its core class plus 20 (ranger 120). A discipline is the same as its core class (kensai 100).
- `hpPerLevel`: whole number, 1 or more: the hit points each level gives, never rolled (DATA-MODEL.md 21.2). Core: fighter 10, cleric 8, thief 6, mage 4. A subclass or discipline takes its core class's number; a tougher one (a barbarian) may be higher.
- `spPerLevel` and `spAttribute`: the spell points each level gives and the attribute whose bonus adds to it (DATA-MODEL.md 21.4). Only for a class that casts; set both or neither. Cleric: 8, `wisdom`. A mage's number is not decided (its attribute will be `intelligence`), nor which subclasses cast: ask.
- `skillPoints`: the points each level gives, by where they may be spent (DATA-MODEL.md 21.3). Keys are `weapons`, `academic`, `spiritual`, `sleightOfHand` and `free` (any category); leave out the empty ones. Every class gets 5 in all. Core: fighter weapons 4; cleric weapons 2, spiritual 2; thief weapons 2, sleightOfHand 2; mage weapons 1, academic 3; each with free 1. A subclass or discipline takes its core class's split. A misspelt key is dropped **without a warning**.
- `levelsPerAttackDie`: whole number, 1 or more: the class's row of the to-hit table (DATA-MODEL.md 29), one extra d6 per this many levels. Fighter 1, cleric 2, thief 3, mage 4. A subclass or discipline sets its own, usually the row of the class it draws on.
- `tier`: `core` (fighter, mage, thief, cleric), `subclass` (ranger, paladin) or `discipline` (kensai).
- `pointCost`: whole number, 0 or more, the full price. The discount for a connected class is the game's.
- `connectedIds`: the classes it draws on, never itself. Write it on the more specialized class only: the paladin names the fighter, not the other way round. A core class normally has none.
- `skillIds`, `traitIds`, `ethosIds`: optional. All four lists hold `_id`s from the sandbox, never the `id`, and the MCP refuses one that doesn't exist. **Create what is missing first**, bottom up (skills, effects, traits, ethos, then core classes before what connects to them), and reuse before creating.
- `prohibitedTags`: optional, tags whose things are off limits. Only when the request asks, and not when its ethos already prohibits the same tag. List what carries the tag, as the ethos skill says.
- `minimums`: optional. Keys are `strength`, `dexterity`, `intelligence`, `wisdom`, `personality`, `speed` and `constitution`, whole numbers, 1 or more. Leave out an attribute with no minimum. A misspelt key is dropped **without a warning**, so compare the stored copy with what you sent.
- `tags`: optional. Few or none.

## Choosing numbers and parts

Costs and minimums are guesses for the owner to correct; say so. A race's attributes start at 10 and stop at 18 in creation, so a minimum of 10 or less excludes almost nobody. Check each stored race's `max` too, and say when a minimum shuts a race out.

Give a class its own parts only. Don't repeat the skills of a class it is connected to without saying so: whether they carry over is not decided.

Two classes earn their places by differing in their parts, not only in name. The owner's reference list of names is the Trello card [Classes 2]; a name on it is not a request.

## Never put these in the data

The model doesn't hold trainers, what levels give beyond hit points, spells, equipment, starting gold, allowed races, or which classes can't be combined. Skills are for weapons only so far, so a thief's stealth and lock picking can't be made yet. Create the plain class and **say what you left out**; don't hide a rule in the description.

## Match what exists

Before proposing, list `classes`, `skills`, `traits` and `ethos` on **both** servers, and check that a new `id` is free on both.

## Fixing one

As in RULES: read the whole document, change what is wrong, `replace_doc` with the whole thing, every list included.
