# Architecture

Ragged Crown Tools is an internal editor for the data that drives the Ragged Crown game (tile definitions today; zones, objects and items later).
It replaces hand-edited JSON files with a proper frontend.

This is a first draft. Sections marked **Open question** or listed under **Known gaps** are places where the code and the intent may disagree and need a decision.

---

## 1. Big picture

```
┌────────────────────┐   HTTP/JSON    ┌────────────────────┐    BSON    ┌───────────┐
│ Next.js frontend   │ ─────────────► │ Go REST API        │ ─────────► │ MongoDB   │
│ (localhost:3000)   │ ◄───────────── │ (localhost:8080)   │ ◄───────── │ (27017)   │
└────────────────────┘                └────────────────────┘            └───────────┘
```

- **Frontend** (`/frontend`): Next.js 16 (App Router, all client components), React 19, TypeScript, Tailwind v4, react-hook-form + zod, Axios, Zustand (installed, not yet used for app state).
- **Backend** (`/backend`): Go, chi router, official MongoDB driver. It is deliberately a _dumb document store_: it does not know what a tile is.
- **Database**: MongoDB. A few collections (`tile_defs`, `items`, `entities`, `zones`, plus the reserved `events`); several kinds of definition share a collection and are told apart by `kind` (see the collection table in section 3.1 and `DATA-MODEL.md`).
- **Consumer**: the game (`ragged-crown`) loads the documents this tool produces.

The core design decision: **the backend is generic; the frontend owns all domain knowledge** (shape, validation, defaults, UI). Adding a new entity should mean
adding frontend files, plus one line in the backend's collection allow-list. The idea behind the dumb backend is that there is no official backend schema and
that allows me maximum flexibility. Part of the motivation here is to make decisions via a frontend first perspective and avoid duplication validation logic
early on especially because of how there's shared codebase with two different repositories.

Also, regarding the choice of MongoDB here is to keep things relatively simple since much of the original design was done via json files. Instead of dealing
with Mysql's idiosyncrasies or another RDBMS that employs JSON columns, I wanted to minimize my own effort in querying or dealing with conversions.

---

## 2. Repository layout

```
ragged-crown-tools/
├── backend/
│   ├── cmd/api/main.go              entry point, wiring, listens on :8080
│   └── internal/
│       ├── config/mongo.go          env-based config (MONGODB_URI, MONGO_DATABASE, MONGO_TIMEOUT)
│       ├── database/mongo.go        connect/close
│       ├── server/server.go         router, CORS, routes
│       └── collection/
│           ├── middleware.go        collection allow-list
│           ├── handler.go           HTTP handlers + error mapping
│           └── repository.go        Mongo operations
├── frontend/
│   └── src/
│       ├── app/                     routes (one folder per entity)
│       ├── components/              form/, layout/, navigation/, ui/
│       ├── hooks/                   generic CRUD hooks
│       ├── schemas/                 zod schemas (one per entity)
│       └── lib/                     services/, types/, constants/, utils/
├── mcp/                             local MCP server (read-only view of the API for Claude), see section 6.1
├── .mcp.json                        registers that server for Claude Code
├── scripts/ensure-indexes.js        mongosh script: unique index on `id` per collection, see section 6.3
├── Dockerfile                       builds the Go API only
├── docker-compose.yml               mongodb + rc_tools (API)
└── Makefile                         docker-compose shortcuts
```

The frontend is run locally with `pnpm dev` (port 3000); Docker Compose runs MongoDB and the API.

---

## 3. Backend

### 3.1 Routes

All entity access goes through one generic route group:

| Method | Path                            | Handler | Result                             |
| ------ | ------------------------------- | ------- | ---------------------------------- |
| GET    | `/collection/{collection}`      | GetAll  | `200` array of documents, or `400` |
| POST   | `/collection/{collection}`      | Post    | `201` the created document         |
| GET    | `/collection/{collection}/{id}` | GetByID | `200` document, `404`, or `400`    |
| PUT    | `/collection/{collection}/{id}` | Put     | `200` the replaced document, `404` |
| DELETE | `/collection/{collection}/{id}` | Delete  | `204` no body, `404`               |
| GET    | `/references/{collection}/{id}` | GetReferrer | `200` `{"referencedBy": null}` or the first referrer, `400`, `404` |

`{collection}` must be in the allow-list in `collection/middleware.go`; otherwise `404`. **This list is the one backend change needed for each new entity type.**

The allow-list matches `DATA-MODEL.md`. The backend stays schema-less: it doesn't validate document contents and doesn't know what `kind` means.

| Collection  | Holds                                                                                  |
| ----------- | -------------------------------------------------------------------------------------- |
| `tile_defs` | Terrain definitions (`kind: 'terrain'`)                                                |
| `items`     | Item, weapon and armor definitions (`kind: 'item'`, `'weapon'`, `'armor'`); list with `?kind=` |
| `entities`  | Object and portal definitions, told apart by `kind`; list with `?kind=`                |
| `monsters`  | Monster definitions (`kind: 'monster'`, `DATA-MODEL.md` 1.3)                           |
| `merchants` | Merchant definitions (`kind: 'merchant'`, `DATA-MODEL.md` 24): what a merchant is (its `merchantType`, a `trainer` included, `DATA-MODEL.md` 24.5); stock and prices are per placement. |
| `zones`     | Zones (terrain grid, placements, exits)                                                |
| `sprites`   | Sprite art: 16×16 pixel sprites that defs reference by `_id` (`DATA-MODEL.md` 1.2)     |
| `zone_specs` | Zone specs: requests for a generated zone, read by the zone skill. Tools only.        |
| `difficulty_configs` | Difficulty configurations: level, a monster pool and encounter chance, and per-group material tables; zones and specs reference one by `_id` (`DATA-MODEL.md` 2). |
| `loot_tables` | Item pools (`kind: 'pool'`) and loot tables (`kind: 'loot'`), `DATA-MODEL.md` 10; list with `?kind=`. The game loads them to roll loot ([Currency 18]). |
| `tags`      | Tags, one document per tag, unique on `tag` (`DATA-MODEL.md` 1.7). Defs and sprites hold the values. Tools only. |
| `themes`    | Themes: the defs that suit a kind of zone, listed by `_id` (`DATA-MODEL.md` 2.6). Tools only. |
| `races`     | Races: base and creation limits per attribute, starting age, traits, starting skills, tags (`DATA-MODEL.md` 15). The game reads them to create a character. |
| `spell_effect_types` | Spell effect types: name, description and tags (`DATA-MODEL.md` 16). |
| `spell_effects` | Spell effects: one or more types (`typeIds`) and who they apply to (`DATA-MODEL.md` 16). |
| `spells` | Spells and prayers: mana cost, target, range, duration and the effects they cast with an amount each (`DATA-MODEL.md` 23). |
| `skills`    | Character skills: the weapon types each covers (`DATA-MODEL.md` 17). |
| `traits`    | Character traits: their spell effects and the tags they prohibit (`DATA-MODEL.md` 18). |
| `ethos`     | Ethos: what one stands for and the tags it prohibits (`DATA-MODEL.md` 19). |
| `deities`   | Deities: their ethos and the traits they give as boons (`DATA-MODEL.md` 20). |
| `classes`   | Classes: tier, cost, connected classes, and the skills, traits and ethos they are made of (`DATA-MODEL.md` 21). |
| `npcs`      | NPCs: characters authored in full (race, classes, level, attributes, skills, deity), which the player can recruit (`DATA-MODEL.md` 22). |
| `events`    | **Reserved, unused.** Kept only in case reusable interaction templates are ever saved. |

#### List query params (`GET /collection/{collection}`)

With no params it returns the whole collection, as before. The response body is always a plain JSON array; the number of documents matching the filter (ignoring `limit`/`offset`) is in the `X-Total-Count` header (exposed through CORS).

| Param               | Meaning                                                                                                                                 |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| any other `field=v` | Equality match on that field. `?kind=object`. Repeat the param for "any of": `?kind=object&kind=portal`.                                |
| `sort=name`         | Sort ascending; `sort=-name` descending. One field. Default is `_id` ascending, which is also used as a tiebreaker so paging is stable. |
| `limit=n`           | Integer 1 to 1000. If omitted there is **no limit**, so existing callers are unchanged.                                                 |
| `offset=n`          | Integer >= 0.                                                                                                                           |

- Filter values are always strings straight from the URL, so they can never carry a Mongo operator. `?isWalkable=true` will **not** match a boolean field; typed matching is added when something needs it.
- Field names (filter and sort) must match `^[A-Za-z_][A-Za-z0-9_.]*$` (dotted paths allowed, no `$`).
- `_id` is the exception: its values must be valid ObjectID hex and are converted, since they are stored as ObjectIDs.
- `sort`, `limit` and `offset` are reserved, so a document field with one of those names can't be filtered on.
- Bad params return `400` with `{"error": "invalid query: ..."}`.

#### Reference check (`GET /references/{collection}/{id}`)

Answers "does any other document point at this one?" so the frontend can warn before a delete ([Backend 5], [Tools 20]). It returns `{"referencedBy": null}` or `{"referencedBy": {"collection", "_id", "id", "name"}}` (plus `cell`, `"x,y"`, when a zone's placement stack is the referrer)`: the **first** referrer found, not a list. A malformed `id` is `400`; it does not check that the document exists.

- **The backend knows the reference map** (`referenceSources` in `collection/references.go`): for each collection, which fields in which collections hold its `_id`s. This is a deliberate exception to the schema-less rule (section 10); it lists reference fields only. A schema that gains a reference field needs a line there, like the allow-list.
- Direct references only, covered today: a def's `spriteId` (monsters included), an item's `litSpriteId` and an object's `altLook.spriteId`; a merchant's `spriteId` ([Merchants 4]); a monster's `terrainIds`, which point at terrain defs ([Monsters 11]); a difficulty configuration's `monsterIds`, which point at monsters ([Tools 27]); an item pool's `entries` (an `itemId`, or a `poolId` naming another pool) and a loot table's `draws` (`poolId`) ([Currency 15]); a monster's `lootTableId` ([Currency 16]); a theme's `terrainIds`, `objectIds`, `portalIds`, `itemIds` and `monsterIds` ([Tools: Zone Specs 9]); a zone spec's `themeId` ([Tools: Zone Specs 12]); a spell effect's `typeIds` ([Spell Effects 2]); a spell's `effects.effectId` ([Spells 3]); a trait's `effectIds` ([Traits 2]); a deity's `ethosIds` and `traitIds` ([Deities 2]); the `skillId` of a skill check condition ([Character Skills 13]; `failActions` are searched wherever `actions` are); a race's `traitIds` and `skillIds` ([Races 8]); a class's `connectedIds`, `skillIds`, `traitIds` and `ethosIds` ([Classes 7]); an NPC's `raceId`, `classes.classId`, `skills.skillId`, `deityId`, `spellIds` and `inventory.itemId` ([NPCs 3], [NPCs 5]); an NPC listed in an innkeeper placement's `recruits` (found by the placement search, [NPCs 4]); the classes and skills a trainer placement names (`classIds`, `skillIds`, the same search, [Trainers 7]); the `itemId` / `defId` inside a def's interactions (HAS_ITEM, GIVE_ITEM, TAKE_ITEM, SPAWN); and a tile def painted into a zone's `terrain` (a custom query, since plain equality only looks one array level deep); and an object, item or portal def placed in a zone, or a zone that a portal placement leads to, or a merchant def, or a loot table a `GIVE_LOOT` value or a merchant's `stock` names (`placedTargets` in `references.go`; a zone's own placements are skipped when the target is that zone). Placements are keyed by dynamic `"x,y"` cells, which a query path can't name, so the backend loads the zones and searches each cell's placements for the `_id` string at any depth (stack, `contents`, `customValues`). It is checked after the field sources above.
- **Not covered yet:** zones' `edgeExits` (the schema and builder don't have them yet) and `events`, which answer `null` even when used. Treat `null` as "no referrer among the covered fields", not "safe to delete".

### 3.2 Document identity

- The MongoDB `_id` is an **ObjectID generated by the server** on create. The URL's `{id}` segment is always that `_id` as a 24-character hex string.
- Handlers parse it with `primitive.ObjectIDFromHex`; a malformed value returns `400 invalid id`.
- The payload's own `_id` is stripped on create and replace, so clients cannot choose or change keys.
- `updated_at` is set server-side (UTC) on every write.
- PUT is a **full replacement** (`FindOneAndReplace`, returning the new document). Any field missing from the body is removed. There is no PATCH.
- Most documents also carry their own `id`, a business key entered by hand. It predates the Mongo `_id` (it began as a shorthand for things like tile
  defs, before a hex code was used for each terrain tile in a zone), and it is meant to be more stable than `_id`: see section 3.4.

### 3.3 Error mapping

The repository returns sentinel errors; `handler.fail` maps them once:

| Error          | HTTP                          |
| -------------- | ----------------------------- |
| `ErrInvalidID` | 400                           |
| `ErrNotFound`  | 404                           |
| `ErrDuplicate` | 409                           |
| anything else  | 500 (logged, generic message) |

All error bodies are JSON: `{"error": "..."}`. A `409` also carries `"field"`, the field whose unique index refused the write (`id`, or a terrain's `code`), read from Mongo's duplicate key message (`DuplicateError` in `repository.go`). The forms' shared error handler (`lib/utils/errorHandler.ts`) shows the message on that field.

### 3.4 Two kinds of "id"

| Field | Who owns it        | Purpose                                                                                                                                |
| ----- | ------------------ | -------------------------------------------------------------------------------------------------------------------------------------- |
| `_id` | Server (ObjectID)  | Technical key: URLs, API calls, React keys, selection state, references between documents. Users never see it.                         |
| `id`  | User (e.g. `GOLD`) | Business key: unique per collection, stable and rarely changed. Game logic and promotion may match on it. Not the display text.         |

What people see is the document's `name` (in the UI, and in the game's text for the player), not its `id` (owner, 2026-11-27). `id` is the more stable key of the two: a copied or restored document gets a new `_id` but keeps its `id`. Renaming an `id` is a deliberate change; anything that matches on it breaks until it is updated.

`ErrDuplicate` only fires if MongoDB has a **unique index** on `id` for that collection. The code does not create indexes today (see Known gaps).

Note: I once added an index by hand on `tile_defs` only, and it is gone (the database has been flushed or recreated since). **Every collection now has a unique `id_unique` index on `id`**, in the real database and the sandbox (created with `make db-indexes` and `make sandbox-indexes`, section 6.3, [Infra 7]; checked by hand 2026-10-30). `_id` is still the storage key; `id` is the business key, filled in by hand. There is no base code to keep the indexes up to date in the way a migration file is used, so a recreated or reset database needs the make target run again.

### 3.5 Other

- CORS allows `http://localhost:3000` and `http://127.0.0.1:3000`, plus `:3001` for the sandbox UI (section 6.0). Hard-coded in `server.go`.
- No authentication. This is an internal tool.
- JSON numbers decode into `bson.M` as `float64`, so `1` is stored as the double `1.0`. It round-trips to JSON as `1`; it only matters when inspecting data in Compass or querying by integer type.

---

## 4. Frontend

### 4.1 Data layer (`lib/services`)

`client.ts` is a shared Axios instance (`NEXT_PUBLIC_API_URL`, 10 s timeout, JSON headers).

`collection.ts` exposes `collectionService`, generic over the document type:

```ts
collectionService.fetch<T>(collection); // GET list
collectionService.get<T>(collection, _id); // GET one
collectionService.create<T>(collection, data); // POST
collectionService.put<T>(collection, _id, data); // PUT (replace)
collectionService.delete(collection, _id); // DELETE
```

Every read/write returns `StoredDoc<T>` = `T & { _id: string; updated_at: string }`. One service handles every collection; the type parameter is chosen per call.

`tags.ts` wraps `create` and `put` as `taggedService`, used by the def and sprite create and edit pages: any of the document's `tags` that isn't in the `tags` collection is created first, then the document is saved. The input is `TagInput` (`FormInput` type `tags`, added to a form with `tagField()`).

### 4.2 Generic hooks (`hooks/`)

| Hook                     | Responsibility                                                                                                                      |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------- |
| `useCollection<T>(name)` | Fetch all documents on mount; exposes `items`, `isLoading`, `error`, `refresh`.                                                     |
| `useCreateRecord`        | react-hook-form + zod resolver; calls an injected `createFn`; toast, reset, redirect; maps server errors onto form fields.          |
| `useEditRecord`          | Loads one document, maps it into form values (`handleFetchCallback`), submits via an injected `updateData`, redirects.              |
| `useDeleteRecord`        | Owns the confirmation-modal state and delete call; shows toasts; calls `onSuccess` (the list page passes `refresh`). Keys on `_id`. |

The hooks take their service functions as parameters rather than importing them, so they stay entity-agnostic.

### 4.3 Configuration-as-code forms

Forms are described as data, not hand-written JSX:

1. **Schema** (`schemas/<entity>Schema.ts`): a zod schema is the source of truth for validation and the form's TypeScript type.
2. **Field config** (`app/<entity>/fields.ts`): a `FormField<T>[]` array. Each entry names a schema key and says how to render it (`type`, `label`, `placeholder`, `required`, `inputWidth`, `inputAttrs`, `colorKind`, `options`).
3. **`FormInput`** renders one field based on `type`: text/number/email/password, textarea, checkbox, select (via `Controller`), or `color` (the swatch picker, via `Controller`).
4. **Layouts**: `CreateFormLayout` (card, breadcrumbs, submit/cancel) is reused by `EditFormLayout`, which adds loading and error states.

Additional note: The idea of using Configuration-as-code form style here is that my experience with most forms has been pretty uniform when it comes to
CRUD applications. There will certainly be non-standard CRUD aspects such as the map/zone builder which require more sophisticated techniques. But for
anything dealing with basic fields and storage, the various hooks and pre-built elements will be used and/or ported over from a pre-existing codebase.

Notable conventions:

- `FormField.inputAttrs` forwards native attributes (`maxLength`, `min`, `step`, ...) to the input. `inputWidth` is a design-system choice (a CVA variant), kept separate from HTML attributes.
- Number inputs are converted with `register(..., { setValueAs })`, mapping an empty string to `undefined` so optional numbers validate cleanly. The zod schema uses plain `z.number()`, not `z.coerce`.
- Empty optional text is stored as absent (`optionalText` transforms `''` to `undefined`).

### 4.4 Tailwind colors stored as data

Tile `color` and `bg` are stored as Tailwind class strings (e.g. `text-emerald-400`, `bg-emerald-950/60`) because the game renders them directly.

- `ColorPicker` builds class names at runtime from `lib/types/colorPalette.ts` (hues, shades, opacities).
- Tailwind only emits classes it can see as whole strings, so `globals.css` has `@source inline(...)` safelist lines. **The palette file and those CSS lines must stay in sync.**
- Each `@source inline(...)` must stay on one line; Prettier's wrapping breaks Tailwind's parser, hence `/* prettier-ignore */`.
- **The game's CSS needs the same safelist**, or stored classes render uncolored there.

### 4.5 Entity UI pattern (tile definitions)

`app/tile-definitions/` is the reference implementation:

```
page.tsx            list: tile grid + sticky inspector + delete modal
create/page.tsx     create form
[id]/edit/page.tsx  edit form (the [id] segment is the document's _id)
fields.ts           shared field config for create and edit
layout.tsx          wraps the section in CrudLayout (title bar)
```

The list is a visual grid (`TileCard` + `TileGlyph`) rather than a data table, because tiles are visual. Interaction model: click selects, the right-hand inspector (`TileInspector`) shows details and Edit/Delete, double-click opens edit. The inspector column is reserved and `sticky`, so selecting never reflows the grid. `TileGlyph` is the single place that draws a def: its sprite when it has a `spriteId` that exists, otherwise its glyph. It finds sprites through `SpritesProvider` (root layout), which loads the `sprites` collection once and refetches on each route change.

A text-heavy entity (e.g. characters) could reuse `useCollection` and the same create/edit pages with a table view instead of a grid.

### 4.6 Navigation

- Top-level sections live in `MainNavbar` (`URLS` constants in `lib/constants/urls.ts`).
- Create/edit screens use `Breadcrumbs` (passed down via `CreateFormLayout`/`EditFormLayout`) and a Cancel button.
- `CrudLayout` has an optional subnavbar for domains with sibling sections. The zone section uses it for Zones, Zone Specs, Themes, zone review and Difficulty; a section's child routes inherit it through the layout.
- Subnavbar- There is a concept of a subnavbar for CRUD apps which is a carry over from an older code base that had more entities (e.g. the indentity section
  possessed users, permissions and roles). The idea can be used here if we have a domain with other entities living under it.

---

## 5. Data contract with the game

- The shared types are `lib/types/core.ts`, `defs.ts`, `gear.ts` (weapons and armor), `interactions.ts`, `map.ts` (zones, placements), `difficulty.ts`, `currency.ts`, `loot.ts` (item pools and loot tables) and `race.ts` (races) and `spellEffect.ts` (spell effects and their types) and `spell.ts` (spells) and `skill.ts` (character skills) and `trait.ts` (traits) and `ethos.ts` (ethos) and `deity.ts` (deities) and `characterClass.ts` (classes) and `npc.ts` (NPCs) (listed together in `lib/types/shared.ts`) and are the game's types too (`TileDef`, `Zone`, `Placement`, `Interaction`, `Position`, ...): the game imports them through a `@shared/types` path alias to `shared.ts` ([Game 10]), so there is one copy. **They must stay types-only** (the game imports them with `import type`; runtime helpers are copied into the game) **and the two repos must sit side by side.** A change here can break the game's `tsc -b`. Tools-only types (`sprite.ts`, `zoneSpec.ts`, `zoneReview.ts`, ...) are not in that list on purpose, and nothing in it imports them. A new shared area (inventory, character) gets its own file and a line in `shared.ts`, not an entry in `map.ts` ([Debt 2]).
- The tool's `tileDefinitionSchema` covers a subset of `TileDef`. Not yet in the form: `type`, `spriteCoords`.
- Planned change: a zone's `terrain` (`string[][]`) should reference tiles by Mongo `_id`, not the legacy `T001` keys. The game's map/tile loaders will need to resolve by `_id`.
- Things on the map (objects, items) and their interactions live in a zone's `placements`, keyed by `"x,y"`, not in an `events` collection. See `DATA-MODEL.md`.

---

## 6. Running locally

```bash
# MongoDB + API (needs a .env with MONGODB_URI, MONGO_DATABASE, MONGO_TIMEOUT)
make docker-up

# Frontend
cd frontend
pnpm install
pnpm dev          # http://localhost:3000, needs NEXT_PUBLIC_API_URL=http://localhost:8080
```

Makefile targets: `build`, `docker-up`, `docker-down`, `docker-restart`, `rc-build`, `rc-down`, `rc-restart` (the `rc-*` ones act on the API container only), `db-backup` and `sandbox-refresh` (section 6.2), `db-indexes` and `sandbox-indexes` (section 6.3), `promote-sprites` and `backfill-sprite-status` (section 6.4).

### 6.0 Sandbox stack

A second, disposable API + MongoDB that runs alongside the real one, so generated or experimental data never touches real content. It is its own compose project in `docker-compose.sandbox.yml`; the real `docker-compose.yml` is untouched.

| | Real | Sandbox |
| --- | --- | --- |
| Compose file | `docker-compose.yml` | `docker-compose.sandbox.yml` |
| Project name | `ragged-crown-tools` | `ragged-crown-tools-sandbox` |
| Containers | `rc_mongodb`, `rc_tools` | `rc_mongodb_sandbox`, `rc_tools_sandbox` |
| API port | 8080 | 8081 |
| Mongo host port | 27017 | none (reachable only from the API over the compose network) |
| Volume | `rc_mongo_data` | `rc_mongo_data_sandbox` |
| Env file | `.env` | `.env.sandbox` |

- `.env.sandbox` is created by hand (copy `.env`, then change `MONGO_DATABASE` and the Mongo credentials; the host in `MONGODB_URI` resolves inside the sandbox's own network, so `mongodb` works, but `rc_mongodb_sandbox` is preferred because it fails loudly instead of reaching real data if the API is ever attached to the wrong network). It must be git-ignored and is never read or committed by Claude.
- Targets: `make sandbox-up`, `sandbox-down`, `sandbox-restart`, `sandbox-rc-restart` (rebuild the sandbox API only), `sandbox-reset` and `sandbox-refresh` (rebuild the sandbox from the real database, section 6.2). **`sandbox-reset` deletes the sandbox database volume** (`down -v` on the sandbox project only; it cannot touch the real volume). Confirm before every run.
- The sandbox starts empty. Both stacks have the unique index on `id` (section 6.3), so a duplicate `id` returns `409` in either; after `sandbox-reset` run `make sandbox-indexes` again. A backup of the real database can be restored into it (section 6.2).
- **Pointing things at it:** the MCP uses `RC_API_URL=http://localhost:8081`. The sandbox UI is `pnpm dev:sandbox` (in `frontend/`), on **:3001**, so it runs next to the normal `pnpm dev` on :3000. The script points it at the sandbox API (`NEXT_PUBLIC_API_URL=http://localhost:8081`) and gives it its own build folder, `.next-sandbox` (git-ignored; set through `NEXT_DIST_DIR` in `next.config.ts`), because Next allows only one `next dev` per folder.
- **CORS for the second UI:** the API allows `localhost:3001` and `127.0.0.1:3001` as well as :3000. The list is still hard-coded in `server.go` (Known gap 6). After changing it, `make sandbox-rc-restart` rebuilds the sandbox API; the real API only picks it up on its next rebuild, and doesn't need it.
- **`tsconfig.json`** lists `.next-sandbox/types` and `.next-sandbox/dev/types` in `include`. Next adds them itself the first time the sandbox UI starts (and reformats the whole file while doing so), so they're committed to keep it from rewriting the file.

Verification: use `pnpm exec tsc --noEmit` in `frontend/` as the source of truth for types. Editor squiggles in a monorepo can be stale TS-server project issues rather than real errors.

### 6.1 MCP server (`mcp/`)

A small local tool that lets Claude read the data in the database through the API, and write to the **sandbox** only (section 6.0). It is a client of the Go API over HTTP and never connects to MongoDB itself. The read tools work on both stacks. The write tools (create and replace) exist in the code for both, but a Claude Code permission deny rule in `.claude/settings.json` (`mcp__ragged-crown__create_doc`, `mcp__ragged-crown__replace_doc`) removes them from the real server's tool list, so Claude cannot call them there. That guard covers Claude Code sessions only. There is no DELETE: cleaning up generated data is `make sandbox-reset`. Tracked on the Trello list "Infrastructure" ([Infra 1] to [Infra 10]), including the sandbox stack, backups and integrity checks.

| Tool              | Calls                                | Notes                                                                                                                                           |
| ----------------- | ------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `list_collection` | `GET /collection/{collection}`       | Optional `filters` (string equality, array = "any of"), `sort`, `limit`, `offset`. Returns `total` (from `X-Total-Count`), `returned`, `items`. |
| `get_doc`         | `GET /collection/{collection}/{_id}` | Takes the Mongo `_id` (24 hex characters), not the business key `id`.                                                                            |
| `find_references` | `GET /references/{collection}/{_id}` | The first document that points at this one, or `referencedBy: null` (section 3.1). `null` is not "safe to delete". Read-only, works on both stacks. |
| `create_doc`      | `POST /collection/{collection}`      | Create only. Sandbox only. Validated (see below). Errors such as `409` for a duplicate `id` come back readable.                                 |
| `replace_doc`     | `PUT /collection/{collection}/{_id}` | **Replaces the whole document** (Known gap 1): send the full document, normally from `get_doc`. Sandbox only. Validated (see below).            |

- Code is one file, `mcp/src/index.ts`. The collection names are a copy of the backend allow-list (`middleware.go`); add a new collection to both.
- The API address comes from `RC_API_URL` (default `http://localhost:8080`). A future sandbox API would be another value here.
- **Write validation.** `create_doc` and `replace_doc` check the document with the frontend's zod schemas (`frontend/src/schemas/contentSchemas.ts`, `zoneSchema.ts`), imported as they are, not copied. `tile_defs` takes `kind: terrain`, `items` takes `item`, `weapon` or `armor` (weapons and armor use the `item` sprite category), `entities` takes `object` or `portal`, `monsters` takes `monster` (sprite category `monster`), `merchants` takes `merchant` (sprite category `object`, [Merchants 4]); a wrong `kind` is rejected first. `sprites` uses `spriteSchema`, `zone_specs` uses `zoneSpecSchema` (the skill marks a spec `processed` with `replace_doc`), `difficulty_configs` uses `difficultyConfigSchema` ([Tools 25]; its `monsterIds` must name monsters that exist, aren't unique and are at most the configuration's `level`, [Tools 27]), `loot_tables` uses `lootDocSchema` (`lootSchema.ts`, by `kind`; an entry's `itemId` must be an item, weapon or armor, with qualifiers that suit it, and an `amount` on any item ([Merchants 5]); every `poolId` must be a pool; and a pool that would contain itself at any depth is refused, [Currency 15]), and `zones` uses `zoneSchema`, `tags` uses `tagSchema`, and `themes` uses `themeSchema`, and `races` uses `raceSchema` (standard-valued attribute fields are dropped; a base must lie between its min and max, [Races 6]; each of its `traitIds` and `skillIds` must exist, [Races 8]), `spell_effect_types` uses `spellEffectTypeSchema` and `spell_effects` uses `spellEffectSchema` (each of its `typeIds` must exist, [Spell Effects 2]), `spells` uses `spellSchema` (each of its effects must exist, and its tags, [Spells 3]), `skills` uses `skillSchema` ([Character Skills 2]), `traits` uses `traitSchema` (each of its `effectIds` must exist, and its `prohibitedTags` must be tags that exist, [Traits 2]), `ethos` uses `ethosSchema` (the same tag check on both its lists, [Ethos 2]), `deities` uses `deitySchema` (each of its `ethosIds` and `traitIds` must exist, [Deities 2]), `classes` uses `characterClassSchema` (everything its four lists name must exist, it can't be connected to itself, and its tags and `prohibitedTags` are checked like a trait's, [Classes 7]), `npcs` uses `npcSchema` (its race, classes, skills and deity must exist; each gear entry must be an item, weapon or armor that exists, with a quantity within its `maxQuantity`, qualifiers that suit it and a slot it fits, `slotsFor` in `lib/constants/npc.ts`, [NPCs 3]; its `spellIds` must be prayers, and only with the CLERIC class, [NPCs 5]) (each `_id` in a theme's lists must exist and be the list's kind: terrain, object, portal, monster, and item, weapon or armor for `itemIds`; refused with its path, `objectIds.2`, [Tools: Zone Specs 9]). A zone spec's `themeId` must be the `_id` of an existing theme ([Tools: Zone Specs 12]). A def's or sprite's `tags` must each already be in the `tags` collection ([Tools: Zone Specs 13]); a missing one is refused with its path (`tags.0`). A zone's or a zone spec's `difficultyId` must be the `_id` of an existing difficulty configuration, looked up on the API the write goes to ([Tools 26]). `events` is a placeholder and is not validated. What is sent is the parsed copy (the shape the frontend would save). **Rules the forms enforce and the stored schemas don't** ([Infra 15]): `create_doc` refuses a def (terrain, item, weapon, armor, object, portal) with no `id`; both tools refuse a def whose `glyph.color` or `glyph.bg` isn't in the palette (`lib/types/colorPalette.ts`, the same set as the Tailwind safelist, section 4.4; any other class renders uncoloured, in the game too); and both refuse an `isCurrency` item whose `id` isn't a currency in capitals, such as `GOLD` (`currencyIdProblem` in `lib/constants/currency.ts`, [Currency 4]), a `SWITCH_LOOK` action on a def that has no `altLook` or isn't an object (`secondLookProblem` in `lib/constants/objects.ts`, [Interactions 22]), a monster whose `lootTableId` isn't a loot table that exists, and a `GIVE_LOOT` custom value whose `tableId` isn't one ([Currency 16]), and a missile or thrown weapon with no `range` (`weaponRangeProblem` in `lib/constants/gear.ts`, [Combat 35]), and ammo (`ammoType`) with no `maxQuantity` (`ammoProblem` in `lib/constants/items.ts`, [Inventory 53]; ammo takes a quality and no material), and a moveable object with no `weight` (`moveWeightProblem` in `lib/constants/objects.ts`, [Tools 31]), and a quest item that has a `value` (`valueProblem` in `lib/constants/currency.ts`, [Merchants 2]), and an item whose uses aren't `on: USE` with item-use actions, a `LIGHT` action or `litSpriteId` with no `light`, or `LIGHT` / `REFILL_LIGHT` on any other def (`itemUseProblems` in `lib/constants/items.ts`, [Interactions 20]). Their messages join the schema's list. **Unknown top-level keys** are still stripped by zod, but each one is now named in a `Warnings:` block next to the stored document (`_id` and `updated_at` are ignored; nested keys aren't checked). **A sprite can be sent as `rows`** ([Infra 20]): `create_doc` and `replace_doc` for `sprites` accept `rows`, 16 strings of 16 characters (`0`-`F` palette index, `.` empty; the sprite builder's text form), in place of the 256-entry `pixels` array. The tools turn them into `pixels` with the frontend's own `parseSpritePixels` (`lib/utils/sprite.ts`, which therefore imports relatively, like `spriteSchema`), refuse a wrong row count, a short row or a stray character with its row and column, and refuse `rows` together with `pixels`. The reply shows the stored sprite as `rows`, about 25 lines instead of 260. Reads are unchanged. **A zone can be sent as `terrainRows`** ([Infra 23]): `create_doc` and `replace_doc` for `zones` accept `terrainRows`, one string per row with a terrain def's two-letter `code` for each cell (`gr sw wf`, spaces optional; `code` is unique across `tile_defs`, DATA-MODEL.md 1.3), in place of the `terrain` array of `_id`s. The tools look the codes up on the API they write to (so the sandbox MCP resolves sandbox data), expand them into `terrain` before the zone schema runs, and refuse an unknown code or a ragged row with its row and `x`. The reply shows `terrainRows` when every cell's terrain has a code. Stored zones are unchanged (`_id`s); `get_doc` on a zone still returns `terrain`. **A zone can also carry `fills`** ([Infra 23]): `[{ def, from: "x,y", to: "x,y" }]`, a rectangle of one def (its user-facing `id`; an object, portal or item), corners inclusive. The tools expand each fill into one new placement, with a fresh `uid`, on top of every cell it covers, after any explicit `placements`, in the order the fills are listed; they refuse an unknown or ambiguous `def`, a bad corner, a corner outside the map, and a def that would sit directly on top of itself. A fill makes **new** placements only (it can't carry `contents`, `destination` or `customValues`, and a redo keeps unchanged placements as full objects so their `uid`s survive). **A zone can be changed without resending it** ([Infra 23]): `replace_doc` takes `changes` instead of `doc` (exactly one of them; zones only). The MCP reads the stored zone, applies the changes, and sends the same full `PUT` as before, so the backend is unchanged. `changes` holds `remove: [{ from, to?, def? }]` (a rectangle; with `def` it drops that def's placements from each cell, without it clears the cells; a remove that matches nothing is refused), `add: { "x,y": [placement] }` (new placements on top of a stack, `uid` made if missing), `fills`, and any top-level field to overwrite (`null` deletes it, `terrainRows` replaces the terrain; `terrain` and `placements` are refused). Applied in the order remove, add, fills. Placements not named are never touched, so their `uid`s stay. **The reply shows placements by def `id`** (`placementsByDef`: `"x,y": ["WOODEN_WALL", "CHEST (contents x2)"]`, with a note of any `contents`, `destination`, `customValues`, `interactions` or `quantity`), without `uid`s; it is a view, not something to send back (`get_doc` still returns the stored form). **Every zone write checks its placements:** no `flagName` is used twice in the zone, contents included (the zone schema, DATA-MODEL.md 4.9; the reply's `placementsByDef` shows it as `flag name '...'`); the `defId` of each placement, contents included, must exist and have the kind the placement says ([Infra 23]); a `SPAWN_MONSTER` custom value's groups must each name an existing monster (`groups.N.defId`, [Combat 7]); a merchant placement's `stock` must be an item pool that exists whose every item (nested pools included) suits the merchant's type (`merchantStockProblem`, [Merchants 5]), and `stock`, `isFixedStock`, `priceAdjustment`, `maxCurrency` and `rooms` are refused on any other kind of placement; `rooms` and `recruits` only an innkeeper may carry (each recruit's `npcId` must be an NPC that exists, [NPCs 4]), `drinks`, `meals` and `rumors` only a barkeep, and an innkeeper or a barkeep may carry no `stock` ([Merchants 7], [Merchants 8]); only a trainer may carry `name`, `greeting`, `classIds`, `skillIds` and `maxLevel`, and it may carry no `stock` either: each class and skill must exist, and each skill must belong to one of the placement's classes ([Trainers 7]); a `REMOVE_OBJECT` custom value's `targetUid` must be the `uid` of an object placement in the same zone ([Interactions 14]); a `GIVE_CURRENCY` custom value's `amounts` may only name the currencies, each a whole number of 1 or more, and its `target` is `character` or `party` (checked by the zone schema, [Currency 6]); a placement's own interactions have the items and NPCs their conditions name checked, and `ENTER` is refused on anything but a portal, on a placement or a def ([Tools: Portals 9]); not covered: a portal's destination zone, and anything else in a placement's own interactions, The same check refuses a def directly on top of itself in a stack, whichever way the placement got there (`doc`, `add` or a fill), as DATA-MODEL 3 says the builder does; a stored zone that already breaks it is refused on its next write until the duplicate is removed (a `remove` with the `def` clears it, since removes run first). **Qualifiers are checked against the def** ([Skills 19]): a `qualifiers` on a weapon or armor placement, on a placement's custom value (`GIVE_ITEM` or `SPAWN`, by the value's `itemId` or `defId`), or on a def's `GIVE_ITEM` or `SPAWN` action must name a def that is a weapon or armor, and a set `material` must be one the def's `type` allows (`qualifierProblem` in `lib/constants/gear.ts`, from the same category tables the pickers use). A plain item, or a material that doesn't suit the type, is refused with its path (`placements.3,4.0.qualifiers: material 'wood' doesn't suit a sword (allowed: iron)`). A blank field has nothing to check, and a custom value with no item named is skipped. Quality and material are not part of the def, so a weapon or armor def is still created plain. The reply's `placementsByDef` shows them (`LONG_SWORD (good iron)`, `random` for a field left unset). No separate tool: the deny rules in `.claude/settings.json` are per tool name, so a new write tool would be live on the real server until it had its own entry. **References must exist** ([Infra 14]): before a def is written, the tools look up its `spriteId`, an item's `litSpriteId`, an object's `altLook.spriteId`, a monster's `terrainIds` (each must be a `terrain` def, [Monsters 11]), the `itemId` of HAS_ITEM and TAKE_ITEM and of every item in a GIVE_ITEM's list (a def's, and a placement's custom value, [Interactions 18]), and the `defId` of SPAWN, with one `GET` each on the same API the write goes to (so the sandbox MCP checks sandbox data). A missing or malformed `_id` is refused with its path (`interactions.0.actions.1.itemId: no item with _id ...`); a SPAWN whose target has a different `kind` than the action says is refused; and a sprite must be in the def's own category (the forms only offer those). Custom actions and conditions carry no value, so they have nothing to look up (a custom skill check still names its skill). A skill check's `skillId` must be a skill outside the `weapons` category, and `failActions` are checked like `actions` ([Character Skills 13]). Not covered: zones, and TELEPORT's destination zone. Not enforced, on purpose: a container's `maxDepth` above 3 (the engine clamps it) and duplicate interaction `id`s within a def (deferred to the object skill).
- **No build step, but it runs through `tsx`.** The frontend's schema files import each other without file extensions, which Node's own type stripping can't resolve, so the MCP is launched with `tsx` (a devDependency of `mcp/`). `.mcp.json` runs `node mcp/node_modules/tsx/dist/cli.mjs mcp/src/index.ts` from the repo root (that path is why it is spelled out), and `pnpm start` runs `tsx src/index.ts`. `node` is whichever Node is first on the PATH. `erasableSyntaxOnly` stays in `tsconfig.json` as a habit, no longer a requirement.
- `mcp/tsconfig.json` uses `module: esnext` / `moduleResolution: bundler` (the frontend's extensionless imports need it) and one `paths` entry mapping `@/lib/types` to `frontend/src/lib/types/shared.ts`. Mapping all of `@/*` would pull the whole UI into the MCP's typecheck through the types barrel. If a schema file ever gains a *runtime* `@/` import, `tsx` won't resolve it either.
- Formatting uses the frontend's Prettier config: `cd frontend && pnpm exec prettier --config .prettierrc.cjs --write ../mcp/src/index.ts`.
- Local only. The API has no auth, so this must not be exposed beyond localhost (see section 10, "Before any deploy").

```bash
cd mcp
pnpm install
pnpm typecheck    # tsc --noEmit
pnpm start        # speaks MCP over stdio; normally launched by Claude Code, not by hand
```

Claude Code reads `.mcp.json` when a session starts and asks for approval of a project server the first time; `/mcp` shows its status. The API must be running (`make docker-up`) or the tools return "Cannot reach the API".

### 6.2 Backup and restore

```bash
make db-backup    # real database -> ~/databases/ragged-crown-tools/rc-<date>-<time>.archive.gz
```

- It runs `mongodump --archive --gzip` inside `rc_mongodb` and writes a dated BSON archive on the host, **outside the repo and outside the Docker volume**, so `docker compose down -v` cannot take it along. Override the folder with `BACKUP_DIR=...`. The archive is written as `*.partial` and renamed only if the dump succeeds.
- Every run adds a new file. Nothing is pruned; the dumps are tiny. Deleting old ones is manual.
- It dumps every database on the instance, not just `MONGO_DATABASE`.
- BSON keeps types exactly (the `float64` note in section 3.5 round-trips unchanged) and includes index definitions, so the `id_unique` indexes (section 6.3) travel with a backup.
- Backing up is read-only on the database. **Restoring is destructive; confirm every time**, and try it on the sandbox first, never first on real data.

Restore into the sandbox (the sandbox must be up):

```bash
docker exec -i rc_mongodb_sandbox mongorestore --archive --gzip \
  --nsFrom 'ragged_crown.*' --nsTo 'ragged_crown_sandbox.*' \
  < ~/databases/ragged-crown-tools/rc-<date>-<time>.archive.gz
```

- **The `--nsFrom`/`--nsTo` remap is required.** An archive stores each collection under its original namespace (`ragged_crown.tile_defs`), and `mongorestore` puts it back under that name on whichever server you point it at. Without the remap the data lands in a stray `ragged_crown` database inside the sandbox's Mongo, while the sandbox API reads `ragged_crown_sandbox` and still looks empty. (This happened on the first test.)
- The container name decides which server receives the data; the remap decides which database. Both must be right.
- Restoring over existing documents with the same `_id` skips them by default; `--drop` would replace the collections, so only add it deliberately.

**`make sandbox-refresh` does the whole thing in order** ([Infra 19]), so the steps and the remap don't have to be remembered:

```bash
make sandbox-refresh            # dry run: prints what would change, writes nothing
make sandbox-refresh APPLY=1    # does it
```

- **The dry run** compares the two databases through their APIs (`scripts/compare-databases.mjs`), matching documents by `id` (tags by `tag`). Per collection it shows how many documents will be added, which exist **only in the sandbox and will be lost**, and which have the same `id` but different content, where the real copy replaces the sandbox's. Promote or re-create anything wanted before applying.
- **`APPLY=1`** (`scripts/refresh-sandbox.sh`): backs up the real database (it restores that exact file, not "the latest"), runs `sandbox-reset`, starts the sandbox and waits until its MongoDB is healthy, runs `sandbox-indexes`, restores with the remap, then checks that the sandbox and real database hold the same documents and that each collection has its unique index (`id_unique`; `tag_unique` on `tags`).
- **The restore** adds `--nsInclude 'ragged_crown.*'`, because the archive holds every database on the instance (it includes `admin.system.version`) and only the app database should reach the sandbox.
- **It only ever writes to the sandbox.** The real stack gets one dump. It refuses if `.env.sandbox` is missing, if either MongoDB container isn't running, or if the two API addresses are the same, and it stops at the first failing step and names it. After a failure past the reset, run it again.
- **Destructive on the sandbox, so confirm every time:** `APPLY=1` is the same switch as `make promote-sprites`. Claude runs the dry run freely and `APPLY=1` only after an explicit go-ahead.
- The sandbox API and the MCP need no restart afterwards. `COLLECTIONS` in the script is another copy of the collection list (section 6.3); a collection missing from it is still restored, but left out of the report and the final check.

### 6.3 Indexes

```bash
make db-indexes                          # real database
make sandbox-indexes                     # sandbox
make db-indexes COLLECTIONS="new_thing"  # only the named collection(s)
```

Both pipe `scripts/ensure-indexes.js` into `mongosh` inside the container (`ragged_crown` and `ragged_crown_sandbox`; override with `REAL_DB` / `SANDBOX_DB`). The backend does not create indexes, on purpose: it stays a dumb store and is often left running between changes, so it is not a good moment to hook this to.

- **What it creates:** a unique index named `id_unique` on `id`, **per collection** (not per `kind`), for `tile_defs`, `items`, `entities`, `monsters`, `merchants`, `zones`, `sprites`, `zone_specs`, `difficulty_configs`, `loot_tables`, `themes`, `races`, `spell_effect_types`, `spell_effects`, `spells`, `skills`, `traits`, `ethos`, `deities`, `classes` and `npcs`. `tags` has no `id`: it gets `tag_unique` on `tag` instead. `events` is skipped: it is reserved and unused. `tile_defs` also gets `code_unique` on `code` (a terrain's two-letter grid key, DATA-MODEL.md 1.3), partial in the same way.
- **Partial:** the index only covers documents whose `id` is a string. `id` is optional, and without this every document lacking one would count as `null` and collide with the others.
- **Mongo lifecycle:** a collection comes into being on first insert or first `createIndex`, so there is no "table before index" order. The script can run on a brand-new empty database, and `ErrDuplicate` starts firing as soon as the index exists.
- **Idempotent, and fails soft:** re-running does nothing. A failure on one collection (typically existing duplicate `id` values, which block building a unique index) is printed and the others still run; the exit code is 1 if anything failed. Changing an index definition later is a deliberate drop and recreate, not something the script does.
- **When to run it:** after the sandbox is created or reset, after the real database is recreated, and after adding a collection. A restore from a backup brings the indexes back with it (section 6.2), so a restore alone doesn't need it.
- **New collections:** the collection list in the script is another copy of `validCollections` (with `middleware.go` and `mcp/src/index.ts`). Adding a collection means adding it to all three; section 7 step 2 is the reminder. `scripts/refresh-sandbox.sh` (section 6.2) keeps a fourth copy, but a collection missing there only drops out of its report and final check. A shared list that all of them read (a JSON file, say) is a possible later cleanup and would touch the backend, the MCP and the script.

### 6.4 Generating content with Claude (review flow)

Agreed 2026-10-29. All four steps work for **sprites** ([Skills 4]); promoting anything that references other documents is not built ([Skills 6]).

1. **Create in the sandbox.** Claude writes through the sandbox MCP (`create_doc`, `replace_doc`), so everything is validated by the frontend's zod schemas. Each generated document gets an `id`.
2. **Review in the sandbox UI.** Claude lists the `id`s it made. You look at them in the sandbox UI (`pnpm dev:sandbox`, on :3001, running next to the normal dev server; section 6.0).
3. **Fix or approve.** A fix is Claude replacing the same sandbox document, so the reviewer judges the same item each time. Back to step 2.
4. **Promote.** Only the `id`s that were reviewed are copied into the real database, with `make promote-sprites` (below). Never "everything in the sandbox".

**Zones follow the same loop** ([Skills 18]): the zone skill builds a zone with `status: review`; the owner approves it or sends it back with a note (`redo`) on the zone review page (Zones, Review Generated Zones) or from the zone's inspector in the builder; a redo round replaces the same zone, reading the zone's spec (same `id`) as the original request. The review fields are on the zone itself but tools-only (`ReviewedZone`, `lib/types/zoneReview.ts`, not the shared types), so the game's copy is unchanged. Zones can't be promoted yet (they reference sandbox `_id`s, [Skills 6]).

Why promotion is keyed on `id`: the server generates `_id` and strips any `_id` in a request, so a copied document always gets a new one, and `_id` can't link a sandbox document to its real twin.

- **Promotion is an upsert by `id`:** create it if the real database has no document with that `id`, otherwise replace that one. The unique index on `id` (section 6.3) turns an accidental duplicate into a `409`.
- **`id` is the cross-database key** here because it is the business key (section 3.4).
- **`make promote-sprites IDS="STONE_WALL,GRASS"`** (`scripts/promote-sprites.ts`, run through the MCP's `tsx`) is a **dry run**: for each `id` it prints `CREATE`, `UPDATE` (with what differs: name, category, background, or how many pixels) or `unchanged`, and writes nothing. Add **`APPLY=1`** to write: it runs `make db-backup` first, then creates or replaces.
- **It refuses before writing anything** if an `id` isn't in the sandbox, is invalid against `spriteSchema`, matches more than one sprite on either side, or if the sandbox and real API addresses are the same. A failure part-way through a write stops and says how many were written; re-running is safe, because sprites already written show up as `unchanged`.
- **Only `approved` sprites are promoted** ([Sprite 17]). A sprite with another status, or none, is refused with its status named, and nothing is written. An `UPDATE` also copies the status, so the real copy carries `approved`. Sprites have a review status (`review`, `redo`, `approved`) and a `reviewNote`; the sprite pages, the review page and the redo round use them ([Sprite 12]).
- **`make backfill-sprite-status`** is the one-off that gave the sprites that existed before review a status, in both databases. A dry run lists each sprite and the value it would get (`STATUS=` sets it, default `approved`); `APPLY=1` backs up the real database first, then writes whole documents. Only sprites with no status are touched, so re-running is safe.
- **An update replaces the real sprite in place** and keeps its real `_id`, so anything referencing it keeps working. Read the dry run's `UPDATE` lines: a hand-imported sprite with the same `id` is overwritten by the sandbox's version.
- **The gate is the owner's go-ahead.** The script talks to the two APIs over HTTP, not through the MCP, so the real MCP's `create_doc` and `replace_doc` stay denied in `.claude/settings.json` and still guard the generic path. Claude runs the dry run, shows the plan, and runs `APPLY=1` only after an explicit approval. Don't add `make promote-sprites` to a permission allow list.
- The addresses come from `SANDBOX_API_URL` and `REAL_API_URL` (defaults `:8081` and `:8080`).
- **Sprites are the easy case:** they reference nothing. Defs reference sprites by `_id` and zones reference defs and tiles, so promoting those means rewriting references (sandbox `_id` to `id` to real `_id`) in dependency order. That is its own epic ([Skills 6]).

---

## 7. Adding a new entity (checklist)

1. Backend: decide the collection. A new kind of definition (a new `kind`) belongs in `tile_defs`, `items` or `entities`, so nothing changes in the backend. Only a genuinely new top-level type needs a new collection: add it to `validCollections` (`collection/middleware.go`) and to the collection table in section 3.1.
2. Mongo: if you added a **new collection**, add its name to `scripts/ensure-indexes.js` (the third copy of the collection list, see section 6.3) and run `make db-indexes` and `make sandbox-indexes`. For a new `kind` in an existing collection there is nothing to do.
3. Add the type to `lib/types` (keep it in sync with the game).
4. Add `schemas/<entity>Schema.ts` and export it.
5. Add `app/<entity>/` with `fields.ts`, `page.tsx`, `create/page.tsx`, `[id]/edit/page.tsx`, `layout.tsx`.
6. Add the URL to `URLS` and a link to `MainNavbar`.
7. Restart `pnpm dev` after creating a new route folder; Next does not always pick up new dynamic routes while running.

---

## 8. Known gaps

Things the code currently does that are worth a decision. Verified against the repo at the time of writing.

1. **Edit drops unmanaged fields.** `useEditRecord` submits only the form's values, and PUT replaces the whole document. Fields the form does not cover (`type`, `spriteCoords`) will be removed on the first edit. Merge the loaded document with the form values before sending.
2. **Edit page has empty config strings.** `redirectUrl: ''` and `errorLoadingMessage: ''` in `[id]/edit/page.tsx`, so a successful save or a failed load pushes to `''` rather than the list.
3. **No unique-index creation.** Nothing in the backend creates an index on `id`, so duplicate `id` values are possible and `ErrDuplicate` will not fire for them.
4. **Naming drift in the hooks.** The edit hook's `id` option is really the document `_id`, and its schema constraint (`z.ZodType<{ id: string }>`) refers to the user-facing `id`.
5. **Stale type.** `SaveResponse` in `collection.ts` is left over from the earlier upsert design and is unused.
6. **Hard-coded CORS origins** in `server.go`.
7. **Encounter rate validation** (0 to 1) is commented out in the tile schema.
8. **Shared types.** _Resolved ([Game 10])._ The game reads them through a tsconfig path alias instead of a hand copy; the game's old `src/types/map.ts` goes away as [Game 1] ports it.
9. **Referential integrity.** Once zones reference tile `_id`s, deleting a tile that is in use will leave dangling references.
10. **`useCollection` has no create/delete awareness**; the list page relies on `refresh` after deletes.
11. **Two tile renderers.** _Resolved ([Debt 1])._ `TileGlyph` is now the only renderer, with a `card` variant (tile list and inspectors) and a `cell` variant (zone grid, pickers); `TileCell` is gone. The `card` base is still `bg-black` and the `cell` base `bg-slate-950`, kept as they were. Sprite support (section 4.5, Roadmap) now has one place to change.

Note from lead: This section is fine as-is for now. I did not want to overthink things nor get bogged down by rare conditions. As with any tech
project, there will be tech debt that gets addressed (or quickly forgotten) over time.

---

## 9. Roadmap (from the Trello board)

- Map/Zone Builder: grid editor using tile definitions as a palette, with name, difficulty level (whole number, no upper limit), start position (x/y inputs or pick from grid), and placements.
- Object and item definition builders, and the placements layer with interactions (see `DATA-MODEL.md`). Weapon and armor builders (`app/weapon-definitions`, `app/armor-definitions`, same pattern as the item pages) and their creation skills are done; placing them in zones works in the builder (the item picker has an All / Items / Weapons / Armor filter, a placement carries the def's real `kind`; [Inventory 15], done; the MCP placement check accepts them); quality and material are instance data, designed on [Inventory 13], [Inventory 14] and [Inventory 17].
- Tile `type` / category and an indoor-outdoor style environment setting to choose default base tiles.
- Sprites in the tools: done. The builder (`sprites` collection, [Sprite 1]), picking a sprite on terrain, object and item defs ([Tools 17], [Tools 18]; portals wait for the portal builder), and `TileGlyph` drawing it ([Sprite 10]). Publishing sprites to the game, and the game's own update to match, come much later ([Sprite 8], [Sprite 9], [Game 6]).

---

## 10. Future ideas

Not planned work. Notes from design discussions, kept as a reference point for when they become relevant.

- **JSON export for the game.** The tools generate JSON files that the game loads, instead of the game calling the API. This matches how the game worked before the tools existed and means the editing backend never has to be deployed.
- **Player state in localStorage as a delta.** Store only what the player changed (completed event `_id`s, flags), keyed by zone `_id`, and apply it on top of the static exported data. Avoid copying whole zones into the browser: a copy would keep stale content after a re-export, while a delta picks up fixes automatically and keeps saves small. Stable `_id` keys are what make this work.
- **Before any deploy: split reads from writes.** The generic `/collection/{collection}` API allows open PUT/DELETE and must not be exposed publicly as-is. Either deploy read-only routes for game content (or skip the API entirely via JSON export) and keep writes local, or put the tools behind a single admin credential.
- **Player accounts are a separate concern** from protecting the tools: users, characters and saves are player-written data, likely in their own collections and routes, probably using a managed auth provider.
- **Data integrity, content versions and migrations.** Definitions change while zones and saves still refer to them: a tile or item is deleted, a custom slot is ticked on a def after it was placed, a stat is renamed. This is one problem seen from several places. Notes only, nothing is planned or decided except where marked:
  - **In the tools.** Known gap 9 and [Backend 5]. The owner constraints still hold: no soft deletes, and no "check the whole world" scan that blocks a delete.
    - **Decided 2026-10-30, for direct references** (a def's `spriteId`, and an interaction's `itemId` or SPAWN `defId`): a dedicated backend call ([Backend 5]) returns the first document that references a given `_id`. The delete modal calls it before deleting and warns, naming that one referrer ([Tools 20]); the MCP relays it as a read tool ([Infra 5]). It shows the first match only, with no count or list, so the designer deals with one thing at a time; deletes are meant to be a hassle. The DELETE route itself is unchanged for now.
    - **The backend owns the reference map** (which collection and field hold an `_id` of which collection). This is a deliberate exception to the dumb store: the frontend shapes the data, but MongoDB holds it, so the backend is the place that protects it once it's in. The map lists reference fields only; there is no POST/PUT validation and no second copy of the schemas. Like the collection allow-list, it needs updating when a schema gains a reference field.
    - **Not chosen:** the list filters (built for finding things, not for integrity, and they can't reach zones), and a separate store of all relationships (a second source of truth that can go stale). The earlier idea of an event processor on delete is dropped.
    - **Zones are separate and still open.** `terrain` (nested arrays) and `placements` (dynamic `"x,y"` keys) need their own design; the [Backend 5] endpoint is where it would land.
  - **Validation.** [Tools 16] adds a second angle: a zone validated last week is not necessarily valid after one of its defs changes, so a saved "validated" state can go stale without the zone being touched.
  - **If the game loads exported JSON** (see the first idea above) with player state in the browser, that state outlives the content it points at. It needs a **content/build version** stamped on the export and on every save, so the game can tell a save was made against older content and migrate it (or refuse it). Storing only a delta keyed by `_id` helps but doesn't remove the problem: a delta that names a placement `uid` or an interaction `id` that no longer exists is stale too.
  - **If the game runs client-server** with state in MongoDB, migrations run server-side next to the data. The schema-less store has no schema version to hang them on either, so the same version stamp is needed.
  - **Both routes need the same ingredients:** a version on content and on saves, stable ids (already there: `_id`, placement `uid`, interaction `id`), and a place for "when X changes, fix Y" (a migration, or an event on delete or update).
  - **Tracked, parked on purpose.** The Trello list "Backend: Data Integrity" holds an epic ([Integrity 1]) that collects the data types needing this treatment, each to become its own card when it actually bites: defs referenced by zones (terrain, objects, items), zone ids in portal destinations and edge exits, container contents, interaction `limit` counters keyed by (placement `uid`, interaction `id`), and custom slots on a def versus the values on its placements. The plan is to wait until a case causes real headaches before designing a fix; bulk data generation is the likeliest trigger.
  - Related: [Backend 5], [Tools 16], and the "Content delivery" open question in `DATA-MODEL.md`.
