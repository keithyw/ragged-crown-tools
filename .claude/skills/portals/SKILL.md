---
name: portals
description: Make, redo or adjust Ragged Crown portal definitions (doors, stairs, trapdoors, cave mouths and other spots that take the player to another zone) in the sandbox so the owner can review them. Use when asked to create or tweak portals, doors or stairs that lead somewhere. Does not set destinations, and creates no interactions unless asked for a portal with conditions.
---

# Portals

**Read `.claude/skills/shared/RULES.md` first.** It holds the rules every creation skill follows: the hierarchy and reuse, where you may write, ids, glyphs, sprites, batches, fixing and what not to do. This file is only what is particular to portals.

A portal def is a spot that moves the player to another zone: a door into a building, stairs, a trapdoor, a dungeon entrance, a cave mouth, a castle or village icon on the world map (DATA-MODEL.md 1.3, 2.2). It is its own `kind: "portal"`.

- Collection: `entities`, `kind: "portal"`. The collection also holds objects and creatures; don't touch those here.
- Sprite category: `portal`.
- Batch cap: none.
- Extra proposal columns: `twoWay`, `tags` (usually none), the behaviour you are leaving out if the request implied one.
- Sandbox UI page: portal definitions.

**This skill makes the def only.** Two things are out of scope:

- **Destinations.** Where a portal leads is set **per placement** in the zone builder (`Placement.destination`), not on the def, so one `STAIRS` def serves every staircase. Don't try to set one here.
- **Interactions.** A key requirement, a locked-door message or an effect (the real `LOCKED_DOOR` has a WALK interaction that checks for an item) is not created here. When a request implies one, create the plain portal, say plainly what was left out, and let the owner add it in the UI. Interactions get their own skill later.

## A portal with conditions

A portal that does nothing until something is true (a key in the party, an NPC along, a flag set) has an interaction `on: "ENTER"` (DATA-MODEL.md 1.3). The party presses enter; if no `ENTER` interaction passes, it stays and reads the `hint`. **Don't add one unless the owner asks.** It goes on the def if every copy needs it, otherwise on the placement in the zone (`placements["x,y"][n].interactions`).

```json
{
  "id": "<uuid>", "on": "ENTER",
  "conditions": [
    { "type": "NPC_IN_PARTY", "npcId": "<npc _id>" },
    { "type": "FLAG_SET", "flag": "banditsBeaten", "flagType": "GLOBAL" }
  ],
  "hint": "The driver shakes his head.",
  "actions": []
}
```

All conditions must pass; `NOT`, `ALL` and `ANY` work as anywhere (4.3). Never add an unconditional `ENTER` interaction: it would let everyone through. The MCP checks that the NPCs and items exist.

## Portal or object?

A portal takes the player to **another zone**. A door that is only scenery, a gate that stays shut, a hatch painted on a wall: those are objects, not portals, and the objects skill makes them. When a request mixes them ("the doors for a house"), ask what the door does only if it isn't clear; otherwise assume doors the player walks through are portals. Portals are always walkable, so they have no `isSolid` and no `moveCost`.

## Document

```json
{
  "id": "TRAPDOOR", "kind": "portal", "name": "Trapdoor",
  "description": "A heavy wooden hatch set into the floor.",
  "glyph": { "symbol": "▣", "color": "text-amber-500", "bg": "bg-black" },
  "spriteId": "<the _id of its sprite>",
  "twoWay": false
}
```

- `twoWay`: **required, always set it**, `true` or `false`. The zone builder doesn't use it yet: every portal is treated as one way (the owner's decision, DATA-MODEL.md 1.3). It is stored for later validation, so use `false` unless the owner says a portal is meant to work both ways.
- Don't send `isSolid`, `moveCost` or a destination, and no `interactions` unless the owner asked for a portal with conditions (above).

## Match what exists

Read the existing portals before proposing, with names only (the full documents can be long):

```bash
curl -s "localhost:8080/collection/entities?kind=portal" | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>console.log(JSON.parse(s).map(d=>d.id+" ("+d.name+", "+(d.twoWay?"two way":"one way")+")").join(", ")))'
```

A def is needed per **look** (a door and a trapdoor), not per destination: ten doors to ten places are one `DOOR` placed ten times.

## Glyph conventions

A single symbol on `bg-black`, often an emoji, as the existing portals do.
