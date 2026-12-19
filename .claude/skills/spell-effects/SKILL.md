---
name: spell-effects
description: Make, redo or adjust Ragged Crown spell effects and spell effect types (fire, healing, teleport, a fireball, a frostfire bolt) in the sandbox so the owner can review them. Use when asked to create or tweak spell effects or their types, including a whole group at once ("the elemental damage types"). Does not make spells.
---

# Spell effects

**Read `.claude/skills/shared/RULES.md` first** for where you may write, ids, tags, batches and fixing. Its glyph, sprite and `kind` rules don't apply here: these documents have none of the three. This file is only what is particular to spell effects. The model is DATA-MODEL.md 16.

An effect says what something does. It is **not a spell**: traits, skills and items are meant to use effects too.

| | Type | Effect |
| --- | --- | --- |
| Collection | `spell_effect_types` | `spell_effects` |
| Says | one kind of thing that can happen (fire, healing, teleport) | which types happen together, and to whom (a fireball) |
| Sandbox UI page | Spell Effects, Effect Types | Spell Effects |

- Batch cap: the default, 10, types and effects together.
- Proposal columns: `id`, name, type or effect, description, the types it uses, `target`, `tags`, and the reason it earns its place.

## Documents

```json
{
  "id": "ICE", "name": "ice",
  "description": "deals cold damage",
  "tags": ["elemental"]
}
```

```json
{
  "id": "FROSTFIRE_BOLT", "name": "frostfire bolt",
  "description": "a bolt of freezing flame that burns and chills what it hits",
  "typeIds": ["<the _id of FIRE>", "<the _id of ICE>"],
  "target": "monster"
}
```

- `id`, `name`, `description`: **required** on both.
- `typeIds`: **required** on an effect, one or more `_id`s from the sandbox's `spell_effect_types`, never the `id`. The MCP refuses one that doesn't exist, so **create a missing type first**, with its own row in the proposal.
- `target`: optional, on an effect only. One of `character` (one character), `party`, `monster` (one monster), `monsterGroup`, `allMonsters` (the list is in `frontend/src/lib/constants/spellEffect.ts`, which wins). Leave it out when the effect has no target (conjuring an item).
- `tags`: optional. **Put them on the type.** Give an effect its own only for something its types don't say; the owner is still deciding whether effects need tags at all.

## Type or effect?

A type is the plain thing, with no who and no flavour: fire, ice, healing, removing a debuff, summoning a creature, teleporting. An effect is one use of it. Fire damage to one monster and to a group is **one type, two effects**. Two types earn their places only by doing something different, never by strength ("greater fire").

## Never put these in the data

The model has no numbers yet: no damage, dice, duration, radius, cost, level or chance. Nor who may use it, or the spell around it. **Say what you left out**, and don't hide it in the description ("3d6 fire damage for 5 rounds"). The owner is collecting examples of missing fields, so name any that a request clearly needed.

## Match what exists

Before proposing, list both collections on **both** servers, and check a new `id` in its own collection on both.

## Fixing one

As in RULES: read the whole document, change what is wrong, `replace_doc` with the whole thing. A change to a type reaches every effect that uses it, so name those effects first (list `spell_effects` and look for its `_id`).
