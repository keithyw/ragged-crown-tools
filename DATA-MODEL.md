# Data Model

The content model shared by the tools and the game. The tools define it; the game conforms to it. Hand-editing JSON does not scale to the content needed to test the game, so this model is designed from the tools' side, and the game engine (a prototype) is expected to change to match.

Names marked _provisional_ may change while the types are written ([Model 2]). Record final names here when they settle. Anything not decided is listed under **Open questions**, not guessed.

This replaces the `tileEvents` / `ActionPayload` design.

---

## 1. Definitions

A **definition** ("def") is a reusable kind of thing: a grass tile, a chest, a spear, a townsperson. Defs live in Mongo; zones place them on the map.

### 1.1 Base definition and `kind`

Every def shares a base:

| Field          | Type     | Notes                                                       |
| -------------- | -------- | ----------------------------------------------------------- |
| `_id`          | string   | Mongo ObjectID, server-generated. Used for references.      |
| `id`           | string?  | Business key (e.g. `GOLD`): stable, unique, rarely changed. |
| `kind`         | `Kind`   | Discriminator, see below.                                   |
| `name`         | string   | What the player and designer see.                           |
| `description`  | string?  |                                                             |
| `glyph`        | `Glyph`  | What it looks like on the map (1.2).                        |
| `spriteId`     | string?  | A sprite's `_id`. Drawn instead of the glyph (1.2).         |
| `tags`         | string[]?| Tag values, for filtering (1.7). Not shown to the player.   |

```ts
type Kind = 'terrain' | 'object' | 'item' | 'weapon' | 'armor' | 'monster' | 'portal' | 'merchant'
```

JSON has no inheritance, so the kinds are modelled as a base type extended per kind (TS `extends`, zod `.extend`) plus a discriminated union on `kind`.

`kind` is required. Existing `tile_defs` documents (flat `symbol`/`color`/`bg`, no `kind`) are **not** supported: there are only three, and they are recreated by hand under this model. Clearing them is done by the owner.

### 1.2 Glyph (composition)

Anything that can appear on the map has a glyph. It is **composed** into the def as a nested object, not inherited:

```ts
interface Glyph {
	symbol: string // 1-2 characters
	color: string // Tailwind text-* class
	bg: string // Tailwind bg-* class
}
```

A thing meant to go unnoticed either uses a glyph that blends in or, for an object or space, is `isInvisible` (section 2.1). Two defs may share the same glyph values: quicksand terrain and a deep-quicksand space look identical to the player.

**Sprites (in progress).** Sprites were first deferred, with the glyph as the only appearance. That changed on 2026-10-23: standard unicode characters turned out not to be enough to bring objects and other tiles to life, so the sprite builder moved into the current milestones (Trello epic [Sprite 1]). Not every def needs a sprite, but the tool and how sprites render must exist before more content is built.

- A sprite is **16×16** pixels drawn with the **16 EGA colours**, in the style of Ultima 5 / Magic Candle, built in an editor modelled on Adventure Construction Set's. One sprite fills one tile; there are no multi-tile objects.
- Sprites live in their own `sprites` collection (section 6): `{ _id, id?, name, category, background, pixels, tags?, status?, reviewNote? }`. `pixels` is 256 palette indices (`null` = empty), `background` is `'transparent'` (the default) or a palette index, and `category` is a def kind (terrain, object, item, portal, monster; portraits later). `tags` are the same as a def's (1.7), so the long sprite list can be filtered.
- A def references its sprite by the sprite's `_id` (`spriteId`), not by sheet coordinates. A def **with a sprite draws the sprite instead of its glyph**. The glyph stays as the backfill for a def with no sprite (or a missing one), and its default is `??` in `text-white` on `bg-black`, saved into the data, so a def always has something to draw. The legacy `spriteCoords` is retired (no data uses it). The terrain, object, item, portal and monster forms can pick a sprite of their own category ([Tools 17], [Tools 18], [Tools: Portals 2], [Monsters 4]); weapons and armor use the `item` category. Drawing the sprite in place of the glyph is [Sprite 10].
- Saving a sprite writes only its document. Making sprites available to the game (what "published" means, and the sheet image plus a manifest from `_id` to position) is separate and undecided ([Sprite 8], [Sprite 9]).
- **Review status** ([Sprite 12]). `status` is `review` (waiting for the owner), `redo` (the owner left a note; queued for Claude) or `approved`; absent on a sprite that predates review (all existing ones were backfilled to `approved`, [Sprite 17]). `reviewNote` is the owner's one current note for a redo, cleared once Claude redraws it; there is no history. A sprite drawn by hand on the create form is saved as `approved`; Claude's are written as `review`. Creation runs don't stop for sprite approval: a def points at a sprite that is still in review, and the owner works through the queue later (the review page, or "send for review" on the sprites page). A redraw keeps the sprite's `_id`, so defs and zones show the new art. Only `approved` sprites are promoted (ARCHITECTURE.md 6.4). These fields are tools only, not in the shared types the game copies (`lib/types/shared.ts`).
- Built so far: the pixel editor ([Sprite 7]), including a text form for import/export (16 rows of 16 characters, `0`-`F` for the palette index and `.` for empty), and the sprite list, create and edit pages.

The legacy category types that used to be in `map.ts` (`TileType`, `TileType2`, `TerrainTile`, `BuildingTile`, `CreatureTile`, `InventoryItemTile`, `StationaryTile`) were glyph and category information mixed into `TileDef`. They are removed (still in git history and the game repo): appearance is the `glyph`, and the category is the `kind` (item categories come later, see Open questions).

### 1.3 Kinds

| Kind       | Collection  | Kind-specific fields                                                                 |
| ---------- | ----------- | ------------------------------------------------------------------------------------ |
| `terrain`  | `tile_defs` | Today's `TileDef` fields minus the glyph and `isConsumable`: `moveCost`, `isWalkable?`, `encounterRate?`, `code?` (tools only, below), `blocksView?` (section 13) |
| `object`   | `entities`  | `isSolid`, `isInvisible?`, `moveCost?` (spaces only, default 1), `numberOfUses?`, `container?`, `interactions?`, `isMoveable?`, `isStackable?`, `weight?` (section 9), `isRestable?` (section 11.1), `light?`, `blocksView?` (section 13), `altLook?` (section 14.2) |
| `item`     | `items`     | `weight`, `maxQuantity?`, `numberOfUses?`, `isQuestItem?`, `value?` (section 8), `isCurrency?` (section 8), `isFood?` (section 11.1), `container?`, `interactions?` (item use, section 14). `light?`, `litSpriteId?` (section 13), `ammoType?` (section 28). `category` is deferred |
| `weapon`   | `items`     | The item core (`weight`, `maxQuantity?`, `numberOfUses?`, `isQuestItem?`, `value?`, `interactions?`, no `container`) plus `type`, `damage`, `isTwoHanded?`, `isMissile?`, `isThrown?` (below) |
| `armor`    | `items`     | The item core plus `type` (the slot it is worn in) and `defenseValue` (below) |
| `merchant` | `merchants` | `merchantType` only; everything else is per placement (section 24) |
| `monster`  | `monsters`  | `level`, `hp`, `defenseValue`, `attacks` (section 28), `removalChance`, `initiative?`, `distance?`, `advanceChance?` (section 27), `xp`, `rarity`, `numberAppearing`, `terrainIds?`, `isUnique?`, `currency?` (below), `lootTableId?` (section 10) |
| `portal`   | `entities`  | `twoWay`, `interactions?`: always walkable; its destination is set per placement     |

`entities` holds several kinds and is filtered by `kind` on the server ([Backend 2]).

**Items** are things the player can pick up and keep in their inventory, which is what separates them from objects. The expected groups are weapons, armor, and usable items such as torches, keys, maps and magic items, but the item model is deliberately minimal for now (see Open questions). Nothing special happens to an item on the map: bumping into one picks it up if the player can carry it. That is engine behavior, not an interaction. A special **use** (a wand casting a spell, as with the single use option in Baldur's Gate, Ultima 5-6, Wizardry 6 and The Bard's Tale) is a separate piece of work that is deferred (see Open questions).

**Weapons and armor** (owner, 2026-11-13 to 2026-11-16) are items the character **wields or wears**. They extend the item core (`CarriedDef` in `defs.ts`: `weight`, `maxQuantity?`, `numberOfUses?`, `isQuestItem?`, `value?`, `interactions?`), not a category of item, and live in `items` told apart by `kind`; `GIVE_ITEM`, `HAS_ITEM` and `TAKE_ITEM` can name any of the three. They have their own builders, skills and shared-types file (`gear.ts`), and carry **no `container`** (a scabbard or quiver is a plain item). Each has exactly one `type`, from a list in code (`lib/constants/gear.ts`, not the database), kept short and grown as needed.

- **Weapon:** `type` (sword, dagger, spear, polearm, bow, sling, crossbow, axe, mace, flail, staff, fist, hammer, club, dart), `damage` as dice (a `RandomRoll`, `{ count, die }`, so 2d4 is `{ 2, 4 }`; no size-dependent damage) and the flags `isTwoHanded`, `isMissile`, `isThrown` (absent = false; a bow is still flagged `isMissile` although its type implies it). A missile or thrown weapon needs a `range` (section 28). Ammo is section 28; damage types are not designed.
- **Armor:** `type` is the **slot** (head, chest, legs, hands, wrists, feet, shoulders, belt, cloak, shield, neck, ring, earring, brooch), which is what decides what a character can equip or replace. A shield is armor in the hand slot; the rule that it blocks a second or two-handed weapon is the engine's, not a field. `defenseValue` is a whole number, 0 or more, **with no ceiling**, small and progressive (cloth 1, leather 2, ...), with no multiplier. The style (leather, chain, plate) lives in the name, not a field.
- **Quality, material and `+N` are instance data, not def data.** A def is the plain base ("long sword") with a base `weight`; the instance, created at game time, carries its quality (**Shoddy, Poor, Normal, Good, Superior**, in `QUALITIES` in `lib/constants/gear.ts`; Normal is a quality like the others), its material and any bonus, and the game computes the effective weight. **Materials** (owner, 2026-11-18) are two short lists in `lib/constants/gear.ts` (weapon and armor, managed separately), kept to what a farming village has. A **category** groups materials and is what a type allows; the instance stores one concrete **material** from it, which is what a player sees ("superior oak staff"). Weapons: wood (wood), metal (iron), leather (leather). Armor: cloth, leather, fur, wood (each holding its own material) and metal (copper). Every type allows at least one category, and may allow several (a tunic: cloth or leather); the slot decides (wood only on shields, jewelry metal only, a sling leather; bare fists are unarmed combat, not a weapon). **Blank in authored data (an action, a placement) means "roll randomly when the item is picked up"** (owner, 2026-11-18), so a designer who wants a plain Normal item sets `normal` explicitly; an inventory entry always holds the resolved value. **Where they are written** ([Inventory 28]): a nested `qualifiers?: { quality?, material? }` (`Qualifiers` in `gear.ts`) on a `GIVE_ITEM` or `SPAWN` action, on the matching custom value and on a `Placement` (container contents are placements). A set value must be a real quality or material (the schema refuses anything else); a field left out is not stored. The schema does not check that a material suits the item's type (that needs the def). Tools-side plan: Trello [Inventory 13], [Inventory 14], [Inventory 17], [Inventory 28].
- **Sprites:** weapons and armor use the `item` sprite category.

**Quest items** are a flag, not a kind (owner, 2026-11-16): `isQuestItem`, an optional boolean on the item core, so an item, weapon or armor piece can be one. Absent = false, never stored as `false`. It exists so the game can protect a quest item from being dropped or deleted from a character's inventory by accident (a hand-in with `TAKE_ITEM` is the intended way out). The tools only store it; the game's behaviour is Trello [Inventory 18].

**Portals** are spaces with one specific job: moving the player to a `Destination`. They are their own kind because they are placed and validated differently from ordinary spaces.

```ts
interface Destination {
	zoneId: string // the target zone's _id
	pos?: Position // where the player arrives; absent = the zone's startingPosition
}
```

Entering a town, castle or dungeon normally lands the player on its `startingPosition`, so `pos` is usually left out. It is set when the arrival point is specific: leaving a town onto its icon on the world map, or a staircase arriving next to another staircase.

- **Entrances** sit on the world map with their own glyph, placed over the terrain: a cave mouth in the mountains, an elven village icon in the forest, a castle. The player enters by standing on one and pressing an **enter key** (`E`, as in Ultima 3-5), not by stepping onto it, so nobody walks into a town by accident. This is engine logic, not an interaction.
- **Exits** inside that zone lead back the other way and need not look like the entrance: a door or a cave mouth.
- Portals are for **narrow, explicit links** where one spot clearly leads to another: a dungeon entrance, a staircase, a trapdoor. Leaving across a zone's open edge is not a portal (section 2.2).
- **A placement has one destination** (`Placement.destination`): where the player goes when they enter that placement. A link back is a second portal placed on the other side with its own destination, set by the designer ([Tools: Portals 4]).
- **Back (`{ back: true }`, owner, 2026-11-13, [Tools: Portals 8]).** A destination may instead mean "return to where the player entered from". The engine remembers the zone and position of each portal entry at runtime and pops it, so one shared interior (several huts leading to one `SMALL_HUT`) exits to whichever hut the player came in by. It is not a stored zone reference, so it works for generated zones too. With nothing remembered (the game started inside) it leads nowhere. `Destination` is now `{ zoneId, pos? } | { back: true }`; code reading `zoneId` must narrow first.
- **`twoWay` is not used for now** (owner, 2026-10-30). It stays on the def (a boolean, default `false`) and in the portal form, but nothing in the zone builder reads it: placing and linking portals treats every portal as one way. It is kept for later, when it could drive a "this two-way portal has no return placement" warning (zone validation, [Tools 16]) or an offer to place the return end. Writing the return portal into the other zone automatically was set aside because it means two non-atomic zone saves, and PUT replacing the whole document could overwrite the other zone's newer edits.
- A portal may carry **interactions**, the same shape as an object's: `on: WALK` (the player walks into it like a door) for something extra that happens to the player, and `on: ENTER` for what it takes to go through (below). A def has **one** interaction list. A requirement on the far side is built with an object placed there, with its own interaction that removes itself (`REMOVE_SELF`). Custom values wait for the placement, as for objects (4.6).
- **A portal with conditions** (owner, 2026-12-27, [Tools: Portals 9]): an interaction **`on: ENTER`**, on the def or on one placement (the placement's are tried first, 4.1). It is read when the party presses enter, not on stepping onto the cell.
  - With none, the portal works as ever.
  - With one that passes, it runs, then the party travels. It may have no actions.
  - When none passes, the party stays and the portal is inert: its `hint` is shown (4.7), else "Nothing happens."
  - So an unconditional `ENTER` interaction would open the portal for good: a message for a shut portal is the `hint`. A used-up `limit` also leaves it open.
  - The conditions are the usual ones (4.3), so two NPCs and a flag are three conditions on one interaction. `HAS_ITEM` searches the whole party.
- **Blocking the player** from walking onto a portal is not designed.
- Other portal rules (single use, and so on) are designed with the portals, not with object interactions.
- **The destination is per placement**, not per def. One "Staircase" def is placed many times, each placement with its own destination, instead of a def per staircase. As in Heroes of Might and Magic's editor, the tools **validate** the map and warn about any portal placement without a destination.

**Monsters** (owner, 2026-11-21, [Monsters 2]; the term is AD&D's, and the kind was `creature` until then, never used by stored data) are what the party fights. They live in their own `monsters` collection.

- **A monster is on the map**: placed in a zone like other defs, or spawned at runtime by a spawner or a random encounter ([Combat 7], [Combat 8]). It is **solid**: the player bumps it, like a solid object, and bumping it starts combat ([Combat 1]). Monsters do not move on the map and do not chase the player (unlike Ultima 3-5).
- **`level`**: whole number, 0 or more. **`hp`**: a set number (1 or more), not dice. **`defenseValue`**: whole number, 0 or more, no ceiling, the same name as on armor; how it is used in a hit is section 29.
- **`attacks`** ([Monsters 7], [Combat 34]): a list of at least one `{ name, damage, range? }` (section 28). `damage` is the base damage per hit, as dice (a `RandomRoll`, the same shape and name as a weapon's `damage`): 1d4 is `{ count: 1, die: 4 }`. There is no to-hit roll in milestone 2 ([Combat 10]), so every attack hits for this roll. Bonuses, damage types and special attacks come later.
- **`removalChance`**: whole number, 0 to 100, the percentage roll for the monster **leaving** after the party flees ([Combat 5]). A quest boss is 0 (it never leaves, so the quest can't become unsolvable); trivial bandits about 85; a dragon about 25.
- **`initiative`** ([Monsters 9], owner, 2026-11-24): optional whole number, 0 or more; absent reads as 6. Monsters have no attributes, so this is the base of their place in the turn order: each round the game adds 1d6 to it, once per monster ([Combat 17]). Characters start from the same 6 and add their speed, gear and a 1d6.
- **`xp`** ([Monsters 8], owner, 2026-11-24): the experience for beating one of this monster, a set whole number, 0 or more. Required, with no default and no flat amount per zone: it follows the monster (a rat with little defense, hp and damage is worth less than a goblin; a goblin boss a little more than an average goblin) and the difficulty of the area it lives in. Special abilities will add a bonus later; they are out of scope now. The game sums it over the monsters beaten and divides it among the party ([Combat 15]).
- **`rarity`** ([Monsters 10], owner, 2026-11-24): how often it turns up in **random** encounters, one of six tiers, most common first: `common`, `uncommon`, `scarce`, `rare`, `very rare`, `ultra rare` (`MONSTER_RARITIES` in `lib/constants/monsters.ts`; names provisional). Required, no default. Each tier has a weight, and a monster's chance in an encounter is its weight divided by the total weight of the eligible monsters, so the size of the pool needs no tuning. The weights belong to the game ([Combat 24]), not the data. Set encounters ignore it.
- **`numberAppearing`**: how many appear, as dice (a `RandomRoll`, `{ count, die }`, the same shape as a weapon's `damage`): 3d6 goblins. A placement or group can set its own number instead ([Combat 11]).
- **`terrainIds`** ([Monsters 11], owner, 2026-11-24): the terrain defs (`tile_defs` `_id`s) it can turn up on in the **open world**. On the world map, when a step rolls an encounter, the game looks for the monsters whose list holds the terrain stepped on and whose level fits the zone's difficulty ([Combat 24]). Optional; **absent or empty means it appears on no terrain**, so it is never drawn from the open world (a dungeon's pool is chosen on the difficulty configuration instead, [Tools 27]). Picked in the monster form from a grid of every terrain (a check mark on each one chosen), not a search, because there are few terrains. The MCP checks each is a terrain that exists.
- **`isUnique`**: absent = false. A unique monster (a boss) only ever appears as one, and the game ignores `numberAppearing`. A unique monster is for set encounters only and never in a random encounter pool ([Combat 8]).
- **`currency`** (owner, 2026-11-27, [Currency 1]): what one of this monster carries, a dice roll per currency (section 8). Optional; absent means none. Humanoids usually carry some; the rat and giant spider don't.
- **No attributes and no gear.** Special abilities come later. What one monster carries is its loot table (`lootTableId`, section 10), rolled for each one beaten; treasure in a nest or lair comes from a give-loot action on the nest, not from the monster.

A non-combat NPC, such as a townsperson or a friendly gold dragon quest giver, is not a monster: it is a solid **object** with interactions (dialog when bumped).

**Terrain has no interactions.** Its only behavior beyond movement is the chance of a random encounter, its `encounterRate`. Which monsters can appear is decided by the monsters' own `terrainIds` and the zone's difficulty, in a zone set to `terrain` encounters (section 2.5). A dirt road in a low-level zone gives rats, deer or goblins; the same road in Hell gives demons.

**Terrain code (`code`, owner, 2026-11-10).** A short key for writing a zone's terrain as a grid instead of 256 long `_id`s ([Terrain 1], [Infra 23]): exactly two lowercase letters or digits (`gr` grass, `sw` swamp), unique across `tile_defs` (index `code_unique`). Typed uppercase, it is stored lowercase. It is not the `id` (that stays the full-word label and the promotion key) and not the glyph (shown when there is no sprite). Optional in the schema so older defs still validate; every terrain in the game's set gets one. Stored zones still hold `_id`s. Tools only for now, not in the shared types.

**Uses (`numberOfUses`, name provisional).** Replaces `isConsumable`. How many times an object or item can be used before it disappears; absent means unlimited. Examples: a wheat field (Ultima 5) is used once, disappears, and gives 1 food; a torch is consumed when used; a wand has charges; a healing fountain has N uses. This is the lifetime of the **thing**; an interaction's `limit` (section 4.2) is the lifetime of one **interaction**. Remaining uses are runtime/save state, never zone data.

**Max quantity (`maxQuantity`, items only; owner, 2026-10-31).** Replaces the `stackable` flag. How many of the item fit in one pile: gold, a quiver of arrows, a thief's lockpicks, throwing spears. Absent means only one. This is not `numberOfUses`: a wand with 100 charges is one thing with 100 uses, while 100 arrows are 100 things in one pile. Whole number, 2 or more. What the game does with an overflow (a second pile) is the inventory's decision. Existing items stored with `stackable: false` need no migration: that reads as no `maxQuantity`.

### 1.4 Spaces and objects (ACS mapping)

Adventure Construction Set had spaces, custom spaces, objects and custom objects. Here:

Spaces and objects are one `kind: 'object'`, told apart by `isSolid`:

- `isSolid: true` is an **object**: the player cannot occupy its cell (a wall, a bookshelf). The player bumps into it, which **costs no movement**.
- `isSolid: false` is a **space**: the player can stand on it, and the player's icon is drawn on top (a carpet, fire, quicksand). Entering it costs the space's `moveCost`, which defaults to 1; a def overrides it when something special is needed (quicksand costs more to get out of). Ultima 4's fire in the Tinker's forge is the model: several fire spaces, each costing extra movement and burning the player on the way to the Rune of Sacrifice.
- A **static effect** (fire burns N, a magic carpet that levitates the player) is an interaction on the def, triggered when the player enters the cell.
- **"Custom" is not a separate type.** A custom object or space is a placement that carries its own overrides (section 3). A fountain's def can carry one fixed interaction (restore 10 stamina). A townsperson's def carries a generic greeting, and a custom NPC's placement adds the dynamic part: its own dialog.

A cell is **blocked** if its terrain is not walkable or any placement in its stack is solid.

### 1.5 Terrain vs objects and spaces

Terrain and objects/spaces are distinct for the designer: terrain is **painted** onto the ground layer, objects and spaces are **placed** on top, each from its own palette.

Terrain is the ground layer and does not change. It is where **random encounters** live (`encounterRate`), so it dominates the open world. Objects and spaces are things placed on top, mostly decoration, so they dominate towns and buildings.

Some things could be either. A tree is normally terrain (it can carry an encounter rate), but it can also be an object when placed as decoration. A dangerous town that needs encounters uses special objects or spaces that start a set or random encounter, rather than encounter-bearing terrain.

**Impassable ground is terrain, not a space** (owner, 2026-11-10). Lava, deep water and mountains could look like spaces, but the difference that matters is **mass painting**: terrain is the lowest, default layer a whole zone can be painted with (a zone of lava), while a space is one placement on top of it. A lava space with special behavior can still be made as an object when needed. Lava and deep water are `isWalkable: false`; crossing them, or climbing mountains, with special equipment is out of scope for now (no check exists).

### 1.6 Containers

Object and item defs may have the `container` capability. A chest is an object and a container; a bag is an item and a container.

```ts
interface ContainerSpec {
	capacity: number
	maxDepth?: number // total nesting levels, counting itself; absent, 0 or 1 = no nesting
}
```

- Containers may contain containers: a corpse holding a treasure chest holding a bag of reagents.
- Depth is a size question, so **each container def sets its own `maxDepth`**, counting itself. The corpse above needs 3 (corpse, chest, bag). `maxDepth` absent, 0 or 1 means it cannot hold other containers; there is no separate `allowNested` flag.
- `MAX_CONTAINER_DEPTH = 3` is the overall ceiling, enforced by both the tools and the engine. Raise it if a real case needs more.
- A Bag of Holding style container is just one with its own capacity.
- When the player uses a container, its contents are shown in stack order, with identical items grouped ("4 spears").

---

### 1.7 Tags

_Decided with the owner on 2026-11-30 ([Tools: Zone Specs 8]). Names are provisional._

A **tag** groups defs and sprites so a long list can be narrowed down: humanoid (goblins, kobolds, ogres) and undead (skeletons, zombies, vampires) for monsters, furniture (tables, chairs, beds) and dining (plates, cups, pitchers) for objects. The theme picker (2.6) and the sprite list need it first; more uses are expected later.

```ts
interface Tag {
	tag: string // the tag itself, unique; no id
}
// on every def (BaseDef) and on a sprite:
tags?: string[] // tag values, not _ids
```

- **One shared list, in the `tags` collection.** A tag is one document, unique on `tag` (index `tag_unique`), so an existing "undead" is never created twice. It is shared by every kind of def and by sprites; a list per kind may come later.
- **Free text**, typed by the designer: a new value creates a new tag. Stored lowercase and trimmed.
- **A def or sprite stores the tag values**, not the tags' `_id`s, so a document reads plainly. Every value must be a tag in the collection.
- **Several per def**, and none is fine.
- **On `BaseDef` in the shared types**, because the game will need tags later. The game doesn't use or show them yet. The `Tag` document type is tools only.
- **Meaningful and few** (owner, 2026-11-30). A tag exists to find a group the designer will actually filter for (undead, furniture), never to restate a look or a detail ("green" on a goblin). When unsure, leave it out.
- **Never restate a field** (owner, 2026-11-30). No tag for what a `kind` or a flag already says (weapon, armor, currency, container, light, food).
- **A game rule may check a tag later** (owner, 2026-11-30): a weapon's attack type is its tags (`edged`, `piercing`, `blunt`, several if they fit), so priests could be barred from edged weapons; `humanoid` classifies monsters for bonuses against them; `alcohol` is for a future inebriated debuff. None of this is built. What each tag in use covers is listed in the creation rules (`.claude/skills/shared/RULES.md`).
- **Claude's tagging is reviewed in the conversation**, not on a page: the def skills propose the tags in their batch table, and tagging existing defs runs in batches, shown as a table first.
- **Not covered yet:** renaming or deleting a tag in use (the value is stored on each document, so a rename touches each one), and a tag filter on the list pages.

## 2. Zones

```ts
interface Zone {
	id: string
	name: string
	dimensions?: { width: number; height: number }
	difficultyId: string // a difficulty configuration's _id (below)
	randomEncounters?: 'none' | 'terrain' | 'config' // absent = none, section 2.5
	canRest?: boolean // absent = true; only `false` is stored (section 11.1)
	isDark?: boolean // absent = false; only light shows (section 13)
	startingPosition?: Position
	terrain: string[][] // terrain def _ids, indexed [y][x]
	placements?: Record<CellKey, Placement[]>
	edgeExits?: Partial<Record<Direction, Destination>> // provisional, section 2.2
}
```

- **`difficultyId`** (owner, 2026-11-19, [Tools 26]) points at a **difficulty configuration** (`difficulty_configs`, [Tools 25]), which holds the `level` the player sees (whole number, 0 or more, no upper limit; it limits which monsters random encounters can pick, section 2.5) per-group material tables for rolled weapons and armor, and, for zones set to `config` encounters, a monster pool and an encounter chance (below). Several zones can share one. It replaces the zone's own `difficultyLevel`; there is no copy of the number on the zone. Tools-side editing is under Zone, Difficulty.
- **`terrain`** is unchanged: rows of terrain `_id`s, indexed `[y][x]`.
- **`placements`** is the layer of things on top of terrain. It is sparse (only cells that have something) and each cell's array is ordered **bottom to top**.
- **`CellKey`** is `"x,y"` (x first, no spaces). It is only ever built with the `cellKey(x, y)` helper, so `"x, y"` / `"y,x"` drift cannot happen.

### 2.1 Top of the stack

Only the **top** placement in a cell's stack is what the player interacts with. To hide something (a trap covering treasure, a mound covering a chest), the top placement must carry the interaction that reveals or triggers it.

The top placement's glyph is what is drawn, unless its def is **`isInvisible`** (owner, 2026-11-25, [Combat 12]): an object or space with that flag (absent = false, never stored `false`) is not drawn, and the cell shows its **terrain**, not what is below it in the stack (owner, 2026-12-23): a hidden set-encounter space gives nothing away about the treasure or quest item under it, which shows once the space is gone. It still blocks, rolls and runs its interactions as usual (an invisible space is how a random encounter space looks like plain ground, 4.4). The zone builder draws it the same way but outlines the cell so the designer can find it. Otherwise disguise is done by the designer choosing the top glyph:

- **Poisoned treasure:** the top is a poison object/space whose glyph looks like a chest or gold, so it seems safe.
- **Pirate cache:** the top is a mound whose glyph matches the surrounding ground. Moving onto or bumping it with a `HAS_ITEM pirate map` condition runs a list of `GIVE_ITEM` actions.

### 2.2 Edge exits

Leaving across a zone's edge needs no portal. When the player stands on an edge cell and moves off the map, the engine checks the zone's exit for that direction (`'north' | 'south' | 'east' | 'west'`). If there is one, the player moves to its destination. **If there is none, the move is blocked**: there is no automatic exit and no wraparound to the opposite side of the grid (unlike The Bard's Tale).

- **Open world** (Might and Magic 2 style: an overworld split into connected zones). Walking off an open edge loads the neighbouring zone. The player arrives at that zone's `startingPosition`, not at the matching spot on its edge. That can look odd, but it avoids lining positions up between zones.
- **Towns and castles** (Ultima 3-5 style). Walking off the edge leaves the town, and the edge exit's `pos` puts the player on top of the town's icon in the world zone. Since entering takes the enter key, landing on the icon does not send the player straight back in.
- **Dungeons** are walled all round, with a single portal as the entry and exit.

To stop players leaving anywhere, the designer walls most of the edge off and leaves narrow gaps. Rows of portals along an edge are the wrong tool.

### 2.3 Zone specs

A zone spec is a request for a generated zone: the designer fills one in on a plain form, and the zone skill reads it from the sandbox ([Tools: Zone Specs 1]). Specs live in `zone_specs`, in both databases. They are tools only: the game never reads one, so the type is not in the shared types.

```ts
interface ZoneSpec {
	id: string // the generated zone takes the same id
	name: string
	width: number // 1 to 16; the form defaults to 16
	height: number // 1 to 16; the form defaults to 16
	difficultyId: string // a difficulty configuration's _id, as on a zone
	randomEncounters?: 'none' | 'terrain' | 'config' // as on a zone; absent = none (section 2.5)
	canRest?: boolean // as on a zone (section 11.1)
	isDark?: boolean // as on a zone (section 13)
	themeId?: string // a theme's _id (section 2.6); at most one
	description: string // a pseudo prompt: the general idea of the zone
	status: 'pending' | 'processed' // defaults to pending
}
```

- **Small on purpose.** The aim is to see how much can be built from a description. A field is added when a real zone shows the need for it. Set sizes by category (castle, town, village) may come later.
- **`status` belongs to the spec, not the review.** `pending`: no zone built from it yet. `processed`: the zone skill built one (set when it writes the zone). The designer can set it back when a spec needs to change. It says nothing about whether the zone is any good: that is the zone's own review state (below).
- **A spec and its zone are linked by `id`**: the zone takes the spec's. The spec stays as the base prompt: on a redo the skill reads it together with the zone's review note.

### 2.4 Zone review state

A generated zone carries a **review state**, the same idea as a sprite's ([Skills 18]):

- `status`: `review` (built by Claude, waiting for the owner), `redo` (the owner left a note; queued for Claude) or `approved`. Absent on a zone drawn by hand.
- `reviewNote`: the owner's one current note for a redo, with no history, cleared once Claude has acted on it. A `redo` without a note is refused (Claude can't tell what is being redone).

These are **tools only**, like the sprite's: the type is `ReviewedZone` in `lib/types/zoneReview.ts`, not in the shared types (`lib/types/shared.ts`), so the game's `Zone` is unchanged and ignores the two fields. The zone skill writes `review`; the owner approves from the zone review page or sends a zone back from the zone's inspector in the builder; a redo round replaces the same zone (same `_id`, `id` and unchanged placement `uid`s) and sets it back to `review`.

- **Specs are easy to rebuild.** Losing the sandbox's copies to `make sandbox-refresh` is acceptable. Keeping them is useful as a record of what worked, not as content.

### 2.5 Random encounters per zone

_Decided 2026-11-25 ([Combat 23], [Combat 8])._ A zone says where its random encounters come from with one setting, `randomEncounters`:

- **`none`**: no random encounters. A walk over a space never rolls one. Set encounters (barriers, placed monsters) still work. **This is the default**: an absent field reads as `none`, so existing zones need no migration and a new town has none. The forms and a zone spec fill in `none` explicitly when saved; both stored forms mean the same.
- **`terrain`**: the open world. The terrain stepped on rolls its `encounterRate`; if it passes, the game picks from the monsters whose `terrainIds` hold that terrain and whose level fits the zone's difficulty ([Monsters 11]). An outdoor zone with water, forest and plains gets sharks near water and spiders in the forest.
- **`config`**: the zone's difficulty configuration decides. Its **`encounterChance`** (a whole-number percentage, 0 to 100, per step) rolls, and its **monster pool** (`monsterIds`, monster `_id`s) supplies the candidates ([Tools 27]). The designer picks the pool in the configuration form from a grid of the monsters that fit (a check mark on each one chosen, like the terrain picker); **the configuration's `level` decides which are shown: only monsters whose `level` is at most it, and never unique ones** (a working rule, the exact level rule can change). A picked monster that stops fitting stays in the grid, flagged, so it can be removed. The MCP refuses a pool entry that doesn't exist, is unique or is above the level. There is no default monster, and no per-monster number: the odds come from `rarity` and the group size from `numberAppearing`. An empty pool or no chance means no random encounters from that configuration. Used for a dungeon, or any zone with its own set of monsters (an underwater zone with sea elves and a dragon turtle). **"Dungeon" is not a field**: the setting is named for what it points at.
- In both modes `isUnique` monsters are never candidates, the odds come from `rarity` ([Monsters 10]), and group size is the def's `numberAppearing`.
- **The zone's difficulty level no longer means "no encounters" at 0.** `none` is how encounters are turned off; level 0 now only limits which monsters can be drawn (a level 0-1 starting zone gets rats and goblins).
- **A zone that can't produce an encounter produces none** (an empty pool, no monster for the terrain, a level that excludes everyone). The game doesn't force one, and the tools don't warn: the designer play tests the zone and adjusts the tables (owner, 2026-11-25).
- **Zone specs carry the setting too**, so asking for a town gets a zone with `none` ([Tools 29]). A spec still needs a difficulty configuration ready; having the AI generate one is later work.
- `moveCost` and `isWalkable` are not touched: terrain effects beyond encounters are a separate system (time) and out of scope.

### 2.6 Themes

_Decided with the owner on 2026-11-30 ([Tools: Zone Specs 7]). Names are provisional._

A **theme** is the feeling of a zone, and the set of things that belong in it, kept so it can be reused. Think of Lego themes: Castle, Pirates, Space, Town. You won't find Duplo in Space, but a cockpit turns up in Space and in Town, and swords in Castle and in Pirates. A crypt theme has graves, burial chambers, dirt, cobwebs, bats and undead, and no prancing unicorn or Santa Claus gnomes; a cold mountain theme has a fur cloak, a sunny beach doesn't.

It gives the zone skill a pool to draw from, so it stops guessing each time, and it is the resource later generated dungeons ([Procgen 1]) will draw from.

```ts
interface Theme {
	id: string
	name: string
	description: string // what the theme is about; the prompt the theme skill fleshes out
	terrainIds?: string[] // terrain defs
	objectIds?: string[] // object defs
	portalIds?: string[] // portal defs
	itemIds?: string[] // item, weapon and armor defs
	monsterIds?: string[] // monster defs
	status?: 'review' | 'redo' | 'approved'
	reviewNote?: string
}
```

- **Its own collection, `themes`**, like a configuration. **Tools only**: the game never reads one, so the type is not in the shared types. That may change when random dungeons are built.
- **Flat lists by `_id`**, one per kind of def (the names follow `terrainIds` and `monsterIds`). There is no mark for "the designer picked this" against "the AI added this": the designer can always edit a list down.
- **A def may be in any number of themes** (the sword in Castle and Pirates). The theme points at the defs; a def knows nothing of its themes.
- **How one is built:** the designer writes the `id`, name and description, and may pick a few things the theme must have. A separate **theme skill** fleshes it out: it fills the lists with suitable existing defs and creates what is missing through the def skills (with sprites, as usual), adding each new def back to the theme's lists. The designer reviews, and the loop repeats.
- **Review state** as on a zone (2.4): `status` `review` (the theme skill wrote it), `redo` (the owner left a `reviewNote`; a `redo` without a note is refused) or `approved`. Absent on a theme that has not been through the skill.
- **Picking defs in the form** happens in a drawer, not an inline grid like the monster's terrain picker, since the lists can grow long. It filters by kind and by **tag** (humanoid, undead; furniture, dining; section 1.7).
- **References:** the backend's reference map (`references.go`) covers every theme list, so deleting a def a theme lists warns first. The MCP refuses an `_id` that doesn't exist or is in the wrong list.

**A zone spec has at most one theme** (`themeId`, optional): no mixed metaphors. The theme is the base; the spec says the specific things (a quest giver, a set encounter, story elements).

- **The zone skill builds from the theme's elements**, and supplements them only with what the spec asks for specifically.
- **Generic defs it creates go back into the theme**, so the next zone with that theme can use them. Things specific to that zone's story (a named quest giver) do not.
- **What stays on the spec:** the zone's own settings (`isDark`, `randomEncounters`, `canRest`, the difficulty configuration). A theme holds content, never settings.

---

## 3. Placements

A placement is one instance of a def on the map.

```ts
interface Placement {
	uid: string // generated; stable id for this instance
	defKind: Kind // with defId, a composite key: kind says which collection
	defId: string // the def's _id
	quantity?: number // items with a maxQuantity: "4 spears", not four rows
	qualifiers?: Qualifiers // weapons and armor: quality and material; blank = rolled on pickup (1.3)
	interactions?: Interaction[] // per-instance overrides (section 4)
	contents?: Placement[] // for containers; nested, depth-limited
	destination?: Destination // portals only; required for a valid map
	customValues?: Record<string, CustomValue> // the def's custom slots, filled in (4.6)
	flagName?: string // its entry's key in the zone's flags; absent = its uid (4.9)
	stock?: string // merchants only (24.1): an item pool's _id
	isFixedStock?: boolean // merchants only: no roll
	priceAdjustment?: number // merchants only: whole percent, absent = 0
	maxCurrency?: number // merchants only: most gold held
	rooms?: RoomType[] // innkeepers only (24.3)
	canCreateCharacters?: boolean // innkeepers only (24.3)
	noDismiss?: boolean // innkeepers only (24.3)
	recruits?: { npcId: string; flag: string }[] // innkeepers only (24.3)
	drinks?: DrinkType[] // barkeeps only (24.4)
	meals?: MealType[] // barkeeps only
	rumors?: Rumor[] // barkeeps only
	name?: string // trainers only (24.5)
	greeting?: string // trainers only
	classIds?: string[] // trainers only
	skillIds?: string[] // trainers only
	maxLevel?: number // trainers only (which also use priceAdjustment)
}
```

A def is like a **class** and a placement like an **instance** of it (owner, 2026-10-28). The def declares what every instance has. Anything per instance (quantity, custom values, contents, a destination) lives on the placement and goes wherever the placement goes, including when the stack is reordered.

`interactions` is for genuine per-instance interactions that run before the def's (4.1). It is not used to fill in a def's custom values; those are `customValues` (4.6).

`uid` exists so runtime state (an interaction fired once, a placement removed) can refer to this instance without mutating zone data.

The same def can't go directly on top of itself, whatever its kind: the builder refuses it with a popup (owner, 2026-10-31). Several of one item are one placement with a `quantity` ("4 spears"), up to the def's `maxQuantity`. The tools place such an item with `quantity: 1` and change it afterwards in the stack drawer, not while placing. Repeats further down a stack are allowed and not checked; the stack drawer is where a duplicate is found and removed.

---

## 4. Interactions

**Interactions belong to objects and spaces** (NPCs and chests included): on the def, and for the custom part on a placement. Portals are spaces and carry them too (section 1.3). Terrain has none. Items have none on the map (bumping one picks it up). **Using an item** from the inventory is section 14.

`ActionPayload` is retired. Its replacement (names _provisional_):

```ts
interface Interaction {
	id: string
	on: InteractionType // was ActionPayload.triggerOn
	conditions?: Condition[]
	hint?: string // shown when the conditions fail (section 4.7)
	actions: Action[]
	failActions?: Action[] // a failed skill check (17.1)
	limit?: number // times it can fire; absent = unlimited, 1 = once
}
```

`Action` and `Condition` are **discriminated unions on `type`**, each type carrying only its own fields, not one bag of optionals. The old `tile` field is gone (appearance is the placement's def glyph).

`InteractionType` is `WALK`, `ENTER` (portals only, 1.3), `TALK`, `PICKUP`, `DROP`, `USE`, `OPEN`, `CLOSE`, `BUMP_INTERACT` and `SEARCH` (4.8). Stepping onto a space is `WALK` (one movement point), so fire and the pirate mound trigger `on: WALK`. **Arriving through a portal** on a cell runs its `WALK` too (owner, 2026-12-24, [Interactions 30]), so a space at a zone's arrival point can greet the party.

### 4.1 Precedence (which interaction runs)

For a trigger on the top placement of a cell:

1. Gather the **placement's** interactions first, then the **def's**.
2. Evaluate them in order. The **first** interaction whose conditions pass runs; the rest are skipped.

So a generic townsperson ("Hello good sirs! Welcome to X!") is an unconditional interaction on the def. A custom NPC adds its own interaction on the placement, which wins. A conditional custom interaction that fails falls through to the def's default.

### 4.2 Repetition

Interactions can be **unlimited** (a generic NPC's "Hello and welcome to town X"), **once** (the quest payout), or **limited to N** (a fishing spot that yields fish 10 times). That is `limit`: absent, `1`, or `N`.

- An interaction's count goes down only when it **runs**. If its conditions fail, it stays and nothing is used up: a player with 9 of 10 bones gets the "bring me more" dialog, and the payout is still there for later. A run stopped because every item of its gives failed its `chance` or had used up its `giveLimit` (4.4) doesn't count either.
- Once an interaction has used up its `limit`, it is removed from that placement's runtime copy and is skipped from then on.
- The count is tracked in runtime/save state per (placement `uid`, interaction `id`), never in the authored zone data.
- Richer rules (a WoW-style daily quest, which needs a notion of time) are future work. The model only needs conditions plus limits for the basic cases now, and grows as interactions and objects are designed.
- The engine never re-queues actions. This replaces `popOnComplete` and removes its infinite-loop design.
- Interacting with something never removes it. Removal is an explicit `REMOVE_SELF` action.

### 4.3 Initial conditions

| Type           | Fields             |
| -------------- | ------------------ |
| `HAS_ITEM`     | `itemId`, `amount` |
| `FLAG_SET`     | `flag`: this object's own flag (4.9) |
| `ENCOUNTER_BEATEN` | none: this placement's own set encounter has been won (section 10) |
| `NPC_IN_PARTY` | `npcId`: this NPC (22) is a member of the party |
| `SKILL_CHECK` | `skillId`, `targetNumber?`: a non-weapon skill check (17.1) |
| `NOT` | `condition`: one of the checks above, never a group |
| `ALL` / `ANY` | `conditions`: every one, or at least one, must pass |

- **All of an interaction's conditions must pass.** For "or", put an `ANY` group in the list.
- **Boolean operators** (owner, 2026-12-27, [Interactions 9]): kept simple. A group is what parentheses would be, so there is no precedence. Groups go at most two deep (`ANY(ALL(a, b), c)`).
- **A condition that can't be evaluated fails**, inside a `NOT` too (a custom item left blank).
- "A flag is not set" and "the encounter is not beaten" are `NOT` around `FLAG_SET` and `ENCOUNTER_BEATEN`. They replaced `FLAG_NOT_SET` and `ENCOUNTER_NOT_BEATEN` (2026-12-27).
- The editor authors all three. The MCP's item check and the delete warning look inside them.
- **`NPC_IN_PARTY`** ([Interactions 28], owner, 2026-12-27) takes one NPC. Several, "either one" and "missing" come from `ALL`, `ANY` and `NOT`. It reads the party, not those waiting at an inn; a dead or unconscious member still counts (working assumption). It has no custom form, and an item's use can't have it.
- `HAS_ITEM` only **checks**: the item stays with the player. A reusable password item that several guards ask for uses `HAS_ITEM` alone. A key that is used up pairs it with a `TAKE_ITEM` action.
- `amount` defaults to 1. The editor only offers it when the chosen item has a `maxQuantity` (keys, arrows, torches), since an item without one is always 1.

### 4.4 Initial actions

`SHOW_DIALOG`, `GIVE_ITEM { items }` (a list, below; `target` in section 8), `TAKE_ITEM`, `GIVE_CURRENCY` (always custom, section 8), `GIVE_LOOT` (always custom, section 10), `SET_FLAG { flag }` (this object's own flag, 4.9), `SPAWN { defKind, defId, quantity?, qualifiers? }` (adds to this cell's stack at runtime), `SPAWN_MONSTER` (a barrier's set encounter, below), `RANDOM_ENCOUNTER` (a random encounter space, below), `REMOVE_SELF`, `REMOVE_OBJECT` (removes another object in the zone, below), `SWITCH_LOOK` (this object's second look, 14.2), `TELEPORT { destination }`, `PLAY_SOUND`, `MODIFY_ATTRIBUTE`.

The engine implements them incrementally ([Game 2]). Fields not listed here are decided when each type is written.

**A give holds a list of items** (owner, 2026-11-27, [Interactions 18]), on a definition's fixed action and on a placement's custom value alike, so one chest def hands out something different wherever it is placed. A single item is a list of one.

```ts
interface GiveEntry {
	uid?: string // generated; the item's giveLimit count is kept by it
	itemId: string // an item, weapon or armor def's _id
	amount?: number
	qualifiers?: Qualifiers // weapons and armor; blank = rolled on pickup (1.3)
	chance?: number
	giveLimit?: number
	target?: 'character' | 'party' // section 8
}
```

- The same item may be listed twice (two swords of different materials).
- A fixed give needs at least one item; a custom value may be empty.
- **Older gives** held one item in their own fields (`{ type: 'GIVE_ITEM', itemId, amount?, ... }`). They still load, as a list of one with no `uid`, and are saved as a list the next time the def or zone is saved. Nothing writes the old form.

**A give with a chance (an item's `chance` and `giveLimit`, owner, 2026-11-25, [Interactions 16]; per item since 2026-11-27; names provisional).** A wine rack gives a bottle 5% of the times it is searched, and only once, so it can't be farmed; a well gives water every time.
- `chance`: a whole-number percentage, 0 to 100, rolled on each trigger. Absent = always gives.
- `giveLimit`: how many times that item may **succeed**, a whole number, 1 or more. Absent = unlimited. It is separate from the interaction's `limit` (which counts runs, 4.2) and is runtime state per (placement `uid`, item `uid`), never zone data.
- **A failed item is left out on its own** and the rest are still given: a missed roll for a relic doesn't cost the player the rest of a dragon's hoard.
- **Checked before any of the interaction's actions run.** If **every** item of its gives fails, none of its actions run (no "You search the rack." line first), the player sees **"Nothing there!"**, and nothing is counted, `limit` included. Otherwise the actions run as usual, and the counts go up for the interaction and for each item given.
- The object stays either way (no `REMOVE_SELF`, no `numberOfUses`).
- A custom `GIVE_ITEM` carries no items on the def; the placement's value lists them (4.6).
- The game's side of the list is [Inventory 52].

**Stat changes (`MODIFY_ATTRIBUTE`).** One action changes any numeric stat of a character. `GIVE_XP` is not a separate type: experience is just another stat.

```ts
{
	type: 'MODIFY_ATTRIBUTE'
	attribute: CharacterStat // 'strength' | 'dexterity' | 'intelligence' | 'wisdom' | 'personality' | 'speed' | 'constitution' | 'hp' | 'sp' | 'xp' | 'level'
	amount: number // negative allowed
	bar?: 'current' | 'max' // hp and sp only; absent = current
	target?: 'character' | 'party' // absent = character
}
```

- **Permanent changes only.** The amount changes the character's stored value. Timed buffs and penalties are not designed yet (see Open questions).
- **`bar`** only means something for `hp` and `sp`, which are bars with a current and a max. `current` is healing or damage (a fountain, fire). `max` is a permanent boost (a Might and Magic barrel); the engine raises the current value by the same amount.
- **`target`** is `character` or `party`. A fountain that cures poison is `character` (the engine asks the player which one); a quest reward or Lord British's party heal is `party`. Fire in Ultima 4 hurts everyone, so it is `party`. Who "the character" is when nobody chooses is the engine's decision.
- **`xp`** is flat and additive. **`level`** grants (or, if negative, drains) levels, and the engine works out the XP that implies.
- The name `MODIFY_ATTRIBUTE` and its `attribute` key are historical (they predate hp, sp and xp being included). The editor labels the action "Change a stat". Names are provisional.
- Existing documents with no `bar` or `target` keep working (they read as `current` and `character`). An `attribute` value that is not in the list, such as the old free text "stamina", is shown as unknown in the editor until it is re-selected.
- When an attribute rises or falls, the engine recomputes whatever depends on it (carry weight from strength, and so on). That is engine behavior, not authored.

### 4.5 Worked example: quest giver

"Bring me 10 vulture bones." Three interactions on the NPC, all `on: TALK`:

1. `limit: 1`, conditions `[HAS_ITEM bones x10]`, actions `[TAKE_ITEM bones x10, MODIFY_ATTRIBUTE xp +150 (party), GIVE_CURRENCY 20 silver, GIVE_ITEM <reward>, SET_FLAG quest_done, SHOW_DIALOG "Thanks"]`.
2. Conditions `[NOT FLAG_SET quest_done]`, actions `[SHOW_DIALOG "Bring me 10 bones"]`.
3. No conditions, actions `[SHOW_DIALOG "Thanks again"]`.

The NPC never despawns.

### 4.6 Custom values

An action's (or condition's) value can be left for each placement to fill in, so one def serves many instances: a generic townsperson greets everyone the same way, while a custom NPC (or a chest) gets its own dialog (or contents) on its placement, and one quest giver def asks for a different item on each NPC. It is marked `custom: true`.

**The general rule: custom means the value, the amount and any other properties are decided at placement.**

```ts
{ type: 'SHOW_DIALOG'; text: string } | { type: 'SHOW_DIALOG'; custom: true; slot: string }
{ type: 'SPAWN'; defKind; defId; quantity? } | { type: 'SPAWN'; custom: true; slot: string }
{ type: 'GIVE_ITEM'; items: GiveEntry[] } | { type: 'GIVE_ITEM'; custom: true; slot: string }
{ type: 'TAKE_ITEM'; itemId; amount? } | { type: 'TAKE_ITEM'; custom: true; slot: string }
{ type: 'HAS_ITEM'; itemId; amount } | { type: 'HAS_ITEM'; custom: true; slot: string } // a condition
{ type: 'SPAWN_MONSTER'; custom: true; slot: string } // always custom, see below
{ type: 'REMOVE_OBJECT'; custom: true; slot: string } // always custom, see below
{ type: 'GIVE_CURRENCY'; custom: true; slot: string } // always custom, section 8
{ type: 'GIVE_LOOT'; custom: true; slot: string } // always custom, section 10
```

A placement fills the slots in with `customValues`, keyed by `slot`:

```ts
type CustomValue =
	| { type: 'SHOW_DIALOG'; text?: string }
	| { type: 'TAKE_ITEM' | 'HAS_ITEM'; itemId?: string; amount?: number }
	| { type: 'GIVE_ITEM'; items?: GiveEntry[] } // 4.4
	| { type: 'SPAWN'; defKind?: Kind; defId?: string; quantity?: number; qualifiers?: Qualifiers }
	| { type: 'SPAWN_MONSTER'; groups?: EncounterGroup[]; showAs?: number; hideSprite?: boolean; keepOnWin?: boolean; stayOnFlee?: boolean; fleeText?: string; winFlag?: { flag: string; flagType?: FlagType } }
	| { type: 'GIVE_LOOT'; tableId?: string } // section 10
	| { type: 'REMOVE_OBJECT'; targetUid?: string }
	| { type: 'GIVE_CURRENCY'; amounts?: Partial<Record<Currency, number>>; target?: 'character' | 'party' } // section 8

interface EncounterGroup {
	defId: string // a monster def's _id
	count?: number // blank = rolled from the def's numberAppearing (a unique monster is always one)
}
```

**Set encounter (`SPAWN_MONSTER`, [Combat 7]).** A solid object with a `BUMP_INTERACT` interaction carrying this action is a **barrier**: bumping it starts combat against the groups its placement lists. The action is **always custom** (there is no non-custom form, and no checkbox): which monsters, and how many, are decided at placement. It is the static case; random encounters are separate ([Combat 12]).
- `groups` are the monster groups, each in melee range. A group's `count` is a whole number, 1 or more; blank rolls the def's `numberAppearing`.
- `showAs` is an index into `groups`: the barrier is drawn with that group's monster (sprite, else glyph) instead of its own def. Absent, or `hideSprite: true` (absent = false, never stored `false`), and it keeps its own look, which is how a surprise encounter is made.
- A **win** removes the barrier placement, unless its value sets `keepOnWin` (absent = false, never stored `false`; section 10), and records the encounter as beaten for that placement. `stayOnFlee` (absent = false, never stored `false`, owner, 2026-12-24) makes a flee **never** remove it, whatever the monsters' `removalChance`, while a win still clears it: a forced fight, as with the `SET_ENCOUNTER` object, an invisible solid barrier (draws the terrain only, 2.1) that guards what is stacked under it. A **flee** leaves it and records nothing, so bumping it again restarts the fight; the value's optional `fleeText` is shown after a flee (the monster's `removalChance` is [Combat 5]). The monsters exist only inside the fight, so nothing else is placed or removed.
- **A flag on a win** (`winFlag: { flag, flagType? }`, [Interactions 31]) is set to `true` when the fight is won, never on a flee (a `SET_FLAG` action beside the fight runs as it starts, so it can't do this). The fields are `SET_FLAG`'s (4.9). Make it `GLOBAL` for another object, zone or portal to read it: a `ZONE` flag goes in the barrier's own entry, which only the barrier reads.
- Like any custom value, every field may be blank; the game skips a `SPAWN_MONSTER` with no groups.

**Remove an object (`REMOVE_OBJECT`, owner, 2026-11-22, [Interactions 14]).** Removes **another** object placement in the same zone (`REMOVE_SELF` is the object itself): a quest giver that clears the trees blocking the way out of the starting zone once the quest item is handed over. Always custom, like `SPAWN_MONSTER`: the def says only "remove an object here", and the placement names the target by its placement **`uid`** (stable when the stack is reordered), one target per action (use the action again for more). Objects only, and only the **top** placement of a cell. The designer picks it by **clicking it on the map**, as for the starting position (a "Choose on map" button in the stack drawer closes the drawer, then reopens it on the original cell), so there is no list to scroll. The target is expected to exist: an unset or missing one is the engine's decision ([Game 5]; working assumption, the action is skipped). A target deleted later leaves a dangling `targetUid` ([Integrity 1]).

**Random encounter space (`RANDOM_ENCOUNTER`, owner, 2026-11-25, [Combat 12]).** A non-solid space, looking like the ground, with `on: WALK`. Stepping on it rolls the zone's **difficulty configuration's** `encounterChance` and, on a success, picks one monster from its pool by rarity, exactly as a `config` random encounter does (section 2.5). Combat starts with no monster placed on the cell: the monster exists only in the fight.
- **Always custom**, like `SPAWN_MONSTER`: the placement's `customValues[slot]` is `{ type: 'RANDOM_ENCOUNTER', repeatable? }` (absent = false, never stored `false`). It is per placement so one def serves both behaviours. Not repeatable: the space is removed after its one roll, whether or not anything appeared. Repeatable: it stays and rolls every time.
- **A zone set to `none` never fires it**, and the space stays. It works in a `terrain` or `config` zone, but always uses the configuration's chance and pool, never the terrain's.
- It fires **after** the step, like a terrain encounter, so a flee leaves the player standing on the space.

**Messages on a talk are custom `SHOW_DIALOG` slots** (no separate custom hint, [Interactions 14]): the success interaction carries one for its flavor text, and an unconditional `TALK` fallback after it carries the one that says what the quest wants. A blank value shows nothing; there is no default message.

Rules:

- **A custom action or condition carries no value.** `text`, or `defKind`/`defId`/`quantity`, or `itemId`/`amount`, or a give's `items`, are absent. The tools do not validate them and do not save them: checking the box in the interaction editor clears them, and the schema strips them if they arrive anyway. A custom item reference's **amount** is set on the placement too. So are its **qualifiers** (`GIVE_ITEM` and `SPAWN`, weapons and armor; 1.3): a custom action on the def carries none, and the placement's value may leave them blank (rolled on pickup).
- **A non-custom action is unchanged:** its value is required and `custom` is not stored (never `custom: false`).
- **Only some types can be custom:** the actions `SHOW_DIALOG`, `SPAWN`, `GIVE_ITEM` and `TAKE_ITEM`, and the condition `HAS_ITEM`. Every item reference gets the checkbox. A type opts in with `customizable` in the editor's action or condition registry (`lib/utils/interactions.ts`).
- **The def only says "a value goes here."** Each custom action or condition is a **slot** with a stable `slot` id, generated when it is first saved. A def stored before slots existed gets its ids on its next save.
- **The placement holds the value**, in `customValues[slot]`, set in the stack manager ([Tools: Stack 6] to [Tools: Stack 8]). The key is the slot id, not a position, so reordering the def's actions can't move a value onto the wrong slot. A deleted slot leaves an orphaned value that can be detected ([Integrity 1]).
- **Every field of a value may be blank.** A zone with empty custom values still saves (the item may not exist yet). Reporting them is zone validation ([Tools 16]).
- `type` is stored with the value, so a slot whose type changed on the def can be detected.
- **Not decided yet:** what the engine does at runtime when a custom value is still empty. That is the engine's decision, tracked in [Game 5] (the working assumption: a custom **action** is skipped; a custom **condition fails**, so the interaction doesn't run and the fallback takes over).
- **Making sure placements fill custom values in.** When a zone is saved, the zone builder validates it (including empty custom values and portals with no destination). The zone is still saved, since the designer must not lose work, but it is marked as a draft, and the game does not treat a draft zone as complete or playable until it has been validated. The shape of that state is designed in [Tools 16].

### 4.7 Feedback (engine behavior and hints)

- **Interacting with an object always tells the player something.** At minimum the object's `name` and `description` go to the game log when the player interacts with it. This is game-side behavior, not authored per interaction.
- **Looking** ([Game 37], owner, 2026-11-30): `l`, then a direction, shows `name: description` of the cell beside the party (never its own): the top thing drawn there (invisible objects are passed over), else the terrain. It costs a minute and runs no interaction.
- **When an interaction's conditions fail, the player gets a message saying what is missing.** By default the engine builds it from the conditions ("The chest requires Rusty Key"). An interaction may carry an optional `hint` that **replaces** the default, so a puzzle doesn't give its answer away ("The lock has a dragon's head on it").
- The tools only store `hint`. It is offered in the editor only when the interaction has conditions.
- **Which message is shown when nothing passes:**
  - If **one** conditional interaction applies and fails, the player sees its `hint`, else the default message. The default lists only the requirements still **missing** (a door that needs two ruby eyes, with one held, says it needs one).
  - If **several** conditional interactions fail (the same locked door can be opened with a key or a crowbar), the engine does not pick one. It shows the object's `description` and ignores their hints. The author uses the description to say what is needed, or to hint at it ("A dragon's head is carved above the lock").
  - An unconditional fallback interaction (a "locked" dialog) makes all of this moot.
- **Not designed, on purpose:** evolving flavor text (the door's text changes after one of two gems is inserted) and per-object interfaces (Wizardry 6's door and chest menus, where the player picks a method). Both are more than the current milestones need. Evolving text would probably become a kind of interaction later.

### 4.8 Searching

_Owner, 2026-11-30 ([Interactions 21]). The tools author it; the game's command is `s` ([Game 38])._

Looking only tells the player what is there (4.7). **Searching** is deliberate: the player knows or suspects there is something useful, and there may be consequences (uncovering a trap is out of scope for now). A bump is easy to make by accident, so what a container holds or hides belongs on a search.

- An object or space answers with an interaction **`on: SEARCH`**. For now it may run any action an object's interactions can.
- The command is `s`, then a direction (Space for the party's own cell), then who searches. It costs a minute. The party moves with the **arrow keys** only (owner, 2026-11-30).
- A search **chooses a character**. The dead and unconscious can't search.
- Spaces can be searched, and so can the party's own cell.
- Only the top of a cell's stack is searched (2.1). With nothing there to find, the player is told so.
- **Terrain** has no interactions, so searching it is treated as searching an empty cell ("Search what?").
- Containers that hand something over (a cask, a crate, a wine rack) do it on a search.
- A nest keeps its fight on the bump and puts its treasure on the search (section 10).

---

### 4.9 Flags

_Decided with the owner on 2026-11-30 ([Interactions 17], epic [Interactions 23]). Global flags were added on 2026-12-21 ([Interactions 30]); built in the tools and the game. In the game, global flags are kept in the saved game's `worldState.flags`. Names are provisional._

A flag is a piece of state an object remembers: a quest handed in, a chest unlocked.

- **`flagType` says where a flag lives**, not the type of its value: `ZONE` (also when absent) or `GLOBAL`. It is on `SET_FLAG` and `FLAG_SET`.
- **A global flag** belongs to the whole game: one map, flag name to value, with no object entry, so any object in any zone can set or check it. Its name is camelCase (`recruitsTrusted`) and the designer keeps it unique.
- **Each zone has its own flags**, so the same name in two zones never clashes.
- **Each placed object has one entry** in its zone's flags. A `ZONE` `SET_FLAG` or `FLAG_SET` reads and writes a **field inside that entry** (`unlocked`). So one def placed twice, in one zone or in two, keeps separate state.
- **The entry's key is the placement's `uid`**, unless the placement has a **`flagName`**. A flag name is set on the placement in the zone builder, never on the def. It must be unique within its zone; the builder and the MCP refuse a duplicate. It makes the entry easy to find later and is never required.
- **A value** is a boolean, a number or a string. `SET_FLAG` without a `value` sets `true`. Unset (or `false`) reads as not set; comparing values is [Interactions 26].
- **Runtime state**, like interaction counts (section 5). The game keeps a zone's flags with its runtime copy, so a zone left and revisited remembers them.

```ts
type FlagValue = boolean | string | number
type GlobalFlags = Record<string, FlagValue> // flag -> value
type ZoneFlags = Record<string, Record<string, FlagValue>> // entry key (flagName or uid) -> flag -> value
```

**Later, not designed** (the epic [Interactions 23]): one object setting or checking another's entry (a lever and a drawbridge), flags at other levels (party, character), namespaces, a flag editor, and comparing values.

## 5. Authored vs runtime

Zone JSON is the **initial state only**. When a game starts, the player gets a runtime copy of the zones, and that copy is what changes as the player interacts with the world. Spawns, removals, interaction counts and remaining uses live in runtime state and the save file. Zone data is never mutated.

---

## 6. Storage and cross-repo

**Collections:**

| Collection  | Holds                                                    |
| ----------- | -------------------------------------------------------- |
| `tile_defs` | Terrain defs                                             |
| `items`     | Item, weapon and armor defs (by `kind`)                  |
| `entities`  | Object and portal defs (by `kind`)                       |
| `monsters`  | Monster defs (section 1.3)                               |
| `merchants` | Merchant defs (section 24)                               |
| `zones`     | Zones                                                    |
| `sprites`   | Sprite art (section 1.2)                                 |
| `zone_specs` | Requests for a generated zone. Tools only; the game never reads them |
| `themes` | Themes: the defs that suit a kind of zone (section 2.6). Tools only |
| `races` | Races (section 15) |
| `spell_effect_types` | Spell effect types (section 16) |
| `spell_effects` | Spell effects (section 16) |
| `spells` | Spells and prayers (section 23) |
| `skills` | Character skills (section 17) |
| `traits` | Traits (section 18) |
| `ethos` | Ethos (section 19) |
| `deities` | Deities (section 20) |
| `classes` | Classes (section 21) |
| `npcs` | NPCs the designer authors in full (section 22) |
| `tags` | Tags: one document per tag, unique on `tag` (section 1.7) |
| `difficulty_configs` | Difficulty configurations: a level and per-group material tables ([Tools 25], [Tools 26]); a zone points at one by `_id` |
| `loot_tables` | Item pools and loot tables, by `kind` (section 10) |
| `events`    | Reserved, unused (kept in case reusable interaction templates are ever saved) |

`maps` is redundant with `zones` and is removed from the allow-list ([Backend 4]).

**Backend:** stays a schema-less generic store with one entry point. `GetAll` gains string equality filters, sort, and limit/offset ([Backend 2]). It knows nothing about `kind`.

**Shared types:** `frontend/src/lib/types/core.ts`, `defs.ts`, `gear.ts`, `interactions.ts`, `map.ts` and `currency.ts` (listed in `shared.ts`) are read by the game repo through a `@shared/types` path alias to `shared.ts` ([Game 10]; no shared package, on purpose), so none of them may import tools-only code or runtime values. The game resolves everything by `_id`.

---

## 7. Character inventory

_Decided with the owner on 2026-11-17 and 2026-11-19 ([Inventory 19], done). Still open, each on its own card: weapon rules ([Inventory 40]), a container's contents ([Containers 2]), merging ([Inventory 38]) and rearranging ([Inventory 39])._

Each character has their own inventory: an **ordered array of entries**, kept on the character with the rest of their sheet. There is no party pool, no grid size and no weight slot limit; the screen scrolls when there are many. Each entry is one cell and is drawn with its def's sprite, with the quantity shown on it when there is one.

```ts
interface InventoryEntry {
	uid: string // generated; identifies this entry (React key, drag and trade handle)
	itemId: string // the def's _id (an item, weapon or armor)
	quantity?: number // only when the def has a maxQuantity
	// qualifiers (material, quality, +N) come with [Inventory 13], [Inventory 14], [Inventory 17]
}
type Inventory = InventoryEntry[]
```

An entry is an **instance**, like a line item on an order: it points at a def and carries its own details. The def says what the thing is; the entry says which one this character holds.

- **Quantity** exists only on an entry whose def has a `maxQuantity`. Anything else is a single thing and has no `quantity`.
- **Merge.** Two entries merge only when they are the same def **and every qualifier is identical**: silver arrows +1 merge only with silver arrows +1. Merging fills the target up to the def's `maxQuantity` and leaves the remainder in the source entry as its own cell.
- **Drop, trade, merge and rearrange** are the first operations. Sorting and search are later.
- **Trade** is between characters in the party. Stores and NPC trade are out of scope.
- **Saving** is section 25, not built yet; the inventory is runtime state until then.
- **Weight** is computed in the game, never stored: the carried total is the entries' def weights times their quantities, and the limit is strength x 20 (`encumbrance`, `carryLimit` and `fitsInInventory` in the game's `src/utils/inventory.ts`; [Inventory 8], [Inventory 26]). Giving, trading and getting an item all run the same check.
- **Who receives and who is checked** (2026-11-19, as built): a `GIVE_ITEM` interaction pools its items and the player hands them out to party members in a give menu ([Game 17]); `HAS_ITEM` checks the character the player chooses ([Game 18]) when a command chooses one (`O`). **A command that chooses no character (talk, `T`, [Game 25]) searches the whole party** (owner, 2026-11-23): `HAS_ITEM` passes if any member carries the item, and `TAKE_ITEM` removes the first matching entry it finds, in party order then inventory order. Taking every matching item is out of scope for now.
- **Equipment** (owner, 2026-11-19, [Inventory 37]; rules in [Inventory 40] weapons, [Inventory 41] armor). An equipped piece **never leaves the inventory** (there is no paper doll, and the inventory is not a backpack the player looks into), so it still counts toward weight; unequipping only clears the mark. The inventory cell shows a **small slot icon over an equipped piece** (a hand over gloves, a chest piece over a breastplate, a helmet over a leather cap). What is equipped is a **separate equipment map on the character**, keyed by slot, pointing at inventory entries by `uid`; it is the same for weapons and armor, and the icons read it. Armor slots: one per armor `type`, except **10 ring slots** (fingers) and **2 earring slots**; one wrists slot (bracers come as a pair), one neck, one brooch, one shield. **A brooch needs a cloak worn**, and taking the cloak off unequips the brooch too. Putting a piece into a taken slot **swaps** it: the old piece is unequipped. A shield and a two-handed weapon exclude each other: equipping a shield unequips a two-handed weapon (the other hand is bare), and equipping a two-handed weapon unequips the shield and anything in the other hand. **Weapons** ([Inventory 40]): a character has two hands and holds one two-handed weapon, two one-handed weapons, or one weapon and a shield. A two-handed weapon never goes with a second weapon; what is two-handed is the def's `isTwoHanded` flag, not its type (bows and crossbows are flagged). A missile weapon (bow, crossbow, sling) needs its ammo **equipped** in the **one ammo slot**, which takes no hand (a quiver of normal arrows and a quiver of +1 arrows are different pieces); see section 28. A sling is one-handed and goes with a shield. A thrown weapon is one-handed and goes with a shield or a second weapon; dual wielded, each hand is used in melee or thrown on its own (section 28; owner, 2026-12-26). Equipping a one-handed weapon with both hands full unequips the **first equipped weapon in the inventory array** (there is no primary hand). Whether every one-handed weapon may be dual wielded may become a flag later (size). **A lit or unlit light** (section 13.4) can be held too, counting as a one-handed weapon in these rules.
- **Game-only type** (owner, 2026-11-19): `InventoryEntry` lives in the game (`src/types/player.ts`), not in the shared types. The tools never write an inventory. It may become shared if characters the tools author get their own inventory (joinable NPCs and the like), which is out of scope while there are none.

## 8. Currency

_Decided with the owner on 2026-11-27 ([Currency 1]). Names are provisional._

- **Six currencies**, lowest to highest: bronze, copper, iron, silver, gold, platinum. **Gold is the standard.**
- **Rates** live in **one conversion map in code**, not in the data and not on the items: 5 bronze = 1 copper, 5 copper = 1 iron, 2 iron = 1 silver (10 copper), 10 silver = 1 gold, 3 gold = 1 platinum.

The map (`CURRENCY_VALUES`, `lib/constants/currency.ts`; the game keeps a copy) holds each coin's value **in bronze**, the smallest, so every value is a whole number (in copper, bronze would be 0.2, and sums of decimals drift in code).

| | bronze | copper | iron | silver | gold | platinum |
| --- | --- | --- | --- | --- | --- | --- |
| in bronze | 1 | 5 | 25 | 50 | 500 | 1500 |

- **Price anchors** (a guide for designers and skills, not data): a torch 5c (1 iron), standard rations 10s (1g), a night at a high-class inn 2-3p (6-9g). No weapon anchors yet: the party can't afford one at the start.
- **Item value** (owner, 2026-12-22, [Merchants 2]; names provisional). A def's value is **one amount in one currency**, never a mix: think of a kid in the 80s with change in a pocket at the ice cream truck. This also lets currencies be regional and rare: near the starting areas the party finds mostly copper and silver, and a capital may price in something higher.
  - Carried by items, weapons and armor, **except quest items**, which can't be sold. The default is 0. Most items count as sellable; a merchant refusing some (contraband) may come later.
  - **Quality and material will change it**, by a table and a markup still to design (a diamond shield should be very expensive). Not yet.
  - **A merchant's stock is finite**, and the world should not allow absurd sums (no Diablo 4 billions). Whether a merchant also holds a limited amount of currency is open: it would matter for pickpocketing once thieving skills exist ([Merchants 3]).
  - **Built** ([Merchants 2]): `value?: { amount, currency }` on `CarriedDef`, so on items, weapons and armor (anything that can sit in a character's inventory, rations included). `amount` is a whole number, 1 or more; absent means 0. The forms have an amount and a currency select; the currency starts **blank** and the designer must choose one once there is an amount. A quest item can't have a value (the forms and the MCP refuse it).
- **No weight.** Currency never counts toward carrying capacity (weight per coin type was tried and dropped the same day).
- **Each character holds their own** currency, a `CharacterCurrency` with one whole-number field per currency, shown on the character sheet. Coins never sit in the inventory. An expansion adds a field (a tael for an Asian realm). Like `InventoryEntry`, it is game-only (section 7).

```ts
type Currency = 'bronze' | 'copper' | 'iron' | 'silver' | 'gold' | 'platinum'
type CharacterCurrency = Partial<Record<Currency, number>> // a field left out is 0
```

- **Currency items.** One item def per currency, each with its own sprite, marked **`isCurrency`** (absent = false, never stored `false`). The item's **`id` names the currency**: `GOLD` is `gold` (it is the business key, section 1.1, so renaming it breaks the link). `MUNZ`, a test item, is refurbished as one of the six. A currency item is placed, put in a container and given like any item, with a `quantity` for a pile ("50 gold"), so it needs a large `maxQuantity`; its `weight` is ignored. **Picking one up adds its quantity to the character's `CharacterCurrency`** instead of the inventory.
- **A flag, not a kind**, for now: it is one checkbox on the item form. If currency ever needs properties of its own (crafting currency, spell reagents), it becomes a subclass of item like weapons and armor. Neither system is designed.
- **`GIVE_CURRENCY` is always custom**, like `SPAWN_MONSTER`: the def only says "give currency here", and the placement's value lists one or more currencies with their amounts (`amounts`, by currency key, so the picker is the short list of six, not an item search) and who receives (`target`).
- **Who receives (`target`)** uses the same name and values as `MODIFY_ATTRIBUTE`'s: `character` (absent) or `party`. **`party` means each character receives the full amount**: 100g to the party is 100g to every character. `GIVE_ITEM` gets the same `target`, on the action and on its custom value.
- **Trade and pool.** Characters can give each other currency. Pooling gathers the whole party's currency onto one chosen character.
- **No automatic conversion.** Coins stay the type they are. Converting is done at a bank-type place, which is also where the rates are shown to the player. Not built yet.
- **Monsters** carry currency on the def (`currency`, section 1.3): `Partial<Record<Currency, RandomRoll>>`, the same dice shape as `damage` (`{ gold: { count: 1, die: 4 } }` is 1d4 gold), rolled for each monster beaten. Absent means none. **Winnings are shared** (owner, 2026-11-27): each currency is totalled over the monsters beaten, divided by the number of living party members (a dead character gets no share and isn't counted), and each share is **rounded up**; every living member gets the share, and the total shown is the share times those members (150 silver among 4 is 38 each, shown as 152).
- **Loot tables** are section 10. **Not designed yet:** banks, stores and prices in the game.

## 9. Moving things

_Decided with the owner on 2026-11-28 ([Game 30]). Built: the fields ([Tools 31]), the sandbox content ([Tools 32]) and the game's command ([Game 31]). Names are provisional._

The party can **push** items and some objects around the map, such as a carpet, a chair, a bed, or a container that is an object.

**Fields on an object def** (spaces included; portals and monsters never move):

| Field         | Type     | Notes                                                                                  |
| ------------- | -------- | -------------------------------------------------------------------------------------- |
| `isMoveable`  | boolean? | It can be pushed. Absent = false, never stored `false`. A wall or fireplace lacks it.   |
| `isStackable` | boolean? | Other things may be pushed on top of it (a table, a bed, a carpet). Absent = false, never stored `false`. Unrelated to an item's old `stackable` flag. |
| `weight`      | number?  | Same scale and name as an item's. Required when `isMoveable`.                           |

Items need no flag: every item can be moved.

**The command** (`M` on the map):

1. The player selects a cell by direction, with Space for the party's own cell. No party member is chosen.
2. The thing selected is the **top visible** placement of that cell's stack: invisible objects are passed over, so a hidden one is never the reason for a refusal. Nothing there: "Move what?"
3. A thing that can't move shows "Can't move!". One too heavy for the party shows "Too heavy!".
4. The player gives one more direction, and the thing is pushed one cell that way. **Push only, no pulling:** it can never go onto the party's cell.
5. A destination that can't take it shows "Can't move!".

**Strength** applies to items and objects alike (a coffin may be an item and very heavy). The limit is every living party member's carry limit (strength x 20) added together. What they already carry doesn't lower it. The thing's weight is its def's `weight`, times its `quantity` for a pile, plus everything in its `contents`, nested contents included. Over the limit is too heavy.

**Destination.** The same rules for items and objects:

- Inside the zone, on walkable terrain, with no monster or portal.
- An empty cell, or on top of items, is fine.
- **Every** object in the destination stack must be `isStackable`: a chest can go on a table or a bed, not on a wall or into a fireplace, and an item lying on a wall doesn't change that.
- **Invisible objects don't count** (`isInvisible`): they never stop a move. The moved thing then lies on top, so by the top-of-stack rule (2.1) the hidden one can't fire while covered. That is intended (owner, 2026-11-28): covering a recurring trap is a way to stop anyone stepping on it again, and the player deals with the consequences of covering a trigger rather than being refused for a reason they can't see.

Only the top placement moves; what was beneath it stays and is uncovered. The placement keeps its `uid`, `contents` and other values. A move triggers no interaction, so a trapped or locked container can be moved without springing it. Moved things stay moved in runtime state (section 5).

Pushing a thing off a stack, or covering one, is the only effect. Merging item piles at the destination is not designed.

## 10. Loot

_Decided with the owner on 2026-11-28 ([Currency 14]). Built in the tools: pools and tables ([Currency 15]), a monster's table, `GIVE_LOOT` and `qualityWeights` ([Currency 16]). Beaten encounters, both repos ([Currency 17]): a kept barrier never wanders off after a flee (its `removalChance` isn't rolled), since the monsters are at home. The game's rolls ([Currency 18]): loot tables are in the shared types (`loot.ts`). Names are provisional._

**Principles.** Loot fits its source (a goblin carries a short sword, scraps of armor and a few coins; a rat carries nothing). Not every encounter drops anything. No noise: no heaps of worthless drops. Loot isn't only magic: better quality and materials are loot too, and early on gear to sell matters. The card holds the owner's survey of other games (AD&D, Wizardry 6, Might and Magic 2, Baldur's Gate 2, and what not to do from Diablo).

**Two kinds of document**, both in `loot_tables`, told apart by `kind`:

```ts
// A named, weighted list: "Magic items" (potions common, a relic at 1).
interface ItemPool {
	id: string
	name: string
	kind: 'pool'
	entries: {
		weight: number // whole number, 1 or more; its odds are weight / total
		itemId?: string // an item, weapon or armor; exactly one of itemId and poolId
		poolId?: string // another pool: "any weapon" is one entry
		amount?: { min: number; max: number } // any item (a merchant's stock, a drop); absent = 1
		qualifiers?: Qualifiers // weapons and armor; blank = rolled (below)
	}[]
}

// What a source drops: coins, and draws from pools.
interface LootTable {
	id: string
	name: string
	kind: 'loot'
	currency?: Partial<Record<Currency, RandomRoll & { chance?: number }>> // dice, as on a monster; chance absent = always
	draws?: {
		poolId: string
		chance?: number // whole-number percentage; absent = always
		count: { min: number; max: number } // how many picks, inclusive
	}[]
}
```

- **A pool may list pools**, so a lich's table can draw from "Magic items", which itself lists "Scrolls" and "Staves". A pool can't contain itself at any depth (the tools refuse a loop).
- **Counts are a min and a max**, not dice: a stone giant's lair is "Minor magic, 4-8" and "Major magic, 2-3". A goblin lair is "Magic items, 30%, 1-1".
- **Several draws on one table** give AD&D's "more than one letter": a dragon's hoard is coins plus several draws.
- **Quality and material** of a weapon or armor that comes up are rolled from the zone's difficulty configuration, unless the entry sets them. The configuration's materials already exist; it gains an optional **`qualityWeights`** (`Partial<Record<Quality, number>>`), so a deadly area gives better-made gear: a whole-number weight per quality, 0 or more, odds weight / total. Once any is set, a quality left out is never rolled. Without it, the game's standard odds apply, as today (normal 50%, poor and good 15% each, shoddy and superior 10% each). The weights apply to every weapon or armor the zone rolls a quality for, not only loot: a give or placement left blank too, like the materials.
- **Jewelry** is armor (ring, neck, earring, brooch) listed in pools like any item. **Gems** are future items, high value to sell and later a crafting material. Magic items, scrolls and potions are future items too; pools for them are added when they exist.

**Individual treasure.** A monster def may name a loot table (`lootTableId`). It is rolled **for each monster beaten**, when the fight is won, and what comes up goes into the give menu after the fight. The monster's own `currency` stays and is shared as section 8 says. Monsters don't use gear yet; this prepares for it (a hobgoblin archer's long bow).

**Lair treasure.** A **give-loot** action (`GIVE_LOOT`, always custom, like `SPAWN_MONSTER`): the placement's value names the table (`{ type: 'GIVE_LOOT', tableId? }`). It rolls when its interaction runs, and everything goes into the give menu, coins included (coin items go to currency there).

**Beaten encounters.** A set encounter can stay after its win and remember it:

- The `SPAWN_MONSTER` value's `keepOnWin` keeps the object (the nest) instead of removing it.
- A win records that placement's encounter as **beaten** (runtime state per placement `uid`, like interaction counts). A flee records nothing.
- The condition `ENCOUNTER_BEATEN` (and `NOT` around it) reads it for the placement it is on. They carry no name, so two nests from one def never share it (unlike a flag, [Interactions 17]).
- `fleeText` is shown after a flee, so the player knows the monsters are still there.

**Worked example: a rat's nest.** One object, the barrier, with four interactions. For each trigger, the first whose conditions pass runs:

| `on`            | Conditions                       | What happens |
| --------------- | -------------------------------- | ------------ |
| `BUMP_INTERACT` | `NOT ENCOUNTER_BEATEN`           | "You've disturbed a giant nest of rats!", then the encounter (`keepOnWin`, `fleeText`: "You've fled from the rats, who bare their teeth at you, daring you to trespass on their home.") |
| `BUMP_INTERACT` | none                             | "The nest is quiet now." |
| `SEARCH`        | `ENCOUNTER_BEATEN`, `limit: 1`   | "The nest is now empty but you found something shiny inside!", then give loot |
| `SEARCH`        | `ENCOUNTER_BEATEN`               | "The nest is empty." |

Fleeing leaves it unbeaten, so the rats must be defeated before the nest can be searched: until then both searches fail, and the player sees the nest's description (4.7). The placement needs `keepOnWin`, or a win leaves nothing to search.

**First content.** Pools of what exists: poor jewelry (a copper or iron ring, the old necklace) and weapons of better quality, such as the short sword under the goblin boss.

**Not decided:** farming (procedural dungeons are a later aim, [Procgen 1]), loot that restocks, and selling.

## 11. Time

_Decided with the owner on 2026-11-28 ([Time 2], epic [Time 1]). Names are provisional._

The game is time based: there is a set time before the end game, so time is a resource the party spends. The deadline itself is far off and not designed; this section is only the clock.

- **One action is 1 minute.** A move is the model, and every other action on the map costs the same: get, open, talk, move an object, search and so on. A refused action (bumping a wall) costs a minute too. It is the same on every terrain: `moveCost` doesn't change it.
- **A day is 24 hours; a year is 365 days.**
- **A new game starts on day 1**, at the start of the day.
- **Free:** entering a portal or crossing into another zone costs no time.
- **A combat round is 1 minute**, as in AD&D, so a longer fight takes longer (owner, 2026-11-28, [Time 4]). It is on top of the minute for the step or bump that started the fight. Fleeing costs nothing (today the party can only flee before the first round), and neither does handing out loot afterwards. Built in the game ([Time 14]).
- **A rest is 8 hours**, as a standard ([Time 5]).
- **The player sees the time as a day count**, in a section above the event log, as in The Magic Candle. More (hours, a date) can go there later ([Time 3]).
- **Runtime state**, like the inventory (section 7): the clock is the game's, never zone data, and saving it is section 25.

### 11.1 Resting

_Decided with the owner on 2026-11-28 ([Time 5]). Healing and food decided the same day ([Time 8]). Built: the zone and bed flags ([Time 6]) and the game's `R` with healing ([Time 7]). Interruptions decided too ([Time 9]) and built ([Time 13]). Food: the tools mark it ([Time 11]) and the game uses it up ([Time 12])._

The party rests with **`R`** on the map. A rest takes 8 hours on the clock.

**Where.** The party may rest if the zone allows it **or** it is standing on a restable bed. Anywhere else, `R` is refused with a message.

| Field        | On                | Type     | Notes                                                                                             |
| ------------ | ----------------- | -------- | ------------------------------------------------------------------------------------------------- |
| `canRest`    | zone (and spec)   | boolean? | **Absent = true.** Only `false` is stored, so the designer has to say when a zone disallows rest. |
| `isRestable` | object def        | boolean? | A bed the party can rest in. Absent = false, never stored `false`.                                |

- `canRest` is the exception to the usual flag rule (absent = false), because most zones allow resting: outdoor zones do, towns don't.
- **A restable bed works even in a zone that disallows rest.** The party rests **on the bed's cell**, so a bed is a space (`isSolid: false`).
- **The bed must be clear.** With anything lying on top of it, it doesn't count until that is moved off (`M`, or `G` for an item), so only the zone's own rule applies. Invisible objects don't count, as when moving things (section 9).
- **A decorative bed is a separate def** without the flag. The flag is on the def, not the placement.
- A bed is not used with (u)se: resting on one is the same `R` as anywhere else.
- **Random encounters can interrupt a rest** away from a bed (below).
- **Later:** inns (a store, not designed), a rest flag on terrain, being thrown out of someone else's bed (needs NPCs with schedules), and a sprite of the party asleep.

**Healing** (owner, 2026-11-28, [Time 8]).

- A rest restores every living character to **full hp**, for now. This will change: resting will probably scale with hp or level, but the calculation isn't designed.
- **Spell points recover too**: every living character gets all of them back ([Spells 4], built). An interrupted rest restores none.
- **The dead get nothing** until they are raised or resurrected.
- An unconscious character gets 1 hp instead and comes round (section 12).

**Food** (owner, 2026-11-28; [Time 11], [Time 12]).

- **Food only matters away from a bed.** A bed means a proper establishment, where the party gets fed.
- Resting anywhere else (camping outdoors, or in a dungeon) **uses up one food item per rest, for the whole party**.
- **Without food the party can't rest** there: only a bed (or, later, an inn) needs none.
- An item is marked as food with **`isFood`** (`ItemDef` only; absent = false, never stored `false`).
- **Drinks are not food** (ale, wine). Drinking will be something else, with its own effects (such as an inebriated debuff); not designed.
- The player **picks** it from a list of the food in the whole party's inventory (dead members' packs included), so the food chosen can later affect how well the party rests. Cancelling costs no time.
- **Food quality** is out of scope for now. Inn quality and other factors come later too.
- The food is used **when the rest starts**. If the rest is interrupted, it is lost for good.

**Interruptions** (owner, 2026-11-28, [Time 9]).

- **A bed is safe:** a rest on a restable bed is never interrupted, whatever the zone's encounters. A covered bed doesn't count as a bed, here as elsewhere.
- Anywhere else, the rest uses the **zone's random encounter setting** (section 2.5): `terrain` rolls the `encounterRate` of the terrain the party is on, `config` the difficulty configuration's `encounterChance`, and `none` never rolls. Nothing else changes the chance.
- It is rolled **once per hour**, for each of the 8 hours. As on a step, a zone that can't produce an encounter produces none.
- On a success the rest ends there: **only the hours up to then pass** (an encounter in hour 3 means 3 hours) and the fight starts.
- So there is **at most one encounter per rest**.
- **No healing.** The rest doesn't resume after the fight, won or fled: the player presses `R` again, using more food.
- The characters may start that fight **asleep** (section 12).

---

## 12. Statuses

_Decided with the owner on 2026-11-29 ([Status 1], epic [Status 2]). Built in the game ([Status 3]). Names are provisional._

A status is a condition on a character. They are **runtime state** in the game, never authored data. Monsters don't fall asleep or unconscious.

| Status        | Cause                                  | Ends                                                               | Fight XP | Fight coins |
| ------------- | -------------------------------------- | ------------------------------------------------------------------ | -------- | ----------- |
| `asleep`      | An interrupted rest (11.1)             | A re-roll, a hit, the end of the encounter, a full rest            | yes      | yes         |
| `unconscious` | An attack that would take them to 0 hp | Healing, a full rest (to 1 hp). Later, a spell. Never on their own | yes      | no          |
| `dead`        | 0 hp                                   | Raising or resurrection (not built)                                | no       | no          |

**Incapacitated** means dead or unconscious. An incapacitated character can't open things, but **can still get and take items** (from the map or the give menu), so that something usable on them can sit in their own pack (an Ankh of Life, a healing potion) without being passed around. Using items while incapacitated is not designed ([Status 4]).

### 12.1 The awaken chance

A percentage by **speed**, with the same steps as the game's `SCORE_BONUS` table (speed also drives initiative). The numbers are starting guesses.

| Speed  | 1-3 | 4-6 | 7-11 | 12-14 | 15-16 | 17 | 18+ |
| ------ | --- | --- | ---- | ----- | ----- | -- | --- |
| Chance | 40  | 50  | 60   | 70    | 80    | 90 | 100 |

It is used twice: to **wake up**, and to **fall unconscious instead of dying**. Higher is better in both.

Speed was picked over dexterity, which a later alertness skill may use, and constitution, wanted for something like being inebriated.

### 12.2 Asleep

- When a rest is interrupted, each living, conscious character rolls the awaken chance; those who fail stay asleep.
- A sleeper takes no turn, and rolls again at the start of each later round.
- A sleeper **can be targeted**, and the attack does **maximum damage** (every die at its highest, plus any bonuses). The target's defense still applies.
- **A hit wakes them.** They act from the next round.
- **Everyone asleep wakes when the encounter ends**, won or fled.
- A full rest wakes them and gives the normal benefits.
- **Awaken** (a prayer, [Spells 7]) wakes every sleeper in the party, on the map or in a fight. Later: other ways to wake them (item, skill).

**This is natural sleep** (owner, 2026-12-27): what a camp ambush causes. The rules above, waking at the end of the encounter included, are about it only.

**Magic sleep is different and not designed** (it needs a Sleep spell, [Spells 11]; out of milestone 5, as there are no mages):

- It is resisted by traits (an elf's or half-elf's) and a character's natural resistance. Some monsters may be immune.
- It has a **power level** and a **duration**, so a sleeper may stay asleep after the fight.
- A strong one may resist Awaken, so the level Awaken is cast at will count against the sleep's. That is why Awaken asks for a level now, although nothing compares it yet.

### 12.3 Unconscious

- When an **attack** would take a character to 0 hp or less, they roll the awaken chance: success leaves them unconscious at 0 hp, failure kills them. Other damage kills as before.
- An unconscious character takes no turn, adds no strength to a push and gets no share of a fight's coins.
- They **can be targeted**, at maximum damage, and **any hit kills them**.
- **Any healing** removes the status. A full rest restores 1 hp and removes it.
- The end of an encounter doesn't remove it.
- Later: other things may knock a character out (such as a special mace).

### 12.4 The party

- **Game over** when every member is dead or unconscious. A party that is all asleep fights on.
- A party with sleepers or unconscious members **can flee**; nothing happens to them.

## 13. Light and darkness

_Decided with the owner on 2026-11-29 ([Game 29]). Built: `isDark` and `blocksView` ([Tools 33], [Game 34]), and fixed lights ([Tools 34], [Game 35]). Carried lights: tools [Interactions 20], game [Game 36]. Names are provisional._

Darkness is **only in the game**: the tools never darken a zone the designer is working on. Plain darkness affects only what is drawn. Special monsters or kinds of darkness may come later.

| Where                   | Field         | Type                                                           | Notes                                   |
| ----------------------- | ------------- | -------------------------------------------------------------- | --------------------------------------- |
| zone (and spec)         | `isDark`      | `boolean?`                                                     | Underground, or indoors with no lights. |
| terrain and object defs | `blocksView`  | `boolean?`                                                     | Blocks sight and light.                 |
| object def              | `light`       | `{ radius: number }?`                                          | A fixed light.                          |
| item def (`item` only)  | `light`       | `{ radius: number; minutes: number; isRefillable?: boolean }?` | A carried light.                        |
| item def (`item` only)  | `litSpriteId` | `string?`                                                      | The sprite while it is lit.             |

Flags are absent = false and never stored `false`.

### 13.1 What the party sees

- A light is a **square**: radius `n` covers `2n + 1` cells each way.
- With no light the radius is **1** (3x3). An average **torch is 3**, an average **lantern 4**. The radius is the total, not an addition to the base.
- Several lights don't add up; the strongest counts.
- In a dark zone, cells outside the light are **hidden**. Nothing is remembered, and there is no mini map (maybe if zones grow to something like 32x32).
- **The edge of the light is hazy** (owner, 2026-11-29), as in Ultima 6: the ring of cells just past the light is **hinted**. The half of a cell facing the lit cell beside it is dithered (every other pixel black), the rest is black, and a cell touching the light only at a corner shows that quarter. Only cells the party has a line of sight to are hinted, so nothing shows through a wall, and a hinted cell gives no name. Lit zones have no haze.
- Outdoor darkness waits for night, which isn't designed.

### 13.2 Sight

- `blocksView` marks **tall solid things**: walls, bookshelves, trees, waterfalls, mountains. A cell blocks if its terrain does, or anything in its stack.
- A cell that blocks is **itself seen**; what is behind it isn't.
- It applies **in lit zones too**, and light doesn't pass through it.

**A spell's light** (23, [Spells 8]) counts too, with no hand or bearer needed; as with the others, only the strongest counts.

### 13.3 Fixed lights

- An object def with `light` gives light (fireplaces, cauldrons). There is no separate flag, so a flag and a radius can't disagree. It never runs out.
- In a dark zone a fixed light is seen only if **its radius reaches the party**: the party is within it with nothing blocking the way. Then the light and the cells it lights are seen, where line of sight allows. The party's own light doesn't stretch that reach: a fireplace lighting 6 cells isn't seen from 14 away.
- A light on a cell that blocks view (a fireplace set into a wall) **lights the whole room in front of it** (owner, 2026-11-29): it also shines from the open cells beside it, so the wall on either side doesn't shade the room. Its square stays centred on the light.

### 13.4 Carried lights

- A light is **lit by using** an item (section 14). Lighting needs no free hand.
- Being lit, and the minutes left, are **runtime state** on the inventory entry. A lit light can be traded, and keeps its state.
- It **shines only while held in a hand** by a character who isn't incapacitated, so otherwise it has to be traded to someone who can hold it. It takes one hand: with a weapon or a shield, never with a two-handed weapon.
- It **burns every minute** of game time, fights and rests included, holding its full radius until the time runs out. It **can't be put out**.
- Burnt out, a light that isn't refillable (a torch) is **removed**; a refillable one (a lantern) is left empty.
- A lit light that is **dropped is gone**.
- Average ones: torch `{ radius: 3, minutes: 30 }`, lantern `{ radius: 4, minutes: 60, isRefillable: true }`. Better ones may come later.
- **Torches pile** (`maxQuantity` 10; owner, 2026-11-29), since the party goes through many. Lighting one splits it from the pile, and a lit one is never topped up. A torch still has no `numberOfUses`.
- **Holding:** a light takes a hand like a one-handed weapon (section 7). Equipping from a pile takes one torch, and the rest stay stowed. An **unlit** one that leaves the hand rejoins its pile (owner, 2026-11-29).

## 14. Using items

_Decided with the owner on 2026-11-29 ([Interactions 19], [Game 29]). Built in the tools ([Interactions 20]) and the game ([Game 33]). Names are provisional. Using objects on the map is 14.1._

- A character **(u)ses** an item in their own pack, from the character sheet.
- An item is usable when its def has an interaction **`on: USE`** in `interactions`. The shape is an object's (section 4), with optional conditions and one or more actions; the trigger isn't something the designer picks. The actions are only those below: **no `TAKE_ITEM`** (owner, 2026-11-29). The only condition is `HAS_ITEM` (never custom), which reads **the user's own pack**.
- Only a character who isn't incapacitated can use an item ([Status 4] may change that).
- Using costs **a minute**.
- **In a fight** items will be usable too, through a combat option that is its own later work ([Combat 28]).

| Action                        | What it does                                                                                                                                          | First item |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- |
| `LIGHT` (new)                 | Lights the item being used, from its `light`.                                                                                                         | Torch      |
| `REFILL_LIGHT` (new)          | The player picks a refillable light in the same pack; it is lit with its full minutes. On a lit one the time goes back to the maximum, never past it. | Oil flask  |
| `MODIFY_ATTRIBUTE` (existing) | The player picks who. Starter bandages are `hp` +8.                                                                                                   | Bandage    |

- **Backing out** of picking a light or a character uses nothing.
- **Bandages** work on anyone injured. They bring an unconscious character round, do nothing for the dead, and aren't used up on someone at full hp.
- **Using up** is `numberOfUses`: oil and bandages have 1, so each use takes one from the pile. A torch has none: it goes when it burns out.
- **Later:** a first aid skill that increases bandage healing and may need better materials.
- **Charges** (owner, 2026-11-30; not built). A wand's charges work like the oil and the torch: each use spends one of its `numberOfUses`, and when they run out the item disappears or is left unusable (as a burnt-out lantern is left empty). What a use does is the item's own action, run by the use; the wand's spell action isn't designed.

### 14.1 Using objects on the map

_Decided with the owner on 2026-11-30 ([Interactions 19]). Tools: [Interactions 22]. Game: [Game 32]. Names are provisional._

Using is **mechanical**, often with an item: a key turned in a lock, a hoe taken to a wheat field, a lever pulled. It is not bumping (knocking into something, repeated freely), searching (finding what a container holds, 4.8) or opening.

- An object answers with an interaction **`on: USE`**, which may run any object action. **Any object can be used, spaces included**, but only beside the party: there is no own-cell use.
- **The command** is `u`, then a direction, then the character who uses it. With no use interaction there: "Use what?". The dead and unconscious can't use. It costs a minute.
- **An item on the object.** When the object's use interactions have `HAS_ITEM` conditions, the character then **picks one item from their own pack**, and `HAS_ITEM` checks the item picked (not the whole pack). If no use interaction passes with it: **"Cannot use item on this!"**. Backing out of the pick uses nothing. Whether the item is used up is the interaction's own `TAKE_ITEM`; without one it stays (a hoe).
- **One item per use.** Something that needs two (the ruby eyes of an idol) is used once per item, and the object remembers each with its own flags (4.9). The designer writes what is still missing as dialog: an interaction for "the right eye" with `NOT FLAG_SET right_eye` sets the flag and says "The right eye is now in place, but the left eye socket is still empty."
- **Portals** are spaces, but nothing locked uses one for now. A locked door would be an object placed over the portal that removes itself once used with its key, or later a condition on the portal's own interactions (a password gate). Not designed further until a zone needs it.
- **Not designed:** picking a lock (a thief's skill, waiting for classes) and a reusable "locked" condition. Locks use a flag (`unlocked`) until locked things are common.

**Worked example: a wheat field.** A space. Used with a hoe, it gives wheat and becomes a plowed field:

| `on`  | Conditions     | Limit | What happens                                                          |
| ----- | -------------- | ----- | --------------------------------------------------------------------- |
| `USE` | `HAS_ITEM` hoe | 1     | gives `WHEAT` (an item, not food), switches to its second look (14.2) |

**Worked example: a locked chest.**

| `on`   | Conditions          | Limit | What happens                                                                 |
| ------ | ------------------- | ----- | ---------------------------------------------------------------------------- |
| `USE`  | `HAS_ITEM` key      | 1     | takes the key, sets `unlocked`, switches to its second look, "The lock clicks open." |
| `OPEN` | `FLAG_SET unlocked` |       | gives what it holds, then removes itself                                     |
| `OPEN` | none                |       | "It's locked!"                                                               |

The chest goes once opened: there is no permanent container yet that the party could use as a stash (owner, 2026-11-30). If one is made, it stays and says it is empty.

### 14.2 An object's second look

_Owner, 2026-11-30 ([Interactions 19])._ An object can change once a condition is met: a field is plowed, a chest is unlocked. Rather than a second definition, the definition carries **one alternate look**, and an action switches a placement to it.

```ts
interface AltLook {
	name?: string
	description?: string
	spriteId?: string
	isSolid?: boolean
	blocksView?: boolean
	light?: { radius: number }
}
// on an object def: altLook?: AltLook
// the action: { type: 'SWITCH_LOOK' }
```

- **Two looks only**: the definition's own and its alternate. A field left out of `altLook` keeps the definition's value. No glyph: sprites have replaced them.
- **`SWITCH_LOOK`** switches this placement. It is combined with flags: the interaction's conditions check what is needed, and its actions set the flag and switch the look. It is **one way** for now; switching back waits for a real case.
- **Runtime state per placement**, kept with the zone's copy like its flags (4.9). Zone data is never changed.
- **On the definition only.** A placement overriding the look waits for a real need.
- **Later:** changing a zone's own properties the same way (stealing in a bank turns the town hostile, reset when the party leaves and returns).

## 15. Races

_Decided with the owner on 2026-12-02 ([Races 2], epic [Races 1]). Built in the tools ([Races 6]); the game's side is not ([Races 7]). Names are provisional, and races are a living document: numbers change and races are added._

Races live in the database (a `races` collection), authored in the tools.

```ts
interface Race {
	id: string
	name: string
	description: string
	tags?: string[] // the shared list (1.7), hidden from the player
	attributes?: Partial<Record<Attribute, RaceAttribute>> // left out = the standard
	startingAge: { min: number; max: number } // [Races 4]
	traitIds?: string[] // traits' _ids (18), [Races 8]
	skillIds?: string[] // skills' _ids (17), known from the start
}

interface RaceAttribute {
	base?: number // absent = 10
	min?: number // creation only; absent = 3
	max?: number // creation only; absent = 18
}
```

- **Nothing is rolled** in creation. Each attribute starts at the race's `base`; the player spends points, and lowering an attribute gives points back.
- **`min` and `max` apply at creation only.** A character can go past them later. Below 1 in any attribute kills the character.
- **The standard (10, 3 to 18)** covers anything left out, so a new attribute (luck, willpower) needs no change to stored races. The list of attributes stays in code.
- **Human and half-elf** are the standard. **Halfling:** strength 6 (2 to 17), dexterity 14 (3 to 19), speed 13 (3 to 20), wisdom 10 (2 to 17). A race may total more than a human; it is balanced elsewhere.
- **Traits** are what the race is born with: the half-elf's infravision and resistance to sleep and charm.
- **Starting skills** are guaranteed, and beat whatever an ethos prohibits: a half-elf cleric keeps the bow and sword (19).
- **Not designed:** how infravision works in the game ([Races 3]), races with their own deities or ethos, equipment limits (a halfling with two-handed weapons), aging, and any ceiling on attributes.

## 16. Spell effects

_Owner, 2026-12-18 ([Spell Effects 2], epic [Spell Effects 1]). Built in the tools; the game's side is not ([Spell Effects 3]). Names are provisional, and the model is deliberately simple to start._

A spell effect is a version of an action (section 4): it says what something does. It is **not a spell**. Traits, skills and items are meant to use effects too, and a class is pieced together from its traits, ethos and skills.

**Two levels, each its own collection:**

```ts
// `spell_effect_types`: one kind of thing an effect can do.
interface SpellEffectType {
	id: string
	name: string
	description: string
	tags?: string[] // the shared list (1.7): fire, dot, elemental, damage
}

// `spell_effects`: a fireball, a frostfire bolt.
interface SpellEffect {
	id: string
	name: string
	description: string
	tags?: string[] // its own, on top of its types' tags
	typeIds: string[] // spell effect types' _ids, at least one
	target?: 'character' | 'party' | 'monster' | 'monsterGroup' | 'allMonsters'
}
```

- **An effect may combine types:** a frostfire bolt is fire and ice.
- **The type says what, the effect says who.** Fire damage is a type; a fireball applies it to several monsters, or to the party. `target` is optional (conjuring an item has none). A spell's own `target` replaces it (23).
- **Kinds of type so far** (the owner's examples, not a list in code): damage and healing, adding or removing a buff or debuff, conjuration (give an item, summon a creature), movement (teleport).
- **Numbers live on the spell** (23): an effect doesn't scale; the spell sets its amount by the caster's level.

## 17. Character skills

_Owner, 2026-12-18 ([Character Skills 2], epic [Character Skills 1]). Built in the tools; the game doesn't use them yet. Names are provisional._

Something a character learns, such as fighting with swords. A class is pieced together from skills, traits and ethos. **Only weapon skills are authored so far**, since the first class trainer is a fighter.

```ts
interface Skill {
	id: string // SWORDS
	name: string
	description: string
	tags?: string[] // the shared list (1.7)
	category: 'weapons' | 'academic' | 'spiritual' | 'sleightOfHand' // 21.3
	weaponTypes?: WeaponType[] // the weapons it covers (1.3): `weapons` only, at least one (17.1)
	value?: { amount: number; currency: Currency } // base price (24.5), as an item's (8)
}
```

- **`category`** ([Classes 18]) says which skill points raise it (21.3). Required; the list is in code (`SKILL_CATEGORY_LABELS`, `lib/constants/skill.ts`).
- **A skill covers weapon types, not single weapons:** a swords skill covers every weapon whose `type` is `sword`. It may cover several (bows and crossbows).
- **`value` is its base price** ([Trainers 14], owner, 2026-12-28), set skill by skill; absent = none. A trainer's `priceAdjustment` raises or lowers it (24.5). The first weapon skills are about 10-15 gp.
- **Not in the model yet:** mastery and upgrades, improving with use, and skills that aren't about weapons (designed in 17.1). What a weapon skill does in combat is section 29.

### 17.1 Non-weapon skills

_Decided with the owner on 2026-12-31 ([Character Skills 6]). Built in the tools: authoring the skills ([Character Skills 12]) and the check ([Character Skills 13]), and rolling it in the game ([Character Skills 14]). Names and numbers are provisional._

A skill that isn't about a weapon (lock picking, finding traps) is resolved by a **check**. Thief abilities are ordinary skills, so any class can have them (stealth for a ranger).

- **The roll:** 1d8 per skill level, added up. The check succeeds if the total reaches the **difficulty**, a number. There are no base dice. The d8 is a first guess, to be tuned by playing.
- **Some cases need no roll:** having the skill may be enough.
- **The difficulty is on the thing being checked:** on its definition when it is generic, or on its placement (a particular trap).
- **Bonuses are flat**, never dice. The attribute tied to the skill's category (21.3) adds the shared -2 to +4 bonus ([Character Skills 10]), and a race may add its own ([Character Skills 11]).
- **Skills are passive.** There is no command for using one: a thing or a situation asks for the check. A lock asks for lock picking, a forge would ask for blacksmithing, and each step across a lake would ask for swimming. **Stealth is the exception:** it is activated, in combat or in special circumstances.
- **Who checks:** the character the player chose for the command (search, use). When the whole party is affected (swimming), each character rolls separately.
- **What the player reads** (owner, 2026-12-31): "Lock Picking succeeds! (11 vs 8)" or "fails!", with no numbers when there is no target number. Without the skill, when nothing else runs: "You can't do that without Lock Picking!", in place of the hint or description.
- **Without the skill** a character can't try, except in very special circumstances: a strong fighter breaking a lock open, which would set off a trap on it.
- **In the data** (working assumption): `weaponTypes` is required for the `weapons` category and left out for the others. Nothing else is added to the skill.

**Setting difficulties** (owner, 2026-12-31). Early numbers are low, with a good chance of success where it makes sense, and the harder ones come in slowly. Wizardry 6 is what to avoid: too few locks and traps to practice on, many of them early, and never enough points to keep up.

**Asking for a check** (owner, 2026-12-31, [Character Skills 13]):

```ts
// a condition
{ type: 'SKILL_CHECK'; skillId: string; targetNumber?: number } // or custom: true
// on the interaction
failActions?: Action[]
// a placement's value, when custom; the skill stays on the definition
{ type: 'SKILL_CHECK'; targetNumber?: number }
```

- A check is a **condition** on an interaction, naming a skill, with an **optional target number**. With a number, the character rolls against it. Left blank, having the skill is enough.
- The interaction gets a second list of **failure actions**. They run only when every other condition passes and the roll fails, and nothing falls through to the next interaction. A character without the skill doesn't pass the condition, so the row is skipped as usual.
- **Search and use** come first, checked by the chosen character. A check for the whole party (swimming across a square) comes later, and walking over a space may want a yes/no kind of check.
- Working assumption: one check per interaction, not inside `NOT` or `ANY`, so it is clear which roll failed.

**Traps.** A trap is **used up** once it goes off. On a failed disarm, a second roll with the **same skill** may keep it from going off, probably against a separate disaster target number set on the thing. The details are left to [Interactions 32]; until then, the failure actions simply run.

**Doors and chests** will get an interface of their own, since their mechanisms can be complex ([Interactions 32]). Until then they are ordinary interactions.

**Worked example: a trapped, locked chest.** It has the flags `trapFound`, `trapGone` and `unlocked`, and each trigger runs the first row that passes.

| `on` | Conditions | On success | On failure |
| --- | --- | --- | --- |
| `SEARCH` | not `trapFound`, check find traps | set `trapFound`, "You spot a needle trap." | "You find nothing." |
| `SEARCH` | `trapFound`, not `trapGone`, check disarm | set `trapGone`, "Disarmed." | the trap fires, set `trapGone` |
| `USE` | not `trapGone`, check lock picking | the trap fires, set `trapGone` and `unlocked` | the trap fires, set `trapGone` |
| `USE` | `trapGone`, not `unlocked`, check lock picking | set `unlocked`, "Click." | "The lock holds." |
| `OPEN` | `unlocked` | give the contents, remove the chest | |
| `OPEN` | none | "It's locked." | |

Picking before the trap is gone sets it off either way; the roll only decides whether the lock opens.

**Not decided:** what a failure costs and whether it can be retried ([Character Skills 9]), and which skills a thief has ([Character Skills 7]).

## 18. Traits

_From the owner's Milestone 5 vision, 2026-12-18; the fields are a first version, 2026-12-19 ([Traits 2], epic [Traits 1]). Built in the tools; the game doesn't use them yet. Names are provisional._

An inherent quality that a race, a class or something else gives a character: infravision, an elf's resistance to sleep. It is **not a skill**: it can't be trained or leveled.

```ts
interface Trait {
	id: string // INFRAVISION
	name: string
	description: string
	tags?: string[] // the shared list (1.7)
	isActive?: boolean // the player triggers it; absent = passive, never stored `false`
	effectIds?: string[] // spell effects' _ids (16)
	prohibitedTags?: string[] // tags (1.7)
}
```

- **A trait does its work through spell effects.** It may have none (one that only prohibits things).
- **It may be negative:** a drow's sensitivity to sunlight. There is no flag for it; the effects say so.
- **`prohibitedTags`** names tags whose things are off limits to the character (`edged`). An ethos has it too (19), with the same name; using both will show where it belongs.
- **Not in the model yet:** numbers (how far infravision reaches, how strong a resistance is), when a passive trait applies, and what an active one costs. Races (15), deities (20) and classes (21) point at traits.

## 19. Ethos

_From the owner's Milestone 5 vision, 2026-12-18; the fields are a first version, 2026-12-19 ([Ethos 2], epic [Ethos 1]). Built in the tools; the game doesn't use it yet. Names are provisional._

A character's belief system, which decides what they can and can't do: a cleric sheds no blood, a paladin doesn't steal. It borrows from AD&D's alignment, without pairs such as Lawful Good. A character usually gets one through their deity; a fighter needs none.

```ts
interface Ethos {
	id: string // PALADIN
	name: string
	description: string
	tags?: string[] // what it stands for (1.7)
	prohibitedTags?: string[] // what it forbids (1.7): edged, thieving
}
```

- **The two lists mean opposite things:** `tags` is what it stands for, `prohibitedTags` what it forbids. Both use the shared list.
- **A prohibition matches tags on things:** weapons, skills, abilities, and later races and classes. A cleric's `edged` already matches the weapons that carry it. A tag nothing carries yet (`thieving`) has no effect until something does.
- **A skill granted by a race beats a prohibition** (the half-elf's bow and sword).
- **Not in the model yet:** what happens when a character breaks it. Deities (20) and classes (21) point at an ethos.

## 20. Deities

_From the owner's Milestone 5 vision, 2026-12-18; the fields are a first version, 2026-12-19 ([Deities 2], epic [Deities 1]). Built in the tools; the game doesn't use them yet. Names are provisional._

A god a character can follow. Choosing one decides the character's ethos and may give boons, so the benefit comes with the ethos's restrictions. It matters most to holy classes (cleric, druid, paladin).

**The world:** the rulers have hidden the true gods and imposed a false one who never answers. Those who remember have gone underground, and deities are discovered along the journey.

```ts
interface Deity {
	id: string
	name: string
	description: string
	tags?: string[] // the shared list (1.7)
	ethosIds: string[] // ethos _ids (19), at least one
	traitIds?: string[] // the boons: traits' _ids (18)
}
```

- **Boons are traits**, so they need no system of their own.
- **A deity may have several ethos.** Whether a follower takes all of them or one is not decided.
- **Not in the model yet:** who may follow a deity (some religions may belong to one race), prayers, and how a deity is discovered.

## 21. Classes

_From the owner's Milestone 5 vision, 2026-12-18; the fields are a first version, 2026-12-19 ([Classes 7], epic [Classes 1]). Built in the tools; the game doesn't use them yet. Names are provisional._

What a character becomes by training: a fighter, a ranger, a kensai. A class is **pieced together** from skills (17), traits (18) and ethos (19), so a new one needs no code.

```ts
interface CharacterClass {
	id: string // FIGHTER
	name: string
	description: string
	tier: 'core' | 'subclass' | 'discipline'
	connectedIds?: string[] // classes' _ids: having one makes this one cheaper
	pointCost: number // class points, 0 or more
	levelsPerAttackDie: number // to-hit (29): one extra d6 per this many levels, 1 or more
	xpPercent: number // XP chart (21.1), 1 or more
	hpPerLevel: number // hit points per level (21.2), 1 or more
	spPerLevel?: number // spell points per level (21.4), 1 or more
	spAttribute?: Attribute // adds to it; both or neither
	skillPoints: Partial<Record<SkillCategory | 'free', number>> // per level (21.3)
	tags?: string[] // the shared list (1.7)
	prohibitedTags?: string[] // tags (1.7), as on a trait and an ethos
	minimums?: Partial<Record<Attribute, number>> // left out = no minimum
	skillIds?: string[] // skills' _ids (17)
	traitIds?: string[] // traits' _ids (18)
	ethosIds?: string[] // ethos _ids (19)
}
```

- **Three tiers:** core (fighter, mage, thief, cleric), sub-class (ranger, paladin, swashbuckler) and discipline (kensai).
- **`connectedIds` are the classes it draws on**, possibly several (a ranger on thief, fighter and druid), and never itself. The connection is written on the more specialized class: the ranger names the fighter, not the other way round.
- **`pointCost`** is the full price in class points. How much cheaper a connected class is belongs to the game, so it can be tuned.
- **`levelsPerAttackDie`** (owner, 2026-12-26, [Combat 42]; name provisional) is the class's row of the to-hit table (29): fighter 1, cleric 2, thief 3, mage 4. Required; a subclass or discipline sets its own.
- **`xpPercent`** (owner, 2026-12-29, [Classes 16]; name provisional) is the class's percentage of the XP chart (21.1). Required.
- **`skillPoints`** (owner, 2026-12-30, [Classes 18]; name provisional) is how the class's points per level are split (21.3): a whole number for each category that has any, plus `free`. A blank or 0 isn't stored, and at least one is required. The total isn't checked.
- **A class carries only its own parts.** Whether a discipline also has what its connected classes give is not decided.
- **A skill granted by a race beats a prohibition** (15), a class's too.
- **Not in the model yet:** trainers, what a level gives beyond hit points (21.2), skill points (21.3) and spell points (21.4), spells, where class points are kept, and which classes can't be combined ([Classes 3], [Classes 6]).

### 21.1 XP per level

_Decided with the owner on 2026-12-29 ([Trainers 11]). The field and the game's `xpForLevel` are built ([Classes 16]); levelling up is not ([Trainers 13]). Numbers are to be tuned by playing._

One chart for every class, and one percentage per class on top of it. There are no charts per class.

- **XP is a running total.** Levelling up doesn't spend it, and it needs a trainer (24.5).
- **0 XP is level 1.** Going from level N to N+1 costs N x 1000 XP.
- **From level 11 on, every level costs the same** (11,000), since monsters and quests can't keep growing. There is no level ceiling.

| Level | 1 | 2 | 3 | 4 | 5 | 6 | 10 | 11 | 12 | 15 | 20 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Total XP at 100% | 0 | 1000 | 3000 | 6000 | 10,000 | 15,000 | 45,000 | 55,000 | 66,000 | 99,000 | 154,000 |

| Class | thief | cleric | fighter | ranger | mage |
| --- | --- | --- | --- | --- | --- |
| Percentage | 80 | 90 | 100 | 120 | 130 |

- **A subclass is its core class plus 20** (a ranger is a fighter's 100 plus 20), because it gains more abilities. **A discipline is the same as its core class** (kensai and archer 100), because it gives something up for what it gains.
- **Several classes:** each has its own XP and uses its own percentage. XP is split evenly between them, so they level more slowly. That is the price of having more abilities.
- **A recruit has the XP its levels need** ([NPCs 11]).
- **What a level gives** is designed on its own cards: hit points (21.2), spell points (21.4), skill points (21.3), attribute points ([Classes 14]) and levelling several classes ([Classes 15]).
- **Not decided:** how much XP quests give, until the owner has played it. Grinding fights isn't meant to be the main way to level.
- **Later:** a party-wide XP pool that the player hands out, for example to push a character over to the next level.

### 21.2 Hit points per level

_Decided with the owner on 2026-12-29 ([Classes 11]). Built in both ([Classes 17]); the field name is provisional. The game gives the HP when a first class is taken and moves it with constitution; levelling up is not built ([Trainers 13])._

Each class gives a **fixed** number of HP per level, never rolled, so there is nothing to reload a save for. The numbers are AD&D's hit dice at their maximum, and a difficulty level could lower them later.

| Class | fighter | cleric | thief | mage |
| --- | --- | --- | --- | --- |
| HP per level | 10 | 8 | 6 | 4 |

- **A field on the class** (`hpPerLevel`). Subclasses and disciplines use their core class's number; a later one, such as a barbarian, may have a higher one.
- **Constitution counts at every level**: its bonus (-2 to +4) is added to each.
- **A starting PC** has 6 plus the constitution bonus, and **keeps it** on taking a first class, as the reward for the level 0 stretch. Each class level then adds the class's number plus the bonus. A level 1 fighter with +1 has 7 + 11 = 18.
- **A recruit** never had level 0, so has no starting 6. Their HP stays as the designer typed it, and later gains are added to it.
- **Several classes:** each class level gives **half**, constitution included. The total from classes is rounded down once; the starting 6 isn't halved.
- **A constitution change** that moves the bonus applies at once, to every level already held (and the starting 6).
- **Current HP** rises with the max; a character who is down stays down (working assumption).

### 21.3 Skill points per level

_Decided with the owner on 2026-12-30 ([Classes 13]). The data is built ([Classes 18]), and so are the game's points and skill screen ([Classes 19]): `S` on the character sheet, spending only while in the game, not at an inn. Only what was spent is stored; the rest is worked out from the levels. Names are provisional, and the numbers are to be tuned by playing._

Every class level gives **5 skill points**, level 1 included. Every class gets the same total, split differently: most are **locked** to a skill category, and one is **free**.

| Class | Weapons | Academic | Spiritual | Sleight of hand | Free |
| --- | --- | --- | --- | --- | --- |
| Fighter | 4 | | | | 1 |
| Cleric | 2 | | 2 | | 1 |
| Thief | 2 | | | 2 | 1 |
| Mage | 1 | 3 | | | 1 |

| Category | Attribute |
| --- | --- |
| Weapons (missile weapons included) | strength |
| Academic | intelligence |
| Spiritual | wisdom |
| Sleight of hand | dexterity |

- **Raising a skill costs the new level:** 4 to 5 costs 5 points. There is **no cap**, so a player may put everything into one skill.
- **A skill is bought** (24.5) and starts at level 1. Points go only into skills the character has.
- **Nothing is assigned automatically** to a particular skill.
- **Attribute bonus:** a high attribute adds points to its own category only. It counts for **every level already held** when the attribute rises, as constitution does for HP (21.2). Attribute rises should be rare and rewarding.
- **Points can be saved** and spent at any time, not only when levelling, on a screen of their own (there is none yet), grouped by category.
- **Trainer upgrades** ([Trainers 8]) and **improving by use** ([Character Skills 4]) add to the same skills. Both are still to be designed.
- **Only weapon skills exist** so far, so other categories' points wait unused.
- **Skills should be exciting to customize,** not only numbers: mastery ([Character Skills 3]) and modifiers in the manner of Path of Exile's support gems are later work. No skill trees.

**Working assumptions, not decided:**

- The bonus is +1 point per level at an attribute of 15 or more.
- Subclasses and disciplines use their core class's split.
- If an attribute drops, no skill is lowered, and the lost points come out of later ones.

**Recruits** (owner, 2026-12-30): an NPC's skill values are what the designer entered (guesses, to be adjusted as skills are added). A recruit joins with those and **no points to spend**, and earns points only from levels gained after joining.

**Not decided:** several classes ([Classes 15]), and whether every skill takes points (one that only allows something, such as mountaineering, may not).

### 21.4 Spell points per level

_Decided with the owner on 2026-12-30 ([Classes 12]). Built in both ([Classes 22]). Numbers are to be tuned by playing, and names are provisional._

A casting class gives a **fixed** number of SP per level, plus the bonus of its casting attribute, as constitution does for HP (21.2).

| Class | SP per level | Attribute |
| --- | --- | --- |
| Cleric | 8 | wisdom |
| Mage (not authored yet) | not decided | intelligence |

- **Two fields on the class** (`spPerLevel`, `spAttribute`), both or neither.
- **The bonus uses the HP table** (-2 to +4) and is added for each level.
- **A rise in the attribute counts for every level already held,** as for HP and skill points.
- **Other classes give none.** Subclasses are expected to cast, probably gaining spells only from a later level. Which ones, from what level and how many SP are not decided.
- **Recruits** keep the SP the designer typed, and later gains are added to it (working assumption, as for HP).

**Working assumptions, not decided:**

- A character with no class has no SP, so there is no starting number like HP's 6.
- Current SP rises with the max.

**Not decided:** several classes ([Classes 15]).

## 22. NPCs

_Owner, 2026-12-21 ([NPCs 2], [NPCs 3], epic [NPCs 1]). Built in the tools, gear included; recruiting is at an inn (24.3, [NPCs 4]). Names are provisional._

A character the designer authors in full, so the player can recruit them in the world: the half-elf ranger/cleric at the inn. It is not a monster, and not a talking object (a townsperson stays an object with dialog, 1.3).

```ts
interface Npc {
	id: string
	name: string
	description: string
	tags?: string[] // the shared list (1.7)
	gender: 'male' | 'female' | 'non-binary' // the game's values
	raceId: string // a race's _id (15)
	classes: { classId: string; level: number; xp: number }[] // classes' _ids (21); at least one
	age: number // in years
	hp: number // the max; a recruit joins at full
	sp: number // the max
	attributes: Record<Attribute, number> // every attribute, 1 or more
	skills?: { skillId: string; points: number }[] // skills' _ids (17)
	deityId?: string // a deity's _id (20)
	spellIds?: string[] // spells' _ids (23); only with the CLERIC class, prayers only
	inventory?: {
		uid: string // generated
		itemId: string // an item, weapon or armor
		quantity?: number // only with a maxQuantity, at most that
		qualifiers?: Qualifiers // weapons and armor; blank = rolled on recruiting (1.3)
		slot?: EquipmentSlot // equipped there; absent = carried
	}[]
	currency?: Partial<Record<Currency, number>> // coins they join with (8)
}
```

- **No creation limits.** The designer sets any attribute, unlike a player's character (15).
- **Every NPC who joins the party has a class** (owner, 2026-12-29). Level 0 belongs to the starting characters, as part of the tutorial. Mercenaries or followers, if ever built, start at level 1. The tools refuse an NPC with no class ([NPCs 10]).
- **Each class has its own level and XP** (owner, 2026-12-21). XP a multi-class character gains is **split evenly between its classes**, and a trainer levels up one class at a time ([Trainers 1]), so the levels can differ (the XP chart is 21.1). A class has level 1 or more.
- **Gear is inventory entries**, as in the game (7), each optionally equipped in a slot: a weapon or a carried light in `hand1` or `hand2`, armor in the slot of its `type` (`ring1` to `ring10`, `earring1` and `earring2`), ammo in `ammo`. One thing per slot. `EquipmentSlot` has the game's values. The rules between slots (a shield and a two-handed weapon, a brooch needing a cloak) are the game's and aren't checked here. On recruiting the game turns the slots into its equipment map and rolls any blank qualifiers.
- **`points`** on a skill: nothing uses them yet.
- **Prayers** (owner, 2026-12-22, [NPCs 5]). `spellIds` is just a place to list what the NPC knows. The form shows it only while the Classes box holds the **CLERIC** class (the class itself, by its `id`, not a tag), and then offers prayers (`isPrayer`). The MCP refuses spells on an NPC without that class, and any spell that isn't a prayer. Classes drawn from the cleric (a druid) will count through `connectedIds` when they exist. Changing the class later drops nothing and warns of nothing: the designer re-adds the spells. Deities, schools and who may learn what are left out.
- **Not checked yet:** odd class combinations such as paladin-thief ([Classes 3]), and an ethos or deity that forbids a class's skills.
- **`currency`** (owner, 2026-12-26, [NPCs 9]): the coins a recruit joins with, a whole number of 1 or more per currency. Coins are never inventory entries (8).
- **Later:** a portrait, spell levels and known versus memorized spells, skill upgrades. The game turns an NPC into its own character when one is recruited ([NPCs 4]).

## 23. Spells

_Owner, 2026-12-22 ([Spells 2], epic [Spells 1]). Built in the tools ([Spells 3]); the game casts Healing in combat ([Spells 5]), reading what an effect does from its type's `id`. Names are provisional._

A spell is what a character casts. It is built from spell effects (16): the effect says what happens (fire damage, healing), the spell says how much, to whom, how far and for how long. Effects don't scale; **spells do**, with the caster's level. Spells are one of the few places a multiplier is allowed (critical hits are the other).

```ts
interface Spell {
	id: string
	name: string
	description: string
	tags?: string[] // the shared list (1.7)
	isPrayer?: boolean // power comes from a deity; absent = a spell, never stored `false`
	spCost: number // mana per level cast at (`sp`), whole number, 0 or more
	target?: 'character' | 'party' | 'monster' | 'monsterGroup' | 'allMonsters' // replaces its effects' target
	range?: number // a plain number for now
	duration?: number | 'combat' // minutes (a combat round is a minute), or the whole fight; absent = instant
	durationPerLevel?: number // minutes added per level cast at
	light?: { radius: number; everyLevels?: number; maxRadius?: number } // below
	effects: {
		effectId: string // a spell effect's _id (16)
		amount?: { base?: RandomRoll; everyLevels?: number; bonus?: number; perLevel?: number; timesLevel?: boolean } // below
	}[] // at least one
}
```

- **Power level and mana** (owner, 2026-12-22; the game's side). The caster **chooses the level to cast at**, up to their caster level. The amounts below use that chosen level, and the mana spent is `spCost` **times the chosen level**, so `spCost` is the price of one level and a spell's base cost should be set with that in mind.
- **Caster level.** The most a character can cast at is the level of the class that casts the spell, not the character's total. When more than one of the character's classes can cast it (a mage 3 / cleric 4 with a spell both can use), the **highest** of those levels counts.
- **Amounts are per effect**, so a frostfire bolt sets its fire and its ice separately. An effect with no number of its own takes the amount from the spell. `base` is dice (a `RandomRoll`, as a weapon's `damage`) and `bonus` a set number added to the roll (1d6 + 2). Scaling may be additive, multiplied or both: `(base roll + bonus + perLevel × level + steps) × (timesLevel ? level : 1)`, where `steps` (with `everyLevels`) is 1 at level 1 and 1 more every N levels after. `base` may be left out for a flat amount; an amount needs at least one number. An effect that needs no number (a teleport) has no `amount`.
- **Keys** (owner, 2026-12-26): `C` casts, on the map and in combat. The character sheet moved to `I`.
- **Healing** (owner, 2026-12-26) is 1d8 × the level, 3 SP per level.
- **Bless** (owner, 2026-12-27, [Spells 9]; built in both). A party buff: a damage amount of (1d6 + 2 + level) × level, and +1 to hit every other level (+1 at 1-2, +2 at 3-4). It lasts `duration` 10 plus 10 per level, so it is cast on the map or in combat, asks for a level and no target. It applies to melee, shot and thrown attacks, never spells. Both numbers are rolled once, at the cast (working assumption), and the damage is added before the target's defense takes points off. It runs down on the game clock and is saved. The game finds it by the effect types `BONUS_DAMAGE` and `BONUS_TO_HIT`.
- **Awaken** (owner, 2026-12-27, [Spells 7]; built in the game, effect type `AWAKEN`). A party prayer with no amount, cast on the map or in combat. It asks for a level and no target, and costs `spCost` times the level. Any level wakes a natural sleeper (12.2); the level is for magic sleep, which isn't designed.
- **A newer cast of a timed spell replaces the older one** (owner, 2026-12-27). This is the standard. The game holds one light and one buff, so a second buff spell would replace Bless too.
- **Light** (owner, 2026-12-27, [Spells 8]; built in both). `light` is a light that follows the party. `everyLevels` grows it: the radius is `radius + ceil(level / everyLevels)`, no more than `maxRadius`. Its time is `duration + durationPerLevel × level` minutes. The Light prayer: radius 4, `everyLevels` 2, `maxRadius` 9 (so 5 at levels 1-2, 6 at 3-4), and 30 minutes plus 10 per level (40 at level 1). A new cast **replaces** the one already up. It can be cast on the map and in combat, asks for a level and no target, and is found by the effect type `LIGHT`. Using it offensively (blinding) is not decided.
- **The spell's `target` replaces** the target of its effects.
- **Usable in and out of combat** (a light spell on the map). Durations are in minutes, which covers combat rounds. A `duration` of 0 is allowed only with `durationPerLevel`, for a time that comes from the level alone.
- **No spell level.** Power is gated by how a spell is acquired (trainers, sellers, spell books) and by its `spCost`, not by a level table or minimum character level.
- **Prayers** (`isPrayer`) draw their power from a deity, so casting one needs a deity followed; deities will decide which prayers a priest has. For now the flag alone tells which casters can use a spell.
- **Schools** (necromancy, conjuration, elemental, nature, holy, mental) will be needed, possibly several per spell (summon skeleton is necromancy and conjuration), but not while the cleric is the only caster: `isPrayer` is enough. A school works like a specialized tag, kept apart from the shared tags so a tag such as "small creature" can never act as a school. How schools tie into mana (Wizardry 6 kept spell points per school, each with its own regeneration) is not designed. AD&D-style specialization would say what a mage can't cast.
- **Later, when a case needs them:** spell books and how a character records known spells, resistances, components, oratory (silencing), cast time, cooldowns, scaling for range, duration or number of targets, mana recovery.

## 24. Merchants

_Owner, 2026-12-23 ([Merchants 2], [Merchants 3], epic [Merchants 1]). Prices are built ([Merchants 2], section 8) and so is the merchant def ([Merchants 4]: the `merchants` collection, its pages, the MCP check and a skill). The placement (24.1) and the game are not. Names are provisional._

A merchant is something the player can trade with. Technically it is a kind of object, but its logic is special enough that it is **its own entity** (a `merchants` collection, like monsters), not an `entities` kind.

```ts
interface Merchant {
	id: string
	name: string
	description: string
	// the base def (1.1): glyph, spriteId, tags
	merchantType: 'trader' | 'blacksmith' | 'bowyer' | 'armorer' | 'innkeeper' | 'barkeep' | 'trainer'
}
```

- **`merchantType` decides what a placement may carry.** A trader's placement holds a stock pool and a maximum currency; an innkeeper's holds its rooms instead (24.3, [Merchants 7]); a barkeep's holds drinks, meals and rumors (24.4, [Merchants 8]). **A specialist (blacksmith, bowyer, armorer; owner, 2026-12-23) is its own type**, so it gets its own sprite and name, and the type **restricts what its placement may sell**: a pool for a specialist may hold only what suits it (an armorer sells armor, a bowyer missile weapons and ammunition), checked when the placement is saved ([Merchants 5]; the exact lists are settled there). A specialist buys **only what it sells**; the general trader buys anything with a `value`. **Services** (a blacksmith improving a weapon's quality, an armorer doing the same for armor) are a later piece of work on their own card ([Merchants 9]) and are not part of the merchant def yet. Which fields each type allows is settled as each type is built. A trainer is a merchant type too (24.5).
- **First type: the general trader.** It sells its stock and **buys anything that has a `value`** (no limit by item type). What stops it buying is its currency. Quest items have no `value`, so they are never traded. A contraband idea may come later.
- **Nothing here is per item.** There is no custom price for one item; the base `value` (section 8) is the start, and the factors below adjust it.

### 24.1 The placement

The designer sets these on the **merchant's placement**, so one def serves a village trader and a shady sewer merchant:

- **`stock`**: an item pool (section 10, `loot_tables`), by `_id`. **Every entry in the pool appears**, each with a quantity rolled from its range. The pool entry's quantity range (`amount: { min, max }`) is widened so it works for any item, not only one with a `maxQuantity` (a short sword, 1 to 4); encounters use the same range. A rolled quantity never goes above the item's `maxQuantity`, and the quality and material of weapons and armor are rolled from the zone's difficulty configuration, like any other rolled gear.
- **`isFixedStock`**: absent = false, never stored `false`. Turns the roll off: the merchant offers the pool's entries at their set quantities. Some items may also be marked **always in stock** whatever the roll (rare).
- **`priceAdjustment`** (owner, 2026-12-23): **one** whole-number percentage, default 0 (absent, never stored 0, may be negative, at least -100), that raises or lowers every price the merchant deals in, **what it sells for and what it pays alike** (a rich city's inflated prices, a poor village's low ones, a shady merchant who is dear but has great goods). There are no separate buy and sell percentages for now: keep it simple.
- **`maxCurrency`** (owner, 2026-12-23): the most the merchant holds at a time, **one whole number in gold**, which is the standard. Every merchant converts coin, so the player sells for whatever coins they have and the merchant pays in gold; the conversion rates are section 8's. Thieving is allowed, so this stops absurd sums.
- **The type restricts the stock** (owner, 2026-12-23): `merchantStockProblem` in `lib/constants/merchants.ts`. A **trader** may sell any item, weapon or armor (cloth armor and clothes included, so no tailor yet); a **blacksmith** only melee weapons (a weapon without `isMissile`); a **bowyer** only missile weapons (`isMissile`); an **armorer** only armor. An innkeeper and a barkeep have no stock (not designed). Every item the pool can give, at any depth, must suit. The stack drawer lists a pool as unsuitable with the reason, and the MCP refuses it. A bowyer's arrows are not covered yet: ammo is designed (28) but not built.
- **Built** ([Merchants 5]): the zone builder places a merchant (Place merchant) and the stack drawer sets these four fields; the MCP checks them (the pool exists and is a pool, the type suits every item, and no other kind of placement carries them); `references.go` covers a placed merchant def, and a pool named as stock is found by the same placement search as a `GIVE_LOOT` table. A pool entry's `amount` now works for any item, not only one with a `maxQuantity`.

### 24.1b In the game ([Merchants 6])

_Owner, 2026-12-23. Built in the game; tried in the browser by the owner._

- **Talking opens the trade.** The party talks to the merchant (`T`, then a direction). A menu appears at the bottom, with the first party member active; `1`-`9` cycles the characters. **(B)uy** and **(S)ell** switch a table (item, quantity, price). Each character's own coins are shown. **(P)ool** moves every character's coins onto the active one. A buy that fits the weight goes into that character's inventory; a sale removes the item.
- **Selling** lists only **unequipped, non-quest items that have a value**. A stack asks how many, and every sale asks for **confirmation** showing the amount. A specialist buys only its own kind of goods (24).
- **Paying** converts: a price in gold is paid with gold first, then other coins from the highest that fits (500 silver pays 3 gold with 30 silver). **Change comes back in the price's currency**, so goods should share their currency; a remainder smaller than one coin of it is lost.
- **Working assumptions, not decided:** a `maxCurrency` left out means no limit; a fixed stock offers the top of each entry's range; an innkeeper and a barkeep have their own menus (24.3, 24.4).
- **Buy-back** (owner, 2026-12-23): what the party sells joins the merchant's stock for the rest of the day, so a mistaken sale can be undone. It sells at the same adjusted price as any other stock, and goes in the next restock like everything else.
- **Other types** have their own menus: the innkeeper's (24.3) and the barkeep's (24.4).

### 24.3 The innkeeper

_Owner, 2026-12-23 ([Merchants 7]). Built in the tools and the game, recruiting included ([NPCs 4])._

An innkeeper (`merchantType: 'innkeeper'`) sells **rest** and manages **who is in the party**. It has no stock and trades no goods.

- **Rooms.** `RoomType` is a short list in code (`ROOM_TYPES`, `lib/constants/merchants.ts`): `barn`, `standard`, `suite`, with more to come. Each has a **base price** in one currency (`ROOMS`; first guesses: barn 5 silver, standard 3 gold, suite 2 platinum, against the high-class inn anchor of 2-3 platinum, section 8). A placement lists the rooms it **offers** (`rooms`) and its one **`priceAdjustment`** inflates or lowers them all, so the same inn is dearer in a rich city. It also carries **`maxCurrency`** (gold, as in 24.1): the most the innkeeper holds, which a thief can pick.
- **A rest at the inn** costs the room's price for the whole party for the night (assumption), paid by the active character (coins can be pooled first, as when trading). It is **the same as a bed's rest for now**: 8 hours, never interrupted, no food, everyone healed (11.1). Rooms may later change what a rest recovers (a night in a barn is uncomfortable and may bring something home). It works in a zone that disallows rest.
- **Party management.** Each inn keeps **its own roster** (per placement, runtime state like a merchant's stock). A character removed from the party at an inn **waits there** until added back at the same inn; recruited NPCs will behave the same way. The party has **at least 1 created character** (NPCs don't count, [Merchants 11]) and **at most its party points**: the global flag `partyPoints`, a number a quest sets with Set flag ([NPCs 8]), or **4** while it isn't set. PCs and NPCs share the limit, and a full party can't add anyone until someone is removed.
- **The Party Management Menu** ([Merchants 10], 2026-12-25) is laid out like the main menu, titled with the inn's name (the zone's `name`): Create Character, Party Roster & Formation, View Active Party, Settings & Options, Save Game, Saved Games (load or delete, [Game 44]), Save and Quit, Quit. The roster screen lists the party, those waiting at this inn, and created characters who never joined this game (owner, 2026-12-25); one waiting at another inn isn't listed.
- **Create Character** is shown blanked out unless the innkeeper's placement has `canCreateCharacters` (absent = false, never stored `false`), since races and classes will be limited by region. Creating at an inn is not built: its process will differ from the starting one.
- **No dropping** ([Trainers 10]): an innkeeper's placement with `noDismiss` (absent = false, never stored `false`) lets nobody be removed from the party there, so a check on leaving a town can't be cheated. Characters can still be added.
- **Recruits** ([NPCs 4]; built in the tools and the game). The innkeeper's placement lists `recruits: [{ npcId, flag }]`: an NPC (22) is offered in the inn's recruit column once that **global** flag (4.9) is set. Both fields are required, and an NPC is listed once per innkeeper. A recruit joins with their gear equipped, blank quality or material rolled, and full hp, and is then an ordinary party member. The game knows a recruit by the NPC's `_id`, so one who has joined is never offered again, by any innkeeper.
- **Not designed:** a room's effect on recovery or illness, per-head pricing, a barkeep (24, [Merchants 8]).

### 24.4 The barkeep

_Owner, 2026-12-23 ([Merchants 8]). Built in the tools and the game; tried in the game by nobody yet. Names and prices are provisional._

A barkeep (`merchantType: 'barkeep'`) sells **drinks, meals and rumors**. It has no stock pool and **buys nothing**: the player can't sell it anything. It is not a trader of goods, so nothing it sells is an item (no inventory, no weight).

```ts
// on the barkeep's placement, with `priceAdjustment` and `maxCurrency` (24.1)
drinks?: DrinkType[] // 'beer' | 'ale' | 'mead' | 'wine' | 'spirits'
meals?: MealType[] // 'peasant' | 'plain' | 'hearty' | 'fine'
rumors?: Rumor[]
interface Rumor {
	uid: string // generated
	title: string // shown in the list
	text: string // shown once bought
	price?: { amount: number; currency: Currency } // absent = free
}
```

- **Drinks and meals are curated lists in code**, like rooms (`DRINKS` and `MEALS`, `lib/constants/merchants.ts`; the game keeps a copy). Each has one base price in one currency; the placement picks which are served, and its one `priceAdjustment` raises or lowers them all. First guesses: beer 2 copper, ale 3 copper, mead 1 silver, wine 2 silver, spirits 5 silver; a peasant's bowl 2 copper, a plain meal 1 silver, a hearty meal 3 silver, fine dining 2 gold.
- **Drinks are alcohol only** (owner, 2026-12-23). No water, milk or cider yet. The test items `ALE` and `WINE` stay ordinary items; they are not what the barkeep sells.
- **They do nothing yet.** Buying one costs the price and logs it. Later (a separate ticket, out of milestone 5): too much alcohol makes a character **drunk**, a debuff on their condition; special drinks may give a buff; meals may carry a buff or debuff, and meal quality may matter. None of it is designed.
- **Rumors are written on the placement**, so they are local bits of information; some may point at something bigger. They are **not marked true or false**: the player can't tell, and a red herring is a rumor the designer wrote to mislead. Keeping them fitting the setting is the designer's job.
- **Buying a rumor:** the player talks to the barkeep, chooses (R)umormill and sees a list of **titles with a price**, not the rumor. Buying one shows its full text in a message and writes it to the log. The more a rumor costs, the better it should be (the designer's judgement, not a rule). A rumor with no price is free. **A rumor's price is its own**: `priceAdjustment` doesn't touch it.
- **Heard rumors stay in the list** (working assumption, [Merchants 8]), marked heard, and can be read again free, since the player may not have taken notes. The heard state is runtime state per barkeep placement and rumor `uid`, never zone data.
- **The barkeep holds money** (`maxCurrency`, 24.1) like any merchant: what the party pays goes into it, up to the limit, and it refills each day (24.2).
- **Not designed:** drunkenness, buffs, meal quality effects, non-alcoholic drinks, and a rumor that needs a condition (a flag, a quest) to be offered.

### 24.5 The trainer

_Owner, 2026-12-28 ([Trainers 2]). The definition ([Trainers 6]) and the placement fields ([Trainers 7]) are built in the tools; the game is not. Names are provisional._

A trainer (`merchantType: 'trainer'`) sells **classes, levels and skills** (later skill upgrades, multi-, dual and prestige classes). Its definition is as thin as any merchant's: everything it does is on the placement, so each one is custom.

```ts
// on the trainer's placement
name?: string // replaces the def's name, for this trainer
greeting?: string // said when the player interacts
classIds?: string[] // the classes it trains: classes' _ids (21)
skillIds?: string[] // the skills it offers: skills' _ids (17)
maxLevel?: number // the highest level it trains to
priceAdjustment?: number // whole percent, as on a merchant (24.1)
```

- **A trainer levels up only the classes it trains:** a paladin trainer never levels a thief, nor a mage a fighter.
- **Its skills fit its classes:** each offered skill belongs to one of the offered classes (a fighter trainer sells no mage skills).
- **A max level** sends the player to find new trainers, as in Might and Magic. One number for the placement (working assumption; one per class isn't needed while there is only fighter).
- **`greeting`** gives a trainer its character ("This set of goons look like a bunch of weaklings!" for a drill sergeant).
- **Built in the tools** ([Trainers 7]): the stack drawer sets these and `priceAdjustment`, offering only skills of the chosen classes (unticking a class drops its skills); the MCP checks that each class and skill exists, that each skill belongs to a chosen class and that no other placement carries them; deleting a class or skill a placed trainer names warns first. All are optional, and blank is not stored.
- **Skills are bought** (owner, 2026-12-28). There is no limit on how many, beyond which skills the class can use: the limit is the party's money, so skills are a premium. A bought skill starts at **level 1**. Its price depends on the trainer, the town and the skill (first weapon skills: about 10-15 gp each); each skill has a base price (its `value`, 17), which the placement's `priceAdjustment` raises or lowers for the trainer and the town ([Trainers 14]). A free first-time training deal covers only the class.
- **Class points** ([Classes 10], working assumption, built in the game by [Trainers 12]): one pool for the party. The global flag `classPoints` (4.9) is the total unlocked, **2** while unset, and `classPointsSpent` is what has been used.
- **Taking a class** needs 0 XP or more and makes the character level 1. Starting PCs have negative XP until they get +500 on arriving in town ([Trainers 10]). Later level-ups are a separate event ([Trainers 13]).
- **The first class brings attribute points** ([Trainers 5], owner, 2026-12-28 and 2026-12-29; built in the game). Every trainer makes the offer when it gives a PC their first class, with nothing on the placement and no unlock; a recruit gets none. The player either **keeps** their attributes and adds **24** points, or **resets** them all to **12** and spends **20**. Each attribute starts within the race's creation limits and at least the class's minimum (paid for out of the points), and can't be lowered past either. Every point is spent, and backing out leaves the character without the class. The numbers are to be tuned by feel. The points are spent on the **character creation attribute screen**: any bulk grant of attribute points uses it (owner, 2026-12-29); an item that changes one attribute doesn't.
- **Not designed:** costs ([Trainers 4]), skill upgrades ([Trainers 8]), buying attribute upgrades ([Trainers 5]) and other interactions.

### 24.2 Runtime state

Like flags and interaction counts (section 5), kept with the zone's runtime copy, never in zone data:

- **The stock is rolled on the first interaction**, and buying lowers a quantity (gone at 0).
- **The currency held** goes down as the player sells and up as they buy.
- **Both refill once a day** (the game clock, section 11). **A restock is fresh**: the whole stock is rerolled and the currency set back to its maximum, as if everything was bought offscreen. It is not a top-up.
- **Later:** restocking by area (a high-level region shouldn't let players farm powerful goods), a bargaining or negotiation skill that counters the price adjustment, and quality and material changing prices (section 8).

## 25. Saved games

_Decided with the owner on 2026-12-23 and 2026-12-24 ([Game 14]). Nothing is built yet: saving and loading is [Game 41], the quest item record [Game 42], the flag check [Game 43]. Names are provisional._

The game's side only: the tools never read a save. It is written down here because **how content is changed decides whether old saves still work** (25.4).

- **Several saves**, each with a title the player types. **`q`** on the map prompts for it.
- **Manual only, no autosave**, so a disaster such as a wipe never forces a restart from scratch.
- **Anywhere on the map**, but not during a fight, which has its own commands.
- **Loading** is an option on the main menu, which is also where the player lands after a party wipe.
- **Kept in the browser's local storage** for now.
- **The save prompt starts with the title last saved or loaded** (owner, 2026-12-24), empty in a new game. It can be edited to make a separate save, or another save's title picked from a list.
- **A title that already exists** asks for confirmation before anything changes. On yes, the old save is replaced entirely, its party and state included (owner, 2026-12-24).
- **A new game starts from scratch**, with the party taken from the created characters and nothing from an earlier or loaded game. Different saves can hold different parties.
- **The list shows each save's title and when it was made**, as `MM/DD/YYYY HH:MM:SS am/pm` in local time.
- **No deleting saves yet** ([Game 44]).

### 25.1 What a save holds

- Its title, dates and the game version (25.3).
- The current zone, the party's position and the portals entered (for `{ back: true }`, 1.3).
- **Per zone, only what the player changed** (25.2), and its flags (4.9).
- Global flags ([Interactions 30]) and the quest items obtained (25.4).
- Interaction run counts, beaten encounters, merchants' stock and currency, heard rumors, the clock, a spell's light (23) and the party limit.
- **Every character in full:** the party, those waiting at inns and recruited NPCs. A save has its own copies. Play never changes the created characters, so a new game starts from the originals.

### 25.2 The merge

Runs on every load, much like a git merge. The save lists the placements the player removed, moved, added or changed, by `uid`. Loading takes **today's** zone and applies that list on top.

| Since the save | Result |
| --- | --- |
| Something was added to a zone | It appears |
| Dialog or another value was edited | The new one is used |
| An object was deleted in the tools | It is gone, and the player's changes to it are ignored |
| The player and the designer changed the same field | The player's value wins |
| A flag was added | It reads as not set |
| A character field was added | It gets a default |
| The party's position is blocked or missing | They go to the zone's `startingPosition` |
| A carried item no longer exists | It is dropped |

- **Placements are tracked one by one, not as a stack:** a new object on top of a looted chest doesn't bring the chest back.
- **The player isn't told** what a merge or upgrade changed: nothing goes in the event log. At most the game shows progress if it takes a while.

### 25.3 The game version

One whole number for the whole game, stamped into each save and checked on load. Ordinary content edits don't raise it, since the merge covers them.

- **An older save** runs the upgrade steps in order (3 to 4, then 4 to 5), then merges. **The same version** just merges. **A newer save** than the game is refused.
- **An upgrade step** is small and written by hand, only when old progress must be translated into something new (whoever already finished a quest gets the flag added later) or the save's format changes. The list should stay almost empty.
- Upgrades happen in memory. The stored save is untouched until the player saves again.

### 25.4 Rules for changing content

The conflict to watch for merges cleanly but plays wrong. It comes mostly from replacing or removing things, rarely from adding.

- **Replacing an object the player may already have used:** give the replacement the old `uid`, or add an upgrade step (if the old one was removed, remove the new one too). Otherwise a rebuilt set encounter is fought again. Deleting an object in the builder and placing it again also gives it a new `uid`. The upgrade step is on trial until a real case shows a problem.
- **Flags are only ever added.** Never remove, rename or reuse one, and never unset one on load. An unused flag is harmless.
- **Quest flags are global** ([Interactions 30]), and every quest sets one when finished.
- **No second copy of a quest item** (`isQuestItem`). The save records each one obtained, and it is never given or shown again, even after it is handed in. A quest that needs several of one item will need an exception; none exists yet.
- **Quest items must stay obtainable:** put new quest content on new objects, not on ones the player may have used up. Otherwise add an upgrade step.

**Not designed:** an update that arrives during a session, cloud saves.

## 26. The game's character

_[NPCs 6], 2026-12-25. Game-only (`PlayerCharacter` in the game's `src/types/player.ts`): the tools never write one. Player characters and NPCs are the same kind of character, using the shapes an `Npc` uses (22)._

```ts
interface PlayerCharacter {
	// name, gender, hp, sp, attributes, inventory, equipment, currency, ...
	raceId: string // a race's _id (15)
	classes?: NpcClass[] // each with its own level and XP; none = level 0
	skills?: NpcSkill[]
	deityId?: string
	spellIds?: string[] // known prayers
	xp: number // a character with no class
}
```

- **There is no `level` field:** it comes from the classes (`3`, or `3/2` with two).
- **A new starting character is a level 0 `HUMAN`.**
- **A race that can't be looked up** keeps its business `id` in `raceId`, and either form is read.
- **Older characters** are upgraded as they load: created characters in memory (the stored copy isn't rewritten), saved games by the step from game version 1 to 2 (25.3).
- **Casting** in combat is offered to a character with the `CLERIC` class (by `id`).
- **Not yet:** splitting XP between classes ([Classes 8]; no character has a class until recruiting, [NPCs 4]).

## 27. Distance in encounters

_Decided with the owner on 2026-12-25 ([Combat 9], epic [Combat 29]). Built in the tools: the two fields ([Combat 33]). The game's side is not ([Combat 36]). Names are provisional._

As in The Bard's Tale 2 and 3: a monster group in melee can be fought hand to hand, and anything further needs a ranged attack or one that affects everything. On the map the encounter is still one icon on one cell. Distance is in feet, in 10-foot steps, and **melee is 10'**.

**Fields on a monster def:**

| Field           | Type    | Notes                                                          |
| --------------- | ------- | -------------------------------------------------------------- |
| `distance`      | number? | Where its group starts. Blank = 10 (melee).                    |
| `advanceChance` | number? | Whole-number percentage. Needed only when `distance` is over 10. |

- Blank means a melee monster, so ranged monsters are the exception and existing data needs no backfill.
- The distance comes from the def for random and set encounters alike. **A set encounter can't override it**; a group that needs another distance is another def.

**Monsters advancing**

- Before anything else in the round, each group out of melee rolls its `advanceChance`, **once for the whole group**. This applies with or without a ranged attack.
- On success the group advances **10'** and attacks with nobody that round. A group advances at most once a round.
- On failure it takes another action (a ranged attack, a spell). With nothing else to do, it **defends** ([Combat 31]).
- The advance happens **on the group's turn** in the initiative order. So a melee attack aimed at it lands if it has arrived by then, and is otherwise wasted.

**The party advancing**

- Allowed only when no group is in melee, so every group is at 20' or more.
- It uses **the whole party's round** and brings **every group 10' closer**. A group already at 10' stays there.
- It has one initiative: that of the character with the highest speed.
- It is a risk: a group that hasn't acted yet still does, from its new distance.

**No falling back.** The party can only run from the encounter. A spell that adds distance (Bard's Tale's Far Foes) may come later.

## 28. Ranged attacks

_Decided with the owner on 2026-12-26 ([Combat 30], epic [Combat 29]). Built so far: the list of attacks ([Combat 34]). Ammo ([Inventory 42]) is included. Names are provisional._

**Reach**

- A melee attack reaches **10'** only (27).
- A missile or thrown weapon reaches any group up to its **maximum range**, one at 10' included. The range is a field on the weapon (`range`, in feet: 10 or more, in steps of 10; [Combat 35]).
- The party's order (front and back) doesn't matter.
- A missile weapon's kind is its `type` (`bow`, `sling`, `crossbow`), with the `isMissile` and `isThrown` flags. No tags are involved.

**Damage**

- A melee or thrown weapon's quality keeps its damage bonus.
- **A shot's quality bonus to damage comes from the ammo only** (owner, 2026-12-26, [Combat 46]): superior +1, shoddy -1, nothing for the rest. The bow, crossbow or sling's quality counts for to-hit (29) and initiative, not damage.
- **Strength** adds to thrown weapons, **not** to shot ones (bows, crossbows, slings).

**Ammo** ([Inventory 42])

A quiver (or a pouch of sling stones) is **one item with a count**, not a container with arrows in it, so containers aren't needed ([Containers 2]).

- An ammo item has an **`ammoType`** (`'arrow' | 'bolt' | 'stone'`). Its **count is the entry's `quantity`**, up to the def's `maxQuantity` ("superior quiver [99]"). Weight and value are per piece, as for any pile.
- **Quality belongs to the quiver**, so qualities are never mixed in one: ammo takes a quality like a weapon does. Two quivers merge only when def and quality match (7).
- **The weapon's `type` decides its ammo:** a bow takes arrows, a crossbow bolts, a sling stones. There is no field on the weapon.
- It must be **equipped** in the one ammo slot (7) for the weapon to shoot.
- **A weapon and ammo that don't match are never equipped together** (owner, 2026-12-26). The newest wins: equipping a bow unequips a bolt case, and equipping a bolt case unequips a bow. A weapon that takes no ammo (a sword) leaves the quiver where it is.
- **A quiver never equips itself** (owner, 2026-12-26). The player chooses it, since a character may carry several.
- Each shot uses **one**. When it runs out the player sees "<name> ran out of arrows" (or bolts, stones).
- With no ammo the character can't attack with that weapon: they change weapons or defend.
- An empty quiver **stays in the inventory at 0**. It is refilled by merging another quiver of the same kind and quality into it ([Inventory 38]), or later by a merchant ([Merchants 9]). Working assumption: a quiver emptied by a merge stays too.
- A bowyer may sell ammo (24.1).

**Thrown weapons**

- A thrown weapon such as a hand axe is an ordinary **pile** of that weapon (`maxQuantity`), not ammo. Each throw takes one, and the next comes from the pile.

- A weapon that can be used in the hand or thrown (a dagger, a hand axe): the player **chooses** the attack. With two weapons and either one thrown, each hand is commanded on its own, so both can be thrown, or one thrown and one used in melee (owner, 2026-12-26). Whether attack types (slash, thrust, throw, as in Wizardry 6) replace the separate throw command is not decided. A special one may do more when thrown (a Hammer of Thunderbolts).
- Thrown weapons are **recovered when the fight is won**, so the game keeps track of them. **Fleeing loses them.** Arrows, bolts and sling bullets are never recovered.
- A character who has thrown their last one and has no other weapon fights bare-handed.
- While planning a round a character can change gear for free and still act ([Combat 32]): weapons, shields, carried lights, quivers and rings. No other armor.

**Monsters' attacks**

A monster def's single `damage` becomes a list of attacks:

```ts
attacks: { name: string; damage: RandomRoll; range?: number }[] // at least one; no range = melee
```

- A monster stored with the old single `damage` loads as a list of one melee attack named "Attack", and is saved as a list the next time.
- Until distance is used ([Combat 37]) the game hits with the first melee attack, or the first attack if there is none.
- At 10' the monster uses its melee attack if it has one; otherwise it shoots. Further out it uses a ranged attack that reaches.
- A ranged attack usually has its own damage: a goblin archer does about 1d6 with a short bow and 1d8 with a long sword.
- Working assumption: with two attacks of the same sort, the first in the list is used.

**Later, not designed**

- Boss monsters with many attacks (a dragon's claws, bite, breath, spells, wing buffet): a priority and/or percentage for each, a limit on uses (breath 3 times a day), conditions (breath at every quarter of hp lost), and spells picked by their own priority and paid from the monster's mana. These are meant to be further fields on an attack.

## 29. To-hit

_Decided with the owner on 2026-12-26 (epic [Combat 41]). Built so far: the class's table row ([Combat 42]). Names and numbers are provisional._

An attack either hits or is **blocked**. Defense value covers dodging, evading and blocking in one number, so there are no separate mechanics for them. A blocked attack does no damage.

**The attack roll:** add up the dice, and hit if the total reaches the target's defense value.

| Part | Characters | Monsters |
| --- | --- | --- |
| Everyone | 2d6 | 2d6 |
| Skill | 1d6 per point in a skill that covers the weapon's `type` | none |
| Class table | extra d6 by class level (below) | the cleric's row, by monster `level` |
| No skill covers the weapon | -2 on the total | none |
| Attribute | strength (melee) or dexterity (shots and throws) | none |
| Weapon quality | good +1, poor -1 | none |
| Bless (23) | its bonus | none |

**Bonuses on the total** ([Combat 46], owner, 2026-12-26; not built):

- **Melee adds strength; shots and throws add dexterity.** Missile weapons are meant to stay easy.
- **The attribute bonus is the shared table** that damage and defense use (-2 to +4), in its own to-hit entry so it can be tuned after testing.
- **Weapon quality:** good +1, poor -1, nothing for shoddy, normal and superior, which already change initiative (superior +1, shoddy -1). It applies to bows, crossbows and slings too.
- **Ammo quality adds nothing** to hit (28).

**The class table** gives whole dice, rounded down (a class names its row with `levelsPerAttackDie`, 21):

| Row | One extra d6 per |
| --- | --- |
| Fighter | 1 level |
| Cleric | 2 levels |
| Thief | 3 levels |
| Mage | 4 levels |

- **Whole dice, not flat points,** so skill and class weigh about the same, and so monsters keep up with armor, which adds up over many pieces.
- **A subclass or discipline uses one of these rows:** a ranger uses the fighter's.
- **Multi-class: the best one counts.** Grimarrow (cleric 3 / ranger 2) gets 2 dice from ranger. Dual class is [Classes 9].
- **No skill never prevents using a weapon.** A skill with 0 points is still a skill: no dice, but no -2.
- **Smallest chance to hit:** 0.5% per attacker level (at least 0.5%), whatever the defense. A goblin hits a knight 0.5% of the time.

**Damage on a hit** loses 1 per **full** 10 of defense (0-9 is 0, 10-19 is 1). It is low on purpose: blocking is defense's main job. This replaces rounding to the nearest 10 ([Combat 16]).

**Defending** (owner, 2026-12-26, [Combat 31]): anyone who defends, on either side, has **+2 defense for the whole round**. A monster group defends when it is out of melee, doesn't advance and can't reach the party. A defender put to sleep or knocked out mid-round loses it.

**The starter buff:** a character with no class gets +2 on the attack total and +4 defense until they take one (+1 at first; raised 2026-12-26 after deaths in play). The player isn't told. It exists because a true 40% chance to hit makes slow fights full of misses.

**What it was solved for** (chance to hit, before the starter buff):

| Attacker | Starter (defense 8-9) | Full leather (18) | Defense 40 | Knight (50) |
| --- | --- | --- | --- | --- |
| Goblin, rat, spider (level 0-1) | 42-28% | 0.5% | 0.5% | 0.5% |
| Hill giant (level 6) | 99% | 52% | 3% | 3% |
| Dragon (assumed level 20) | 100% | 100% | 70% | 19% |

A starter hits a goblin (defense 8) 42% of the time, 72% with the buff.

**Working assumptions, not decided:**

- A character with no class doesn't take the -2 for having no skill.
- Bare hands count as a weapon with no skill.
- A sleeping or unconscious target is always hit.
- A blocked shot or throw still uses the ammo or the thrown weapon.
- Each attack of a dual wielder rolls on its own.

**Later:** skills that improve with use ([Character Skills 4]); mastery, which may multiply a skill's dice, capped by class ([Character Skills 3]); special attacks such as a breath weapon, and spells.

## Open questions

- **Sprite details.** Still open: what "published" means and how the game receives sprites ([Sprite 8], [Sprite 9], [Game 6]); whether defs may pick unpublished sprites (the pickers offer every sprite of the right category today; [Sprite 8]); what happens to defs when their sprite is deleted (the glyph backfills; see [Integrity 1]); the palette and size for portraits ([Sprite 2]).
- **Content delivery.** _Decided 2026-11-11: hybrid ([Game 8])._ The game reads through one two-method content source: the tools API in development, and exported files with the same shape as the API's responses in a published build. Dev runs against the real or the sandbox API depending on the game's port; exported files, when they exist, are committed in the game repo; sprites are an ordinary collection that the game draws with the tools' display logic. Nothing gates what is served yet (what belongs in the game is deferred), and the content version stamp is parked ([Game 9]).
- **The item model.** Weapons and armor are settled as far as section 1.3 says; the rest of the inventory design depends on combat, character classes, skills and races, so it can only be settled while the game side is developed alongside it. Tracked by the epic [Inventory 1]. Still open:
  - Attack types are tags (`edged`, `piercing`, `blunt`, section 1.7). Still open: what armor does against them, `magical`, and what to do with things hurled that fit no weapon type.
  - What allowed materials carry (bonuses, penalties, a penalised wooden sword; the lists themselves are settled, [Inventory 14]), the shape of an item instance and where the game stores it ([Inventory 9], [Inventory 17]), and how a placement or `GIVE_ITEM` names a quality or material.
  - What `isQuestItem` enforces in the game ([Inventory 18]).
  - No subcategories and no recursive category logic (decided). Character skills (a "swords" skill covering all swords) come later; AD&D-style specialization is not decided.
- **Gold and currency.** _Decided 2026-11-27: section 8._ Loot tables: section 10. Still open: banks and stores ([Currency 1]).
- **Item use.** Using an item from the inventory and an object on the map is settled (section 14). Still open: what a wand's use does, skill checks as conditions (thieves' tools), and use by an incapacitated character ([Status 4]).
- **Portal rules.** `twoWay` exists on the def but is unused for now (section 1.3), and a key requirement is a `HAS_ITEM` condition on the def's `WALK` interaction. Still open: single use, blocking the player, and where those live in the data. Designed with the portals ([Tools: Portals 1]) when the first interior building is built.
- **Branching in conditions.** `NOT`, `ALL` and `ANY` are settled (4.3).
  - Much of "either/or" is already covered by precedence (section 4.1): a first interaction that needs the thing, then a fallback. A toll-bridge troll that takes 5000 gold, otherwise fights, is that: pay (conditions: has gold) then a fallback that spawns an encounter.
  - What is not covered is a **player's choice** (Wizardry 6's troll asks "pay or fight?"). That needs dialog with choices, which is a tree. No trees for now.
  - A quest giver with several quests, each unlocking the next, is the same class of problem. The first quest giver is a single happy path.
- **Temporary stat effects.** Timed buffs and penalties (a potion of strength for ten minutes, a curse that wears off) need a duration and a way to undo them. The use case exists but is not needed for the current milestones, so `MODIFY_ATTRIBUTE` only makes permanent changes for now.
- **XP and level.** Which is the source of truth is the engine's decision: either the game knows the XP each level needs and XP decides the level, or the level decides and XP is derived. The tools allow both a flat `xp` grant and a `level` grant. Level drain by monsters (vampires, wraiths, as in AD&D, taking 1-2 levels a hit) is combat, not an interaction, but the engine will need to convert levels back to XP the same way.
- **Skill checks.** A locked chest opened by a character's lock picking (a thief's skill percentage) is a different object from one that needs a specific key (the dragon's key), though they look alike. It needs a condition type that reads a character skill, and how a check works is settled (17.1); an interaction asks for one with a condition and failure actions (17.1, [Character Skills 13]). Bashing a door (a strength check) and a Knock spell are the same kind of thing. In Wizardry 6 these are methods the player picks from a menu on the door; here, until there is such a menu, each method would be a separate interaction (section 4.7 covers what the player sees when all of them fail).
