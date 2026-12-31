package collection

import (
	"context"
	"errors"
	"fmt"
	"net/http"
	"sort"
	"strings"

	"github.com/go-chi/chi/v5"
	"go.mongodb.org/mongo-driver/bson"
	"go.mongodb.org/mongo-driver/bson/primitive"
	"go.mongodb.org/mongo-driver/mongo"
	"go.mongodb.org/mongo-driver/mongo/options"
)

// refSource is one place that stores another document's _id: the field `Field`
// (a dotted path; Mongo walks arrays in it) of documents in `Collection`.
type refSource struct {
	Collection string
	Field      string
}

// The backend's one piece of schema knowledge: for each collection, which
// fields in which collections hold its documents' _ids (as hex strings).
// Direct references only. Adding a reference field to a schema? Add it here
// (DATA-MODEL.md, [Backend 5]).
//
// Not covered yet, so they report no referrers even when used: events, and
// zones' edgeExits. What zones' placements point at is found by a scan of the
// placements, not by this map ([Backend 8], [Backend 10]).
var referenceSources = map[string][]refSource{
	"tile_defs": {
		{"zones", "terrain"},
		// the terrains a monster can turn up on ([Monsters 11]); equality on an
		// array field matches any element
		{"monsters", "terrainIds"},
		// a theme's lists (DATA-MODEL.md 2.6); the same for each kind below
		{"themes", "terrainIds"},
	},
	"sprites": {
		{"tile_defs", "spriteId"},
		{"items", "spriteId"},
		// a carried light's sprite while it is lit
		{"items", "litSpriteId"},
		{"entities", "spriteId"},
		// an object's second look (DATA-MODEL.md 14.2)
		{"entities", "altLook.spriteId"},
		{"monsters", "spriteId"},
		{"merchants", "spriteId"},
	},
	"items": {
		// HAS_ITEM conditions, GIVE_ITEM and TAKE_ITEM actions
		{"items", "interactions.conditions.itemId"},
		{"entities", "interactions.conditions.itemId"},
		{"items", "interactions.actions.itemId"},
		{"entities", "interactions.actions.itemId"},
		// a GIVE_ITEM's list ([Interactions 18]); the line above still covers
		// gives stored before lists
		{"items", "interactions.actions.items.itemId"},
		{"entities", "interactions.actions.items.itemId"},
		// SPAWN actions
		{"items", "interactions.actions.defId"},
		{"entities", "interactions.actions.defId"},
		// a line of an item pool ([Currency 15])
		{"loot_tables", "entries.itemId"},
		{"themes", "itemIds"},
		// what an NPC carries (DATA-MODEL.md 22)
		{"npcs", "inventory.itemId"},
	},
	"entities": {
		// SPAWN actions
		{"items", "interactions.actions.defId"},
		{"entities", "interactions.actions.defId"},
		// objects and portals have their own lists on a theme
		{"themes", "objectIds"},
		{"themes", "portalIds"},
	},
	"monsters": {
		// the monster pool of a difficulty configuration ([Tools 27]); equality on
		// an array field matches any element
		{"difficulty_configs", "monsterIds"},
		{"themes", "monsterIds"},
	},
	// Pools listed by another pool, and pools a loot table draws from
	// ([Currency 15]). Both live in loot_tables, told apart by kind.
	"loot_tables": {
		{"loot_tables", "entries.poolId"},
		{"loot_tables", "draws.poolId"},
		// a monster's individual treasure; a GIVE_LOOT on a placement is found
		// by the placement scan
		{"monsters", "lootTableId"},
	},
	"difficulty_configs": {
		{"zones", "difficultyId"},
		{"zone_specs", "difficultyId"},
	},
	"themes": {
		{"zone_specs", "themeId"},
	},
	"spell_effect_types": {
		// the types an effect combines (DATA-MODEL.md 16)
		{"spell_effects", "typeIds"},
	},
	"spell_effects": {
		// what a trait does (DATA-MODEL.md 18), and what a spell casts (23)
		{"traits", "effectIds"},
		{"spells", "effects.effectId"},
	},
	// what a deity brings (DATA-MODEL.md 20), the traits of a race (15), and
	// what a class is made of (21)
	"ethos": {
		{"deities", "ethosIds"},
		{"classes", "ethosIds"},
	},
	"traits": {
		{"deities", "traitIds"},
		{"races", "traitIds"},
		{"classes", "traitIds"},
	},
	"skills": {
		// SKILL_CHECK conditions (DATA-MODEL.md 17.1); placements are found by
		// the placement scan below
		{"entities", "interactions.conditions.skillId"},
		// what a race knows from the start (DATA-MODEL.md 15)
		{"races", "skillIds"},
		{"classes", "skillIds"},
		// what an NPC knows (DATA-MODEL.md 22)
		{"npcs", "skills.skillId"},
	},
	"classes": {
		// the classes that one is connected to
		{"classes", "connectedIds"},
		{"npcs", "classes.classId"},
	},
	// an NPC's race and deity (DATA-MODEL.md 22)
	"races": {
		{"npcs", "raceId"},
	},
	"deities": {
		{"npcs", "deityId"},
	},
	"npcs": {
		// NPC_IN_PARTY conditions (DATA-MODEL.md 4.3); placements are found by
		// the placement scan below
		{"entities", "interactions.conditions.npcId"},
	},
	// the spells an NPC knows (DATA-MODEL.md 22)
	"spells": {
		{"npcs", "spellIds"},
	},
	"zones": {
		// TELEPORT actions on a def (the editor doesn't offer them yet). Portal
		// destinations and TELEPORTs on placements are found by the placement
		// scan below. edgeExits are not covered: the schema doesn't have them yet.
		{"items", "interactions.actions.destination.zoneId"},
		{"entities", "interactions.actions.destination.zoneId"},
	},
}

// A source is matched by plain equality on its Field unless it is listed here.
// Equality only looks one array level deep, which is not enough for fields
// that hold arrays of arrays.
var customFilters = map[refSource]func(id string) bson.M{
	// terrain is rows of tile _ids, [y][x]: some row has a cell equal to id.
	{"zones", "terrain"}: func(id string) bson.M {
		return bson.M{"terrain": bson.M{"$elemMatch": bson.M{"$elemMatch": bson.M{"$eq": id}}}}
	},
	{"items", "interactions.conditions.itemId"}:    conditionItemFilter,
	{"entities", "interactions.conditions.itemId"}: conditionItemFilter,
	{"entities", "interactions.conditions.npcId"}:  conditionNpcFilter,
	{"entities", "interactions.conditions.skillId"}: func(id string) bson.M {
		return conditionFilter("skillId", id)
	},
}

// Where a condition can sit in an interaction: bare, under a NOT, and inside
// groups two deep (DATA-MODEL.md 4.3). A query path can't say "at any depth",
// so each is named.
var conditionPaths = []string{
	"interactions.conditions.",
	"interactions.conditions.condition.",
	"interactions.conditions.conditions.",
	"interactions.conditions.conditions.condition.",
	"interactions.conditions.conditions.conditions.",
	"interactions.conditions.conditions.conditions.condition.",
}

// conditionFilter matches a condition's `field` equal to id at any of them.
func conditionFilter(field, id string) bson.M {
	paths := make(bson.A, len(conditionPaths))
	for i, path := range conditionPaths {
		paths[i] = bson.M{path + field: id}
	}
	return bson.M{"$or": paths}
}

func conditionItemFilter(id string) bson.M { return conditionFilter("itemId", id) }

func conditionNpcFilter(id string) bson.M { return conditionFilter("npcId", id) }

func (s refSource) filter(id string) bson.M {
	if f, ok := customFilters[s]; ok {
		return f(id)
	}
	// A field of an action is also looked for in the failure actions
	// (DATA-MODEL.md 17.1).
	if rest, ok := strings.CutPrefix(s.Field, "interactions.actions."); ok {
		return bson.M{"$or": bson.A{
			bson.M{s.Field: id},
			bson.M{"interactions.failActions." + rest: id},
		}}
	}
	return bson.M{s.Field: id}
}

// Targets that zones' placements point at: defs placed on the map, and zones
// that portals lead to. A zone's placements are keyed by dynamic "x,y" cells,
// which a query path can't name, so these are found by walking the zones in Go
// instead (see placementReferrer).
var placedTargets = map[string]bool{
	"items":     true,
	"entities":  true,
	"merchants": true,
	"zones":     true,
	// GIVE_LOOT custom values name a table (DATA-MODEL.md 10)
	"loot_tables": true,
	// an innkeeper placement's recruits (DATA-MODEL.md 24.3)
	"npcs": true,
	// a trainer placement's classes and skills (DATA-MODEL.md 24.5)
	"classes": true,
	"skills":  true,
}

// containsID reports whether the string id appears anywhere inside v, however
// deeply nested. It is deliberately not path-aware: an _id is 24 hex
// characters, so a match that is not a reference is practically impossible,
// and this covers stacks, contents and custom values alike ([Backend 9]).
func containsID(v any, id string) bool {
	switch x := v.(type) {
	case string:
		return x == id
	case bson.M:
		for _, e := range x {
			if containsID(e, id) {
				return true
			}
		}
	case bson.D:
		for _, e := range x {
			if containsID(e.Value, id) {
				return true
			}
		}
	case bson.A:
		for _, e := range x {
			if containsID(e, id) {
				return true
			}
		}
	}
	return false
}

// placementReferrer returns the first zone with `id` anywhere in a cell's
// placements, and that cell's key ("x,y"), or nil if none. When the target is
// itself a zone it is left out: a portal may lead to a spot in its own zone,
// and that must not block deleting it.
func (r *repository) placementReferrer(ctx context.Context, collName, id string) (*Referrer, error) {
	filter := bson.M{}
	if collName == "zones" {
		oid, err := parseID(id)
		if err != nil {
			return nil, err
		}
		filter["_id"] = bson.M{"$ne": oid}
	}
	cur, err := r.db.Collection("zones").Find(ctx, filter,
		options.Find().SetProjection(bson.M{"name": 1, "id": 1, "placements": 1}))
	if err != nil {
		return nil, fmt.Errorf("scan zone placements for %s: %w", id, err)
	}
	defer cur.Close(ctx)

	for cur.Next(ctx) {
		var zone struct {
			Referrer   `bson:",inline"`
			Placements bson.M `bson:"placements"`
		}
		if err := cur.Decode(&zone); err != nil {
			return nil, fmt.Errorf("scan zone placements for %s: %w", id, err)
		}
		// Sorted so the same zone always reports the same cell.
		cells := make([]string, 0, len(zone.Placements))
		for cell := range zone.Placements {
			cells = append(cells, cell)
		}
		sort.Strings(cells)
		for _, cell := range cells {
			if containsID(zone.Placements[cell], id) {
				ref := zone.Referrer
				ref.Collection = "zones"
				ref.Cell = cell
				return &ref, nil
			}
		}
	}
	if err := cur.Err(); err != nil {
		return nil, fmt.Errorf("scan zone placements for %s: %w", id, err)
	}
	return nil, nil
}

// Referrer is the first document found that points at the target. Cell is set
// when the referrer is a zone and the reference sits in a placement stack.
type Referrer struct {
	Collection string             `json:"collection"`
	ID         primitive.ObjectID `json:"_id" bson:"_id"`
	UserID     string             `json:"id,omitempty" bson:"id"`
	Name       string             `json:"name" bson:"name"`
	Cell       string             `json:"cell,omitempty" bson:"-"`
}

// FirstReferrer returns the first document that references the document `id`
// of `collName`, or nil if none does. It stops at the first hit.
func (r *repository) FirstReferrer(ctx context.Context, collName, id string) (*Referrer, error) {
	if _, err := parseID(id); err != nil {
		return nil, err
	}

	// A referrer is looked up by its own fields, never by the target's _id
	// type: references are stored as hex strings.
	projection := options.FindOne().SetProjection(bson.M{"name": 1, "id": 1})
	for _, src := range referenceSources[collName] {
		var ref Referrer
		err := r.db.Collection(src.Collection).
			FindOne(ctx, src.filter(id), projection).
			Decode(&ref)
		if errors.Is(err, mongo.ErrNoDocuments) {
			continue
		}
		if err != nil {
			return nil, fmt.Errorf("find referrer of %s in %s.%s: %w", id, src.Collection, src.Field, err)
		}
		ref.Collection = src.Collection
		return &ref, nil
	}
	if placedTargets[collName] {
		return r.placementReferrer(ctx, collName, id)
	}
	return nil, nil
}

// GetReferrer answers "does anything reference this document?" with
// {"referencedBy": null} or {"referencedBy": {collection, _id, id, name}}.
func (h *CollectionHandler) GetReferrer(w http.ResponseWriter, r *http.Request) {
	collName := chi.URLParam(r, "collection")

	ref, err := h.repository.FirstReferrer(r.Context(), collName, chi.URLParam(r, "id"))
	if err != nil {
		h.fail(w, err, "get_referrer", collName)
		return
	}
	writeJSON(w, http.StatusOK, map[string]*Referrer{"referencedBy": ref})
}
