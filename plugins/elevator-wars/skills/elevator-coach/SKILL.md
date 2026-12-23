---
name: elevator-coach
description: Diagnose queues in Elevator Wars, write a dispatch strategy, benchmark it, and deploy it to the requested tower.
---

Read the live race with the Elevator Wars MCP tool `facts`. Default to blue for a solo challenge.
Use this CLI for offline races. Quote its path and each JSON argument.

{{air-cli:io.github.zmaks.elevator-wars}}

Run `bench '<candidate JSON>' '<current JSON>' 42 100 '<events JSON>'` to compare a candidate against the current strategy.
Use the events from facts. Add a separate stress test with a conference or a breakdown.
The first argument is always the candidate in this offline comparison, even when you control gold.

Write a JSON strategy. Example:

```json
{"name":"Comet","weights":{"age":0.4,"distance":-4,"drop":17,"reserved":-11},"rules":[{"if":"load","gte":4,"add":{"drop":30}}]}
```

A car scores each floor with a queue or a drop-off. It picks the highest sum of feature times weight.
Each matching rule adds its weights for this decision. Use up to eight rules and weights from -100 to 100.
Age is the oldest wait in seconds. Size is the queue capped at six. Use lowercase keys.
`distance` counts floors and `load` counts riders. Binary flags are `drop` (a rider exits), `ahead` (same direction),
`reserved` (another car targets the floor), `lobby` (floor 1) and `high` (floors 7–12).
Lower cost wins. Each waiting second costs two per person. Each riding second and each floor traveled cost one.

Use `preview` to test the candidate against the other tower on the current timeline.
If the user asked for an improvement, deploy a measured improvement to your side only with `deploy`.
For an analysis request, give the result without deploying. Report the means, seeds, and any trade-off.
A live change keeps accumulated cost. The user can restart for a fair race.
