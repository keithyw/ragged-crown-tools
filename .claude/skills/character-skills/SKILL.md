---
name: character-skills
description: Make, redo or adjust Ragged Crown character skills (what a character learns, such as fighting with swords, daggers or bows, or picking locks) in the sandbox so the owner can review them. Weapon and non-weapon skills. Use when asked to create or tweak a character, weapon or non-weapon skill, including a set at once ("the fighter's weapon skills"). Not for Claude Code skills, and not for the weapons themselves.
---

# Character skills

**Read `.claude/skills/shared/RULES.md` first** for where you may write, ids, tags, batches and fixing. Its glyph, sprite and `kind` rules don't apply here: a skill has none of the three. This file is only what is particular to character skills. The model is DATA-MODEL.md 17.

A skill is something a character learns. A **weapon** skill (category `weapons`) covers one or more weapon types. A **non-weapon** skill (lock picking, finding traps) covers none and is resolved by a check (DATA-MODEL.md 17.1).

- Collection: `skills`.
- Batch cap: the default, 10.
- Proposal columns: `id`, name, description, `category`, `weaponTypes`, the existing weapons that covers, base price, `tags`, and the reason it earns its place.
- Sandbox UI page: Skills.

## Document

```json
{
  "id": "AXES", "name": "axes",
  "description": "covers hand axes, battle axes and great axes",
  "tags": ["edged", "weapon"],
  "category": "weapons",
  "weaponTypes": ["axe"],
  "value": { "amount": 12, "currency": "gold" }
}
```

- `id`, `name`, `description`: **required**. A weapon skill's `id` is plural, like the existing `SWORDS`, `DAGGERS` and `BOWS`; another skill is named for what it does (`LOCK_PICKING`).
- `category`: **required**: `weapons`, `academic`, `spiritual` or `sleightOfHand`, the skill points that raise it (DATA-MODEL.md 21.3). A weapon skill, missile weapons included, is `weapons`.
- `weaponTypes`: **required for `weapons`, left out for every other category** (they are dropped if sent). One or more values from `WEAPON_TYPES` in `frontend/src/lib/constants/gear.ts` (read the file; it wins). Don't invent one: if a request needs a type the list lacks, say so.
- `value`: optional, the base price a trainer charges before its own `priceAdjustment` (DATA-MODEL.md 24.5): `{ amount, currency }`, a whole number from 1. First weapon skills are about 10-15 gold.
- `tags`: optional. For a weapon skill, follow the existing ones: the attack type (`edged`, `piercing`, `blunt`) and `weapon`. The last is an exception to RULES, because a skill has no `kind` that says it.

## What a weapon skill covers

A skill covers weapon **types**, never single weapons: `sword` takes in every weapon of that type. So the description must only name weapons whose `type` the skill covers. Check the real ones (`items`, `filters: { kind: "weapon" }`): a rapier is a `sword`, not a `dagger`.

Two skills earn their places by covering different types. Prefer one type per skill; combine only when the owner asks (bows and crossbows). Say so if a type would end up in two skills, or if no weapon of a type exists yet (the skill can still be made).

## Never put these in the data

The model doesn't hold what a skill does in combat, levels, mastery, upgrades, improving with use, trainers or which class may learn it. Create the plain skill and **say what you left out**; don't hide it in the description. A skill's difficulty and bonuses aren't on the skill either, and which skills a thief has isn't decided.

## Match what exists

Before proposing, list `skills` on **both** servers, and check that a new `id` is free on both.

## Fixing one

As in RULES: read the whole document, change what is wrong, `replace_doc` with the whole thing.
