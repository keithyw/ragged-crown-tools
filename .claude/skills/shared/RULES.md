# Creation rules

Every creation skill (sprites, terrain, items, objects, portals, weapons, armor, monsters, and whatever comes next) follows these. A skill holds only what is particular to its kind: its collection, fields and values. If a skill and this file disagree, tell the owner; don't guess. The owner judges the result; you create, they review.

## The hierarchy

Things are built from other things: a def needs a sprite, a zone needs defs and sprites. **Whatever a thing needs that doesn't exist yet is created first, from the bottom up, before anything that depends on it.** Sprites are the exception to "approved at each level" (owner, 2026-11-06): the owner reviews them afterwards, in a queue, and a rejected one is redrawn under the same `id`, so a def or zone already pointing at it shows the new art. Zones are still reviewed on their own.

**Reuse before creating.** A new thing has to differ in what it does or in how it reads at tile size. A blue flower when a flower already exists is not a new thing. For each thing needed, the choice is: reuse this one, or create a new one and say why. The owner decides.

## Where you may write

Sandbox only: `mcp__ragged-crown-sandbox__create_doc` and `replace_doc`. The real server (`mcp__ragged-crown__*`) is read-only. Only sprites can be promoted so far (the sprites skill); an approved def is re-created by the owner in the real UI until def promotion exists (Skills 11).

If the sandbox looks stale next to the real database (real documents missing), say so before a big batch: `make sandbox-refresh` rebuilds it. Run it as a dry run only; `APPLY=1` deletes the sandbox volume and needs the owner's go-ahead.

## Ids

Required: the MCP refuses a def without one, and review and promotion depend on it.

- Written like a constant in code: uppercase full words joined by underscores (`DIRT_ROAD`, `BAR_COUNTER`), never hyphens. No abbreviations, no padding. It is not copied from the `name`; it only has to be semi-readable and short.
- Test documents start with `ZZ_`.
- Check it is free on **both** servers (`list_collection`, `filters: { id }`, `limit: 1`), because promotion matches on `id` and the sandbox can be behind the real database. `id` is unique per collection, so in a collection holding several kinds (`entities`) don't filter by `kind`. If it is taken, say so and pick another.

## Fields

- `name`: a short human label. `description`: one plain sentence of flavour, not a place for stats or rules.
- Only send the fields the kind's skill lists. Don't invent fields (category, room type, stats), and don't hide them in the text. When a request asks for something the model doesn't have, create what it can hold and **say what you left out**.
- A misspelt or unknown top-level field is dropped, and the MCP names it in a `Warnings:` block after the stored copy: read it, and fix the spelling.

## Tags

A tag groups defs and sprites so a long list can be narrowed down, and a game rule may check one later (DATA-MODEL.md 1.7, Trello [Skills 22]). Every def and sprite may carry `tags`, a list of values. None is fine.

- **Meaningful and few.** Only a group the designer would filter for, never a look or a detail ("green" on a goblin). When unsure, leave it out.
- **Never restate a field.** No tag for what the `kind` or a flag already says: no `weapon`, `armor`, `currency`, `container`, `light` or `food`.
- **Reuse before creating.** Read the list first: `list_collection` on the sandbox `tags`. A new tag is lowercase and singular.
- **The owner approves them.** The proposal table shows each entry's tags and marks one that doesn't exist yet `(new)`. Write only the approved ones. Create each approved new tag before anything that names it (`create_doc` into `tags`, `{ "tag": "insect" }`), because the MCP refuses a def or sprite with a tag that isn't there. A 409 means it already exists: use it.
- **With no table** (a single thing asked for by name), use the existing tags that clearly fit and name them in the report; ask before creating one. **A zone run** doesn't stop for approval, so it uses existing tags only and lists in its report any new one it wanted.
- **A sprite gets the same tags as the thing it depicts.** A reused sprite is left as it is.
- Test documents (`ZZ_`) get none.

What the tags in use mean (owner, 2026-11-30):

| Tag | Goes on |
| --- | --- |
| `humanoid` | Humanoid monsters (goblins, bandits). A classification a rule may check, such as a bonus against humanoids. |
| `giant` | Giants (a hill giant), alongside `humanoid`. |
| `undead` | Undead monsters. |
| `animal` | Animals, monster or object: a rat, a chicken, a horse. |
| `insect` | Insects, and spiders. |
| `npc` | People who are objects (a farmer, a quest giver). Monsters use `humanoid`. |
| `edged`, `piercing`, `blunt` | The attack type: every weapon, and a plain item used as one (a spear) or fired (arrows). Several if they fit (a spear is `edged` and `piercing`). A rule may check these, such as priests barred from edged weapons. |
| `tool` | Typical tools: a hoe, a rake, a shovel, a hammer. |
| `farm` | The mood of a farm, alongside `tool` where both fit. |
| `clothing` | Everyday wear: hats, tunics, pants, belts, sandals, cloaks. Not leather or metal armor. |
| `jewelry` | Necklaces, rings, medallions. |
| `alcohol` | A drink that intoxicates (ale, wine). Not water or juice, and not the cask or rack that holds it. |
| `furniture` | Tables, chairs, beds, rugs, cabinets. |
| `dining` | Cups, mugs, plates. A dining table is `furniture` and `dining`. |
| `trigger` | The designer's logic spots: a message space, a random encounter space. |
| `thieving` | A thief's skills, abilities and class. The paladin's ethos prohibits it. |

Other food and drink tags are undecided: don't add one without asking. Terrain and portals have none so far. When the owner approves a tag that needs explaining, add its row here.

## Glyph

Required on every def: shown when there is no sprite, and the backfill if the sprite goes missing.

- `symbol`: 1 or 2 characters, counted as characters and not bytes, so an emoji is one and up to two pass.
- `color` and `bg` must come from the palette, because anything else isn't in the safelist and renders uncoloured (in the game for certain). The MCP refuses other classes, so check against this list before writing:
  - `color`: `text-white`, `text-black`, or `text-<hue>-<300|400|500|600>` with an optional `/70`.
  - `bg`: `bg-black`, `bg-white`, or `bg-<hue>-<700|800|900|950>` with an optional `/30` or `/60`.
  - hues: zinc, red, orange, amber, yellow, lime, green, emerald, teal, cyan, sky, blue, violet, purple, pink, rose, stone.
  - If `frontend/src/lib/types/colorPalette.ts` ever differs, the file wins.

## Sprites

Every new def gets a sprite (owner, 2026-11-04). The MCP checks the sprite exists and is in the def's category, and refuses the def otherwise. For each def:

1. **Look for a suitable existing sprite** first, on both servers (names only; the full documents are long). Replace `<category>` with the skill's sprite category:
   ```bash
   for p in 8080 8081; do curl -s "localhost:$p/collection/sprites?category=<category>" | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>console.log(JSON.parse(s).map(d=>d.id+" ("+d.name+")").join(", ")))'; done
   ```
   Suitable means it really is that thing, not merely close (a rake is not a spear). Reusing one is fine, for example one sprite for two defs; say which and why. Use that sprite's `_id` from the server you are writing to (the sandbox).
2. **Otherwise have a new one drawn by the `sprite-artist` subagent** (Agent tool, `subagent_type: "sprite-artist"`), not in the main session, so the drawing and renders stay out of its context (Trello [Skills 15]). Hand it every new sprite in the batch at once, after the owner approves the proposal: for each, the `id`, `name`, category, `tags` and what it should show. Use the `_id`s from its report. It writes them with `status: "review"`. Only when the owner asks for a sprite to be drawn in the main session, use the sprites skill directly.
3. **Don't stop for sprite approval.** Create the def with `spriteId` straight away, pointing at the new sprite while it is in review. The owner approves or sends it back on the review page afterwards. Redraws happen in a redo round (the sprites skill), from the owner's notes, not in the middle of a run.

If the owner says a def needs no sprite, leave `spriteId` out.

## Batches

| Kind | Cap per request |
| --- | --- |
| Sprites, items, objects, and any new kind unless its skill says otherwise | 10 |
| Terrain, portals | none, but the same steps apply |
| Zones | one at a time, always reviewed on their own |
| Themes | one at a time; the defs a theme run creates follow their own kind's cap |

Over the cap, say so and propose the most useful ones up to the cap, or split it into rounds, each reviewed before the next.

1. Read what exists, then **propose first**: a table with `id`, name, the columns the skill lists, `tags` (new ones marked, see Tags), the sprite (reuse an existing one, new, or none), and a one-line reason it earns its place. Merge entries that differ only by name. Every entry needs a reason the player would see it or use it; "fills the list" isn't one.
2. Wait for the owner to approve or trim the table. Create the approved new tags, then follow the Sprites steps: the `sprite-artist` subagent creates the new sprites and checks them as a set. You don't stop for their review.
3. Create exactly the approved list, with the new sprites linked.
4. Report the `id`s in the same order, with what you left out and any doubts, and end with **the sprites now waiting for review** (their `id`s). Review is in the sandbox UI: `pnpm dev:sandbox` in `frontend/`, on :3001: the page the skill names for the defs, and Sprites, "Review Generated Sprites" for the sprites.

A single thing asked for by name needs no table, but it still goes through the Sprites steps.

For object requests, the `object-scout` subagent can do step 1 (read what exists, return the proposal table and sprite briefs) so the listings stay out of the main session (Trello [Skills 15]). It writes nothing; you present its table to the owner.

## Simple interactions

Objects can talk (portals use the same shape, but only the objects skill does this so far). The owner's rule (2026-11-05): **start simple, and widen only after a basic interaction has been generated in bulk (about 5) and the owner has checked them.** So far that means the cases below (widened by the owner on 2026-11-25 for the wine cellar revamp, Trello [Combat 19], before the bulk check: message spaces and objects that give an item):

- **A fixed line of dialog.** One interaction: `{ "id": "<uuid>", "on": "BUMP_INTERACT", "actions": [{ "type": "SHOW_DIALOG", "text": "Howdy!" }] }`.
- **`on`:** `BUMP_INTERACT` for a person or sign the player walks into (the existing `PERSON` and `SIGN` use it). Leave `TALK` to the owner until a talk command exists.
- **`id`:** the editor makes a UUID, so make one the same way: `uuidgen | tr A-Z a-z`. It only has to be unique within the def.
- **The text:** the owner's own words when the request gives them ("only say Howdy!"), verbatim. Otherwise one short line in the character's voice, shown in the proposal for the owner to approve like a name.
- **Different per placement** (a sign that says something else wherever it stands): send `{ "type": "SHOW_DIALOG", "custom": true }` with **no** `text` and **no** `slot` (the schema makes the slot). The owner fills the text in on each placement in the zone builder.
- **A random encounter space** (owner, 2026-11-25, Trello [Combat 12]). An object that is a **space** (`isSolid: false`) and **`isInvisible: true`**, so it looks like the ground, with one interaction: `{ "id": "<uuid>", "on": "WALK", "actions": [{ "type": "RANDOM_ENCOUNTER", "custom": true }] }`, with **no** `slot` (the schema makes it). Nothing else goes in it: the chance and the monster come from the zone's difficulty configuration, and whether the space repeats is set on each placement in the zone builder (it defaults to once). Only make one when the request asks for a random encounter spot.
- **A message space** (owner, 2026-11-25). A **space** (`isSolid: false`) that shows a line of flavor text when the player walks onto it: one interaction `{ "id": "<uuid>", "on": "WALK", "actions": [{ "type": "SHOW_DIALOG", "text": "..." }] }`, or the custom form for a line set per placement, as above. Usually visible (a stain, a crack in the floor); `isInvisible: true` only when the request says the spot shouldn't show. No `limit` unless the request asks for the line to show only once (`"limit": 1`).
- **An object that gives an item when searched** (owner, 2026-11-25; on a search since 2026-11-30, Trello [Interactions 21], DATA-MODEL 4.8): a barrel that pours wine, a rack with a bottle. Never on a bump, which a player makes by accident. A **solid** object with one interaction, `on: SEARCH`, whose actions are an optional `SHOW_DIALOG` line first ("You draw a cup of wine.") and then one `GIVE_ITEM`:
  - **Fixed items:** `{ "type": "GIVE_ITEM", "items": [{ "itemId": "<the item's _id>" }] }`, with **no** `uid` (the schema makes it). Usually one entry; list several only when the request asks for them. An entry takes `"amount": n` only when the item has a `maxQuantity` and more than one is given. Each item must exist first (items skill, the hierarchy in this file); the MCP refuses an `itemId` that doesn't. Leave `qualifiers` out (blank means rolled on pickup); weapons and armor from a barrel are the owner's call.
  - **Items set per placement** (one barrel def that gives ale here and wine there): `{ "type": "GIVE_ITEM", "custom": true }` with **no** `items` or `slot`. The owner fills the list in on each placement.
  - **`limit`:** always propose one, so a barrel isn't an endless supply: the number the request gives, otherwise `1`, shown in the proposal for the owner to approve. It counts per placement at runtime (DATA-MODEL 4.2).
  - **A chance and a give limit** (owner, 2026-11-26, Trello [Interactions 16]; per item since [Interactions 18]; DATA-MODEL 4.4): only when the request asks for one ("5% of the time", "only gives twice"). They go on the item's entry: `"chance": 5` (a whole-number percentage, 0 to 100) and `"giveLimit": 1` (times it may succeed, 1 or more). A failed item is left out and the others are still given; only when every item fails does the player see "Nothing there!", with none of the interaction's actions run and nothing counted toward `limit`, so with a chance use `giveLimit` for "only once", not `limit` alone. On a custom `GIVE_ITEM` the def carries nothing; the placement's value lists the items (`customValues[slot]`: `{ "type": "GIVE_ITEM", "items": [{ "itemId": "...", "chance": 5, "giveLimit": 1 }] }`), which is the zone skill's job. When changing a zone, keep each entry's `uid`. Absent means always gives, unlimited.
  - Don't add `numberOfUses` or `REMOVE_SELF`: the object stays when it is used up.
- **Not yet, even when the request implies it:** `conditions`, `hint`, and any other action (`TAKE_ITEM`, `SPAWN`, `SPAWN_MONSTER`, `REMOVE_OBJECT`, `MODIFY_ATTRIBUTE`, `REMOVE_SELF` and the rest). Create the object with what is allowed and say what you left out. An object that only needs a body gets no interactions.

When the owner widens this, change this section, not the skills that point at it.

## Fixing one

(Sprites in the redo queue have their own procedure: the sprites skill's Redo round.)

`list_collection` with `filters: { id }` to get the document, change what is wrong, and `replace_doc` with the **whole** document (PUT replaces everything). If it has `interactions`, **send them back unchanged**, or the replace deletes them. Keep the same `id`, so the owner is still judging the same thing.

## Don't

- Don't write to the real server, or create anything with no `id`.
- Don't leave test documents around; use `ZZ_`. There is no delete: cleanup is `make sandbox-reset`, which needs the owner's confirmation.
- Don't edit other documents that use the thing you are changing.

## Adding a new creation skill

For a new kind (weapons, armor, monsters): add `.claude/skills/<kind>/SKILL.md` that points here and gives only what is particular to it.

- A description saying when to use it, and what kind of thing it makes.
- The collection and `kind`, the sprite category, the batch cap if it isn't the default, the extra proposal-table columns, and the sandbox UI page.
- An example document, and each field with its rule. Check the example against the frontend's schema before relying on it.
- How to tell it from its neighbours (item or object, portal or object), and what is deliberately out of scope.
- Its conventions: glyph background, and how to read what already exists.

A new kind also needs its sprite category and, if it has a new collection, the steps in ARCHITECTURE.md section 7. If a rule starts appearing in a second skill, move it here.
