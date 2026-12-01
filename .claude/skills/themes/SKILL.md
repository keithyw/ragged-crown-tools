---
name: themes
description: Flesh out a Ragged Crown theme (the set of terrain, objects, portals, items and monsters that suit a kind of zone, such as a crypt or a farm) in the sandbox so the owner can review it, creating any missing definitions. Use when asked to flesh out, fill, expand, process or redo a theme.
---

# Themes

**Read `.claude/skills/shared/RULES.md` first** (hierarchy and reuse, sandbox-only writes, ids, tags, sprites, batches, what not to do). This file is only what is particular to themes. Shape and decisions: DATA-MODEL.md section 2.6.

A theme is the feeling of a zone and the set of things that belong in it. A crypt has graves, burial chambers, dirt, cobwebs, bats and undead, and no prancing unicorn. The designer writes the `id`, `name` and `description` and may pick a few things it must have; you fill in the rest. A theme holds **content, never settings**: `isDark`, `randomEncounters` and the difficulty belong to a zone spec.

- Collection: `themes`, sandbox. You never create a theme: it is the designer's. If the one named exists only on the real server, or not at all, say so and stop.
- One theme per run.
- Sandbox UI page: Zone, then Themes, then the theme's edit page.

## Document

| Field | Holds |
| --- | --- |
| `id`, `name`, `description` | The designer's. The description is your brief. Send them back unchanged. |
| `terrainIds` | terrain defs (`tile_defs`) |
| `objectIds` | object defs (`entities`, `kind: object`) |
| `portalIds` | portal defs (`entities`, `kind: portal`) |
| `itemIds` | item, weapon and armor defs (`items`) |
| `monsterIds` | monster defs (`monsters`) |
| `status`, `reviewNote` | The review state (below). |

Lists hold **sandbox `_id`s**, never the user-facing `id` or a real-server `_id`. The MCP refuses one that doesn't exist or is in the wrong list, with its path (`objectIds.2`).

## What is already there

Read the theme (`list_collection` on `themes`, `filters: { id }`, or by `status`), then every def, one line each:

```bash
for c in tile_defs entities items monsters; do echo "== $c"; curl -s "localhost:8081/collection/$c?sort=name" | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{for(const d of JSON.parse(s))console.log([d._id,d.id,d.kind,d.name,(d.tags||[]).join(",")].join(" | "))})'; done
```

Tags help narrow the list, but many defs have none, so read the names too. If a def's name leaves it unclear whether it fits, read its description.

## What belongs

- **Every entry has to fit the description.** A smaller list that all fits beats a long one. If you would have to argue for it, leave it out.
- **Reuse first.** A def can be in any number of themes (a sword suits a castle and a pirate ship), so being in another theme is no reason to make a copy.
- **Create what is missing** and would be seen or used in such a zone. Look at all five lists; leave one empty only when nothing suits it, and say why.
- **Generic things only.** A named person, a quest item or a story's own chest belongs to a zone's story, not to a theme.
- Leave out test documents (`ZZ_`), joke or placeholder defs, and the designer's logic spots (`trigger`: message and encounter spaces) unless the description asks for one.
- **Never remove an entry that is already listed** unless the review note asks. The designer may have picked it on purpose; if one looks wrong, say so.
- Don't change an existing def to make it fit.

## Process

1. **Read** the theme, every def (above), and the sandbox `tags`.
2. **Propose, and wait** (RULES, Batches). One message:
   - **To reuse:** for each of the five lists, the existing defs you would add, by `id`, with a reason where it isn't obvious. Say what is already listed.
   - **To create:** one table per kind, with the columns that kind's skill lists, `tags` and the sprite plan. The caps are per kind, as in RULES; over a cap, propose the most useful and name the rest for a second round.
   - **Left out:** what the description asks for that the model can't hold.
3. **Create the approved defs, bottom up**, each through its own skill (terrain, objects, portals, items, weapons, armor, monsters): new tags first, then sprites (all of them in one `sprite-artist` run, however many the approved defs need), then items, so an object that gives one can name it, then the rest.
4. **Write the theme.** `get_doc` it again just before writing (the designer may have edited it meanwhile), add the approved and new `_id`s to what is there, and `replace_doc` the **whole** document with `status: "review"` and no `reviewNote`. Check the reply: all five lists as intended, `"status": "review"`, and no `Warnings:` block.
5. **Report:** each list by `id` with the new ones marked, the sprites now waiting for review, what was left out, and doubts.

Add a def to the theme only once it exists. If a run stops part-way, still add what was created, and say what is missing.

## Review and redo

| Status | Meaning | Who sets it |
| --- | --- | --- |
| none | The designer's, not fleshed out yet | |
| `review` | Waiting for the owner | You, after a run |
| `redo` | The owner left a note; queued for you | The owner |
| `approved` | Done | The owner |

The owner reviews on the theme's edit page: removes entries, adds some, then **Save and approve** or **Send for redo**.

For a redo (`list_collection` on `themes`, `filters: { status: "redo" }`):

1. The `reviewNote` is the brief. Change **what it asks and no more**; entries it doesn't mention stay, including any the owner added or removed by hand (don't put a removed one back).
2. Removing entries and adding existing defs needs no approval: do it. **New defs are still proposed first** (step 2 above).
3. Taking a def out of a theme doesn't delete the def. Say so if you created it in an earlier run.
4. Write the same theme (same `_id`) with `status: "review"` and no `reviewNote`, and check the reply. If the note is unclear or asks for something the model can't hold, leave the theme in `redo` and say why.
