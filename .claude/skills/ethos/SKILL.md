---
name: ethos
description: Make, redo or adjust a Ragged Crown ethos (a character's belief system, such as a cleric's or a paladin's, and what it forbids) in the sandbox so the owner can review it. Use when asked to create or tweak an ethos, including several at once. Not for deities, classes or traits.
---

# Ethos

**Read `.claude/skills/shared/RULES.md` first** for where you may write, ids, tags, batches and fixing. Its glyph, sprite and `kind` rules don't apply here: an ethos has none of the three. This file is only what is particular to an ethos. The model is DATA-MODEL.md 19.

An ethos is a character's belief system: what it stands for, and what it forbids. An inherent quality (infravision) is a trait; a god is a deity, which will point at an ethos.

- Collection: `ethos`.
- Batch cap: the default, 10.
- Proposal columns: `id`, name, description, what it stands for (`tags`), what it prohibits (`prohibitedTags`) **and what that catches today**, and the reason it earns its place. Mark new tags in both lists.
- Sandbox UI page: Ethos.

## Document

```json
{
  "id": "CLERIC", "name": "cleric",
  "description": "Serves the faithful and sheds no blood, so edged weapons are forbidden.",
  "prohibitedTags": ["edged"]
}
```

- `id`, `name`, `description`: **required**. Here the description may say what is forbidden, because that is what an ethos is.
- `tags`: optional. Unlike on other documents, it means **what the ethos stands for**, not a group to filter by.
- `prohibitedTags`: optional. Anything carrying one of these tags is off limits: weapons, skills, abilities.

The same tag never goes in both lists.

## Choosing what to prohibit

A prohibition only works through tags that are **on things**. For each one, list what carries the tag now (`items`, `skills`, `traits`, `spell_effects`) and show it in the proposal, so the owner sees side effects: `edged` also catches the hoe. If nothing carries a tag yet (`thieving`), the ethos can still name it; say that it has no effect yet. Don't tag other documents to make it work.

Every tag in both lists must be in the `tags` collection, or the MCP refuses the write. A new one needs the owner's approval, as in RULES.

## Never put these in the data

The model doesn't hold alignment pairs (Lawful Good), penalties for breaking it, required actions, exceptions ("except daggers"), or which deity, class or race has it. A skill granted by a race beats a prohibition, but that is the game's rule, not data. Create the plain ethos and **say what you left out**.

## Match what exists

Before proposing, list `ethos` on **both** servers, and check that a new `id` is free on both. Two earn their places by standing for or forbidding different things.

## Fixing one

As in RULES: read the whole document, change what is wrong, `replace_doc` with the whole thing, both lists included.
