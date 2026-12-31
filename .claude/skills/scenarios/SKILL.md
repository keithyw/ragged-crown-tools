---
name: scenarios
description: Test a named Trello card in the game or the tools by running its browser scenarios, writing or updating the scenario file first if needed, then ticking what passed. Use when asked to test, verify or run the scenarios for a card ("test Combat 48").
---

# Card scenarios

A card's acceptance criteria have code connected to them ([Infra 25]). The tool is in the game repo, `../ragged-crown/scenarios/`: `helpers.mjs` (the browser, saves, state, dice), `run.mjs` (the report) and one file per card, such as `combat-48.mjs`.

## Steps

1. **Read the card** and its acceptance criteria.
2. **Find its file.** A new card gets one; an old card only when it is being touched. Copy the shape of `combat-48.mjs`: each entry in `criteria` uses the card's own wording, and what code can't judge (feel, sprites, the tools' forms) goes in `manual`. Read the sandbox content for the ids and positions.
3. **Run it** from `../ragged-crown`: `pnpm scenario combat-48`. It needs the sandbox API (`make sandbox-up`) and the sandbox game (`pnpm dev:sandbox`, :5174).
4. **Look at a failure** before reporting it: its message, and the screenshots in `.sandbox/YYYY-MM-DD/scenarios/<card>/shots/`.
   - **The content changed on purpose** (an object moved, a dialog reworded): update the scenario yourself, and say what you changed and why.
   - **A bug:** report it. Don't fix it, and don't loosen the check.
   - Not sure which: ask.
5. **Tick the criteria that passed** on the card, and report the rest, with the "For you to check" list.

## The tools' forms

A card about the tools' own pages has its file in `scenarios/` here, such as `character-skills-12.mjs`, with the same shape. Run it from `frontend/`: `pnpm scenario character-skills-12`. It needs the sandbox API and the sandbox UI (`pnpm dev:sandbox`, :3001). Screenshots are in `frontend/.sandbox/`.

No write reaches the API: a save is caught (`ui.writes`) and answered as if it had worked, so check what the form sends. `ui.fakes` adds made-up documents to what a page reads.

## Limits

- Don't change the game's code to make something testable. Force dice with `game.rand`, and set up the situation with `game.start`.
- Scenarios only read the sandbox. The browser has its own storage, so the owner's saves are untouched.
- A scenario with real dice can fail by chance. Run it again before calling it a bug, and say that you did.
- Balance and how the game feels are the owner's.
