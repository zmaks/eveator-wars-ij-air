---
name: elevator-duel
description: Compete for blue or gold in an Elevator Wars duel, replay a match or run a tournament across many seeds.
---

Read `facts` through the Elevator Wars MCP server. For a duel, use the side the user assigns.
If the assignment is missing, ask which side to play. Leave the other strategy, seed, events and race controls alone.
Use the elevator-coach skill to develop and test your strategy. Give it a short name.
Deploy only to your assigned side. Tell the referee when the strategy is ready.
Use the coach's closing `say` message for your ready signal. Speak as your assigned side in the player's language.
Tell the player what your strategy bets on and which queue to watch. Keep the host's cues intact.
The referee restarts the race once both sides are ready.

For a tournament or replay, use the CLI below. Read the latest strategies and events from `facts` first.

{{air-cli:io.github.zmaks.elevator-wars}}

- Replay with `race '<blue JSON>' '<gold JSON>' <seed> '<events JSON>'`.
- Compare with `bench '<blue JSON>' '<gold JSON>' <firstSeed> <count> '<events JSON>'`.
- Keep the order of the events. Use the strategy objects, not the complete tower states.
- Give wins, ties, mean costs and the seed range. The lower cost wins.
- An offline run uses the current strategies from second zero. A live mid-race change can give a different result.
