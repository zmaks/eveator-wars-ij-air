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
4. Start a **new ACP chat** with Codex, Claude or Junie.

## Start with @ElevatorWars

Send **`@ElevatorWars`** on its own in the chat. You can also type `@elev` and select **ElevatorWars** from the suggestions.
The agent opens the arena in an editor tab and resumes a paused race.
If the race has ended, the agent starts another with the same strategies and seed.

To open the arena without an agent, choose **Custom Apps → Plugins → Elevator Wars**.

## Race radio

The robot waves and speaks to you in a speech bubble below the towers.
Click the robot to replay the animation or the text to reveal the whole message.
With reduced motion on, the app shows the message immediately.
The host gives you a challenge when you launch the game with `@ElevatorWars`.
Blue and Gold can comment on their queues, explain a change or suggest a test.
Click a suggested action to try it. The agent's suggestion alone leaves the race unchanged.
Open **History** to read earlier messages.

Try this in the chat during a race.

> Coach Gold in the arena. Tell me which floor to watch and why. Suggest an incident, then let me trigger it.

Agents use the MCP tool `say` to post messages while they work.
The host can also prepare lines for incidents, the halfway mark and the finish.
The app fills in live queue counts and the score gap when it plays a line. This needs no background model calls.
**Arena** marks built-in tips. **Restart** keeps the host's lines. **Reset defaults** clears them.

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

## What the agent does

The agent designs a strategy. The simulator uses that strategy to choose each lift's next stop.
The lifts keep moving while the agent works unless you pause the race.

Here is how the agent handles the [first race](#first-race) prompt with the `elevator-coach` skill.

1. **Inspect Gold.** The agent calls the MCP tool `facts` to read the queues, lift positions, current strategies and past events.
2. **Write a candidate.** Suppose two lifts keep heading to the same floor while passengers wait elsewhere.
   The agent can give `reserved` a negative weight so a lift prefers floors that other lifts have yet to claim.
3. **Test against Express.** The agent runs the CLI command `bench` across 100 seeds.
   Each seed gives both strategies the same passengers. The agent compares average costs and checks how each strategy handles a conference and a breakdown.
4. **Test against Blue.** The agent calls the MCP tool `preview` to simulate a full race with the current seed and recorded events.
   Both tests leave the live race unchanged.
5. **Update Gold.** If the candidate improves on Express, the agent calls the MCP tool `deploy` for Gold.
   The app shows the new name. The agent reports the measured costs and any trade-offs.
   If you ask only for analysis, the agent leaves both strategies in place.

In a duel, `elevator-duel` tells each agent to change only its own tower and leave the start to you.
For a replay, the agent runs the CLI command `race` with both strategies, the seed and the recorded events.

You can also ask the agent to run the show. It uses the MCP tool `event` to trigger incidents and `control` to change the clock.

> Pause the race, send 24 people to the lobby queue, then resume at 4× speed. Leave both strategies unchanged.

## How the plugin works

![Skills guide the Air agent as it tests strategies with the CLI and updates the live arena through MCP.](docs/architecture.gif)

[Open the animated SVG](https://raw.githubusercontent.com/zmaks/eveator-wars-ij-air/main/docs/architecture.svg)

| Part | What it does |
| --- | --- |
| [Custom App](plugins/elevator-wars/apps/elevator-wars.yaml) | Runs the clock, draws the towers and handles audience controls. |
| [MCP server](plugins/elevator-wars/mcp.json) | Exposes `facts`, `say`, `preview`, `deploy`, `event` and `control` over stdio. |
| [CLI](plugins/elevator-wars/apps/elevator-wars/cli.mjs) | Runs seeded races and tournaments without changing the live arena. Air downloads the archive and checks its SHA-256. |
| [Skills](plugins/elevator-wars/skills) | Teach the agent how to launch the arena, tune a dispatcher and compete in a duel. |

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
