---
name: merchants
description: Make, redo or adjust Ragged Crown merchant definitions (a general trader, a blacksmith, bowyer or armorer, an innkeeper, a barkeep, a trainer: someone the player buys from, sells to or pays for a service) in the sandbox so the owner can review them. Use when asked to create or tweak a merchant, shopkeeper or class trainer. Not for what it stocks, and not for townspeople who only talk (those are objects).
---

# Merchants

**Read `.claude/skills/shared/RULES.md` first** for where you may write, ids, glyphs, sprites, tags, batches and fixing. This file is only what is particular to merchants. The model is DATA-MODEL.md 24.

A merchant is someone the player trades with. It is **its own entity**, not an object, because its logic is special. The def holds only **what it is**; the stock, prices and currency are set per placement in a zone ([Merchants 5], not built yet).

- Collection: **`merchants`**, `kind: "merchant"`. Sandbox UI page: Merchants.
- Sprite category: **`object`** (a merchant is drawn from the object sprites).
- Batch cap: the default, 10.
- Proposal columns: `id`, name, `merchantType`, description, `tags`, and the sprite plan.

## Merchant, object or monster?

A townsperson who only talks (a farmer, a guard) is a solid **object** with a dialog (the objects skill). Something the party fights is a **monster**. A merchant is for someone who buys and sells.

## Document

```json
{
  "id": "VILLAGE_TRADER", "kind": "merchant", "name": "Village trader",
  "description": "A stout woman behind a crowded stall, who buys nearly anything.",
  "glyph": { "symbol": "T", "color": "text-amber-400", "bg": "bg-black" },
  "spriteId": "<the _id of its sprite>",
  "tags": ["npc"],
  "merchantType": "trader"
}
```

- `id`, `name`, `kind`, `glyph`, `merchantType`: **required**. Everything else is optional.
- `merchantType`: `trader` (a general store: sells its stock, buys anything with a value), a specialist (`blacksmith`, `bowyer`, `armorer`: sells and buys only its own kind of goods; the type restricts what its placement's pool may hold, [Merchants 5]), an `innkeeper` (rest and party management; its placement lists rooms, DATA-MODEL 24.3) `barkeep` or `trainer`. It decides what a placement may carry. A **barkeep** serves drinks, meals and rumors and buys nothing; what it serves, and its rumors, are on its placement (DATA-MODEL 24.4), not on the def. A specialist's services (improving quality) are [Merchants 9], not built: don't put them in the data. A specialist needs its own sprite, not the general trader's.
- A **trainer** trains classes, levels and skills, and buys and sells no goods (DATA-MODEL 24.5). Its name, greeting, classes, skills and max level belong to its placement (set in the zone, [Trainers 7]), so the def is only who it is: don't put a class or a skill in it.

## Never put these in the data

No stock, pool, prices, price adjustment, maximum currency, buy or sell percentages, restock rules or a dialog: they belong to the placement or aren't designed. **Say what you left out** when the request mentioned them ("a merchant that sells swords" makes the merchant; the stock comes with the placement).

## Match what exists

Before proposing, list `merchants` on **both** servers and check the new `id` on both. Every merchant gets a sprite (reuse an object sprite or draw one), as RULES says.
