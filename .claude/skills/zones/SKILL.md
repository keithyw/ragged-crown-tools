---
name: zones
description: Build a Ragged Crown zone in the sandbox from a pending zone spec (zone_specs), creating any missing terrain, objects, items and sprites first, so the owner can review it. Use when asked to process, build or redo a zone or zone spec.
---

# Zones

**Read `.claude/skills/shared/RULES.md` first** (hierarchy and reuse, sandbox-only writes, ids, sprites, batches, what not to do), then `.claude/skills/zones/LESSONS.md` (what earlier runs taught). This file is only what is particular to zones. Shape: DATA-MODEL.md sections 2, 2.3 and 3.

This skill is deliberately loose. The owner doesn't yet know what can be generated well, so the composition is left to you. Rules get added here when a result looks wrong, not before. Don't invent layout rules the owner hasn't given; do record what you did and what went wrong (below).

## Input

A document in `zone_specs` (`list_collection`, `filters: { status: "pending" }`, or by `id`): `id`, `name`, `width`, `height`, `difficultyId`, `randomEncounters`, `canRest`, `isDark`, `themeId` (optional), `description` (free text: the idea of the zone), `status`. The zone takes the **spec's `id`, name and `difficultyId`** (a difficulty configuration's `_id`; it holds the level and the material tables, [Tools 25], [Tools 26]), and the size is the size of `terrain`. Copy `difficultyId` as it is. Don't create a configuration: if the spec's is missing, say so and stop (the MCP refuses a `difficultyId` that doesn't exist). Read configurations with `list_collection` on `difficulty_configs`. **Copy `randomEncounters` too** (`none`, `terrain` or `config`; absent reads as `none`, [Tools 29]): it says where the zone's random encounters come from, and the owner sets it when asking (a town is `none`). Never choose one yourself, and say in the report what the spec asked for. **And copy `canRest`** (DATA-MODEL.md 11.1, [Time 6]): absent means the party may rest there; a town disallows it, which the spec says with `canRest: false`. Write it only when the spec has `false`, never `true`. If the spec reads as a town and doesn't disallow resting, don't change it: say so in the report. **Copy `isDark` too** (DATA-MODEL.md 13, [Tools 33]): a dark zone is underground, or indoors with no lights. Write it only when the spec has `true`, never `false`. If the spec reads as underground and isn't dark, say so in the report. Work on one spec at a time.

## Theme

A spec may name one theme (`themeId`, DATA-MODEL.md 2.6). **A spec with no `themeId` builds as the rest of this file says; skip this section.**

Read the theme (`curl -s localhost:8081/collection/themes/<themeId>`); its lists hold `_id`s, so resolve them with the listing command in `.claude/skills/themes/SKILL.md`. **The theme is the base and the spec adds the specifics** (quest givers, set encounters, story elements).

- **Build from the theme's defs.** You don't have to use them all.
- **Add only what the spec asks for**, or plainly needs to deliver what it asks (walls for a walled yard). Take it from the theme first, then an existing def outside the theme, then a new one. No extra dressing from outside the theme.
- **Settings come from the spec only** (`isDark`, `randomEncounters`, `canRest`, the difficulty). A theme's monster list doesn't mean "place monsters": place them only as the spec asks.
- **A generic def you create goes back into the theme**: something any zone with this theme could use. A story-specific one (a named character, a quest item, this zone's own encounter object or chest) doesn't. An existing def from outside the theme isn't added either.
- To add them, `get_doc` the theme just before writing, append each new `_id` to the matching list (`terrainIds`, `objectIds`, `portalIds`, `itemIds`, `monsterIds`) and `replace_doc` the **whole** theme. **Keep its `status` and `reviewNote` exactly as they were** (you are adding to it, not reviewing it), and check the reply.
- If the theme isn't `approved`, build from it as it stands and say so in the report. If it lists nothing at all, stop and say so (the themes skill fills it).

## Process

1. **Read the spec, its theme if it has one (above), and what exists**: terrain (`tile_defs`), objects, portals and items (names only, see the object skill's command), and sprites. Reuse before creating (`RULES.md`).
2. **Decide the plan, and don't stop for approval** (owner, 2026-11-07). A long run that waits on the owner needs them watching, so, as with sprites, build first and review afterwards. Write the plan (defs to reuse, new ones and why, a layout grid) at the top of your report instead of asking. This overrides the "propose, then wait" steps in `RULES.md` Batches for zones. The 10-def cap still applies: over it, build the most useful ones and say what you left for a second round.
3. **Create the missing parts bottom-up**, following the matching skill for each kind (terrain, objects, items, portals): sprites first via the `sprite-artist` subagent, then the defs. Nothing is held up for review. With a theme, add the generic new defs to it as soon as they exist (Theme, above).
4. **Compose the zone** and write it with `create_doc` on `zones`, with `"status": "review"` so it lands in the owner's review queue.
5. **Repoint other zones' doors, only if the spec asks** (STARTING_TOWN, 2026-11-10). A spec may say that an existing zone's portal should lead to the new zone (the way back out of an interior). Do it with `replace_doc` and `changes` on that zone: `remove` the portal placement (`from`, `def`), then `add` it again at the same cell with a `destination` (`zoneId` is the new zone's `_id`; `pos` is the walkable cell in front of the matching building, or leave it out for the new zone's `startingPosition`). The re-added placement gets a new `uid`. Leave that zone's `status` alone, and touch no other door in it. Read it first with `get_doc` and say in the report which doors you changed. If several placements lead in but the interior has one exit (three huts, one SMALL_HUT), the exit can lead back to only one: point it at the first and report the rest as what the model can't hold ([Tools: Portals 8]).
6. **Report**: the plan as built, the zone `id`, a character grid, every def and sprite created (the owner reviews the new defs and sprites afterwards, so list them by `id`), what the spec asked for that the model can't hold, and doubts. With a theme, also say which defs came from outside it and why, and which new defs you added to it and which you held back as story-specific. Then mark the spec `processed` (`get_doc`, then `replace_doc` with the whole spec and `status: "processed"`; keep every other field): it only means a zone now exists for it. **Review is on the zone, not the spec.** The owner approves the zone or sends it back with a note, see Redo round.
7. **Append an entry to `LESSONS.md`** (see its header). Do this every run, success or not.

## Document

```json
{
  "id": "SMALL_HUT", "name": "small hut", "difficultyId": "<the spec's difficultyId>", "randomEncounters": "<the spec's value>",
  "startingPosition": { "x": 3, "y": 6 },
  "status": "review",
  "terrainRows": ["wf wf wf", "wf wf wf"],
  "placements": {
    "3,7": [{ "uid": "<uuid>", "defKind": "portal", "defId": "<portal _id>" }],
    "1,4": [{ "uid": "<uuid>", "defKind": "object", "defId": "<object _id>",
              "contents": [{ "uid": "<uuid>", "defKind": "item", "defId": "<item _id>" }] }]
  }
}
```

- **Write terrain as `terrainRows`, not `terrain`** (Trello [Infra 23]): one string per row, each cell the terrain def's two-letter `code` (`gr`, `sw`, `wf`, ...), spaces between cells optional. `"terrainRows": ["gr gr sw", "gr sw sw"]`. The MCP turns the codes into `_id`s on the server you write to, refuses an unknown code with its row and `x`, and shows `terrainRows` back in its reply. Send `terrainRows` or `terrain`, never both. Read the codes from the terrain defs (`list_collection` on `tile_defs`, the `code` field), and don't make one up: a terrain with no `code` has to be created or given one first. A stored zone still holds `_id`s, and `get_doc` on a zone still returns `terrain` as `_id`s (a redo may send that back as `terrain` unchanged, or write `terrainRows` for the rows it changes).
- **Write runs of the same def as `fills`**, not one placement each: `"fills": [{ "def": "WOODEN_WALL", "from": "0,0", "to": "15,0" }]`. `def` is the def's `id`; `from` and `to` are `"x,y"` corners of a rectangle (inclusive), so a row, a column or a block all work. Each cell gets a new placement on top, after any `placements` you wrote, in the order the fills are listed (a rug fill before the table fill puts the table on the rug). Fills only make new placements: use `placements` for anything with `contents`, `destination` or `customValues`, and on a redo send the existing placements unchanged and use fills only for what you add, so their `uid`s stay.
- `terrain` is `[y][x]`, every row the same width, a terrain def `_id` in every cell. `width` and `height` come from the spec; `dimensions` isn't stored.
- `placements` is keyed `"x,y"` (x first), only for cells with something, each stack ordered bottom to top. `defId` is the def's `_id`; `defKind` is `object`, `item`, `portal` or `merchant`. `uid` is a fresh UUID per placement.
- `startingPosition` must be inside the map. Put it on a walkable cell.
- The same def can't sit directly on top of itself in one stack (DATA-MODEL 3).
- **A merchant** (`defKind: "merchant"`) is placed like any def, and its stock goes on the placement ([Merchants 5], DATA-MODEL 24.1): `stock` (an item pool's `_id`), optional `isFixedStock: true`, `priceAdjustment` (one whole percent, left out for 0) and `maxCurrency` (whole gold). The pool must exist and suit the merchant's type (a blacksmith melee weapons, a bowyer missile weapons, an armorer armor, a trader anything); the MCP refuses it otherwise. Don't invent a pool: use one the spec names, or leave `stock` out and say so. An **innkeeper** has no stock: its placement lists the `rooms` it offers (`barn`, `standard`, `suite`), plus `priceAdjustment` and `maxCurrency` the same way (DATA-MODEL 24.3). Its `canCreateCharacters: true` offers Create Character there; leave it out unless the spec asks for it. `noDismiss: true` stops anyone being dropped from the party there; only when the spec asks. Its `recruits` (`{ npcId, flag }`: an NPC's `_id` and the global flag that makes them available) go there too, only when the spec names them ([NPCs 4]). A **barkeep** has no stock either: its placement lists the `drinks` it serves (`beer`, `ale`, `mead`, `wine`, `spirits`), its `meals` (`peasant`, `plain`, `hearty`, `fine`) and its `rumors` (`{ title, text, price? }`, no `price` = free; a `uid` is made if missing), plus `priceAdjustment` (drinks and meals only) and `maxCurrency` (DATA-MODEL 24.4). Write rumors only when the spec names them; never invent lore. A placement with these can't be a `fill`. A **trainer** has no stock: its placement takes an optional `name`, `greeting`, `classIds` (classes' `_id`s), `skillIds` (skills' `_id`s, each belonging to one of those classes) and `maxLevel` (DATA-MODEL 24.5). Use the classes the spec names; don't invent a name, greeting or max level it doesn't ask for, and say what you left out.
- A portal gets **no `destination`** unless the request names one. No destination named means the zone isn't meant to connect: don't ask, and don't list it as a doubt.
- **An interior that several buildings share** (or any interior entered from more than one place): its exit door gets `"destination": { "back": true }`, which returns the player to whichever door they came in by. Use it only when the request says the exit goes back to where the player came from.
- **Gear can carry `qualifiers`** (`{ quality?, material? }`) on a placement, only for a weapon or armor def: `quality` is `shoddy`, `poor`, `normal`, `good` or `superior`; `material` must be one the def's `type` allows (the MCP refuses the rest and says what is allowed). **Leave both out unless the spec asks for specific gear**: unset means the game rolls it when the item is picked up, and `normal` means plain Normal, not "unspecified". A placement with `qualifiers` can't be a `fill`.
- Container contents go in the placement's `contents`, and only for a def with a `container`. A custom-value slot (a sign's text, a chest's reward) is filled in `customValues` keyed by the def's slot id; leave it empty if the spec gives no value. Leave a placement's `flagName` out unless the spec names one: it keys the object's flags in this zone, and the MCP refuses a name used twice in the zone (DATA-MODEL.md 4.9). An item reward is a list, even of one: `{ "type": "GIVE_ITEM", "items": [{ "itemId": "<_id>" }] }`.
- Don't use `edgeExits`: the builder doesn't have them yet.

## Writing the document

The terrain is short now (`terrainRows`), but explicit placements (a `uid` and two `_id`s each) are still long, so use `fills` for runs, and for a zone with many one-off placements build the document with a throwaway script instead of by hand: put it in `frontend/.sandbox/` (say that you added it), have it print the JSON, and send that. The MCP validates it with the frontend's zone schema and says what is wrong.

## Redo round

Started by a prompt like "work through the zone redo queue". The owner sends a zone back with a note, from the zone review page (Zones, Review Generated Zones) or the zone's inspector in the zone builder. That sets the **zone's** `status` to `redo` and stores its `reviewNote` (the same fields and idea as a sprite). The zone's spec is not touched: it stays as the base prompt. For each zone with `status: "redo"` (`list_collection` on `zones`, `filters: { status: "redo" }`):

1. **Read the zone's `reviewNote`, and its spec** (`list_collection` on `zone_specs` with `filters: { id }`, the zone's `id`) as the original request. The note says what to change; the spec says what the zone was meant to be. If there is no spec (a hand-built zone), the note and the zone are all there is.
2. **Do what the note asks.** A redo is about **contents and placement**: objects the owner expected and didn't get, a room that feels thin, things badly placed. Create missing defs and sprites through the matching skills, as in a first run. A def the owner thinks is wrong is theirs to fix, and sprites have their own queue: don't redraw or edit existing defs here unless the note asks for it by name. If the spec has a theme, the Theme rules apply here too, and what the note asks for counts as asked.
3. **Change the zone with `replace_doc` and `changes`**, not a whole document: `replace_doc` with the zone's `_id` and `"changes": { "remove": [{ "from": "3,4", "def": "CHAIR" }], "add": { "5,2": [{ "defKind": "object", "defId": "<_id>" }] }, "fills": [...], "status": "review", "reviewNote": null }`. `remove` takes a rectangle (`from`, optional `to`) and an optional def `id` (no `def` clears the cells); `add` is for one-offs with `contents`, `destination` or `customValues` (a `uid` is made if you leave it out); `fills` as above. Order is remove, add, fills, and every placement you don't name keeps its `uid` untouched. You still `get_doc` first to see the layout, but never resend it. Set `status: "review"` and `reviewNote: null` in the changes. (The MCP refuses `redo` with no note, so a zone in the queue always has one.) **Check the reply after the write:** the stored copy must show `"status": "review"` and no `reviewNote`, and there must be no `Warnings:` block naming `status` or `reviewNote` as dropped (a stale MCP that predates the review fields does this, and the zone then falls out of both queues). If either is wrong, fix it before reporting: don't report the redo as done with the zone not in `review`. Never end a redo, or a first build, with a zone that has no status.
4. **Update `LESSONS.md`**: add what was corrected to the zone's entry, and what it suggests.
5. **Report** per zone: the note, what you changed, any new defs and sprites (the sprites are now waiting for review), and doubts. The owner approves from the review page, or sends it back again.

A zone that needs scrapping isn't redone: the owner deletes it and rewrites the spec.

## Fixing one outside the queue

If the owner asks for a change in conversation instead of a note, do steps 2 to 4 above and leave the zone's `status` alone (unless it is `redo`, then step 3 applies as written).
