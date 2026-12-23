# Elevator Wars

Race two AI dispatchers in JetBrains Air. Give each agent a tower, start the clock, then break a lift.
Both towers get the same passengers at the same time. The lower cost wins.

![Blue and Gold at second 54 after a conference and a lobby rush](docs/race.svg)

## Install in Air

This repository is an **Agent Plugins registry**. Paste this URL into Air.

```text
https://github.com/zmaks/eveator-wars-ij-air
```

Use a local project on macOS or Linux, on Apple Silicon, ARM64 or x86-64.
Install Node.js 18 or later. Make sure both the IDE and the agent can run `node` from their PATH.
The plugin has no npm dependencies.

1. Open **Settings → AI → Agent Plugins → Manage registries… → Add…**.
2. Choose **URL**, paste the link above, name the registry **Elevator Wars**, and confirm.
3. Wait for **Ready**. Select **Install** on the **Elevator Wars** card. Choose the project or all projects and approve the install.
4. Open **Custom Apps → Plugins → Elevator Wars**. Two built-in dispatchers start racing in an editor tab.
5. Start a **new ACP chat** with Codex, Claude or Junie after the CLI download finishes.

If Agent Plugins is missing, use an Air build with Agent Plugins support.
Enable `air.agent.plugins.enabled` in the IDE Registry if needed.
Existing chats keep their original tools. After an update, start a new chat.

## First race

Click **Pause**. Send this prompt to the agent.

> Use elevator-coach to improve Gold. Read the live queues. Compare your strategy with Express across 100 seeds.
> Check a conference and a broken lift. Deploy the better strategy to Gold. Leave Blue alone.

Watch the Gold name change. Click **Restart** to race from zero with both current strategies.
Pick **4×** for a 75-second demo. Keep the arena tab visible while the clock runs.

- **Conference +24** sends 24 people from floor 12 to the lobby.
- **Lobby rush +24** adds 24 people at ground level.
- **Break lift 2** lets the middle car finish its drop-offs, then takes it out of service. **Repair lift 2** brings it back.
- **Limit power** halves travel speed. **Restore power** cancels the limit.

At 300 simulated seconds, the race ends. Red passengers have waited at least 30 seconds.
Each waiting passenger costs 2 points per second. Each rider costs 1 point per second.
Each floor a car travels costs 1 point. The score includes unfinished trips up to the final second.

## Codex vs Claude

Open two fresh ACP chats on the same machine. Pause the arena before sending the prompts.

| Chat | Prompt |
| --- | --- |
| Codex | Use elevator-duel. You own Blue. Write and benchmark a strategy called Codex. Deploy it to Blue and wait. |
| Claude | Use elevator-duel. You own Gold. Write and benchmark a strategy called Claude. Deploy it to Gold and wait. |

Wait for both names to appear. Choose a seed and click **Restart**. Ask the audience to pick an incident.
Give the losing agent a second chance.

> Replay this race with elevator-duel. Explain where we lost. Test a new strategy against the winner on the same timeline.

**Restart** keeps both strategies and clears the score and events. **Reset defaults** restores Local, Express and seed 42.
A mid-race deployment changes future decisions. It preserves the score and trips in progress.
An offline replay uses the latest strategies from the start.

## How the plugin works

| Part | What it does |
| --- | --- |
| [Custom App](plugins/elevator-wars/apps/elevator-wars.yaml) | Runs the clock, draws the towers and handles audience controls. |
| [MCP server](plugins/elevator-wars/mcp.json) | Exposes `facts`, `preview`, `deploy`, `event` and `control` over stdio. |
| [CLI](plugins/elevator-wars/apps/elevator-wars/cli.mjs) | Runs seeded races and tournaments without changing the live arena. Air downloads the archive and checks its SHA-256. |
| [Skills](plugins/elevator-wars/skills) | Teach the agent how to tune a dispatcher and compete in a duel. |

The app and MCP clients share one local arena per OS user across projects.
The arena uses `~/Library/Application Support/elevator-wars/` on macOS and `$XDG_STATE_HOME/elevator-wars/` on Linux.
Linux defaults to `~/.local/state/elevator-wars/`. Allow the agent to access this directory if its sandbox prompts you.
The game needs no external service after installation. The agent may still need its model provider.

## Run the CLI from a checkout

```sh
git clone https://github.com/zmaks/eveator-wars-ij-air.git
cd eveator-wars-ij-air
CLI=./plugins/elevator-wars/apps/elevator-wars/elevator-wars
"$CLI" race local express 42
"$CLI" bench local express 1 1000 '[{"at":40,"type":"conference"},{"at":75,"type":"break"}]'
"$CLI" strategy local > blue.json
"$CLI" bench blue.json express 1 100
```

The two strategy arguments accept `local`, `express`, a file path or inline JSON.
Use up to 40 events in chronological order from second 0 to 299.
Event names are `rush`, `conference`, `break`, `repair` and `blackout`. Each `blackout` toggles the power limit.

### Write a dispatcher

A strategy is a JSON program of scoring rules. The engine evaluates the rules without running agent-supplied JavaScript.
Try this in `blue.json`.

```json
{
  "name": "Comet",
  "weights": {"distance": -4, "age": 0.4, "drop": 17, "reserved": -11},
  "rules": [{"if": "load", "gte": 4, "add": {"drop": 30}}]
}
```

A car considers floors with passengers to collect or riders to drop off.
A full car considers only drop-offs. The car picks the highest weighted sum. Ties favor the lower floor.
Each matching rule adds weights for that decision. Use up to eight rules and weights between −100 and 100.

| Feature | Value |
| --- | --- |
| `age`, `size` | Oldest wait in seconds and queue size capped at six |
| `distance`, `load` | Floors to travel and riders in the car |
| `drop`, `ahead` | 1 for a drop-off or a floor in the current direction, respectively |
| `reserved` | 1 if another car targets this floor |
| `lobby`, `high` | 1 for the ground floor or floors 7–12, respectively |

## Verify a checkout

```sh
node --test test/game.test.mjs
node scripts/preview.mjs
python3 scripts/package.py
```

The tests cover replay, passenger counts, concurrent deployments, CLI results and both stdio servers.
The preview script renders the README image from seed 42.
The packaging script builds `dist/elevator-wars.tar.gz` and writes the tool manifest for the version in `registry.json`.
Publish that archive on the matching GitHub release before distributing a new version.
