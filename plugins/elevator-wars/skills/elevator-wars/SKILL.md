---
name: elevator-wars
description: Open or start Elevator Wars in Air. Use this skill for a standalone mention or a request to launch the arena.
metadata:
  air-mention-alias: "ElevatorWars"
  air-mention-hint: "Open the arena and start or resume the race"
  air-icon: "icon.svg"
  air-placement: "root"
---

A standalone mention means “open the arena and start racing”. No extra prompt is needed.

Run `air-ide app open elevator-wars main` first. This opens or focuses the editor tab.
If the sandbox blocks the IDE socket, follow the air-ide skill to retry with access to the IDE.
If the app fails to open, report the error and stop. Leave the race unchanged.

For a launch, read `facts` from the Elevator Wars MCP server after the tab opens.
Use the returned state to decide what to do.

- If `time >= duration`, call `control` with `{"command":"restart"}` once. This keeps both strategies and the seed.
- Otherwise, if `paused` is true, call `control` with `{"command":"play"}` once.
- If the race is running, leave it running.

If the user asks only to view the results or keep the race paused, skip the control calls.
If the MCP server is unavailable, report that the tab opened and the race status is unknown.
Keep both strategies. Never reset the arena on a launch.

## Speak in the arena

On launch, call the Elevator Wars MCP tool `say` once as `host`. Use the player's language.
Address the player directly in `message`. Ask a short question or give them a challenge they can try right now.
Suggest one available action with `suggest`.
For example, invite the player to press Conference +24 and guess which tower clears floor 12 first.
Skip the suggestion for a finished race. Respect requests for a quiet launch.

In the same call, write short `cues` for start, rush, conference, break, repair, limited, restored, halfway and finish.
Give the player one thing to watch or try in each line. Keep every line under 180 characters.
The app plays these lines locally when the corresponding events occur, even after your turn ends.
Use `{blue}` and `{gold}` for the live queue totals and `{gap}` for the absolute point gap.
Avoid predicting a winner. The app keeps cues across restarts, so leave out names and fixed scores.
For a request to comment during a race, read facts again and send a timely hint with `say`.
Never trigger an incident just to illustrate a hint. Confirm the result in one short sentence.
