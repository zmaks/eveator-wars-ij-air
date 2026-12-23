import {readFileSync} from 'node:fs'
import {features, policy, race} from './engine.mjs'

const [command, ...args] = process.argv.slice(2)
const print = value => console.log(JSON.stringify(value, null, 2))
const load = value => policy(value === 'local' || value === 'express' ? value :
  JSON.parse(value.startsWith('{') ? value : readFileSync(value, 'utf8')))

try {
  if (command === 'mcp') {
    await import('./server.mjs')
  } else if (command === 'race' || command === 'bench') {
    const [blue = 'local', gold = 'express', first = '42', countOrEvents, timeline] = args
    const count = command === 'bench' ? Number(countOrEvents ?? 100) : 1
    if (!Number.isInteger(count) || count < 1 || count > 10000) throw Error('Use 1 to 10000 races.')
    const schedule = JSON.parse((command === 'bench' ? timeline : countOrEvents) ?? '[]')
    if (!Array.isArray(schedule)) throw Error('Use a JSON array of events.')
    const a = load(blue), b = load(gold)
    let blueCost = 0, goldCost = 0, blueWins = 0, ties = 0
    for (let i = 0; i < count; i++) {
      const result = race(Number(first) + i, a, b, schedule)
      if (command === 'race') { print(result); break }
      blueCost += result.blue.cost
      goldCost += result.gold.cost
      if (result.blue.cost < result.gold.cost) blueWins++
      if (result.blue.cost === result.gold.cost) ties++
    }
    if (command === 'bench') print({firstSeed: Number(first), count, ties,
      blue: {name: a.name, meanCost: blueCost / count, wins: blueWins},
      gold: {name: b.name, meanCost: goldCost / count, wins: count - blueWins - ties}})
  } else if (command === 'strategy') {
    print(policy(args[0] ?? 'local'))
  } else {
    if (command && !['help', '--help', '-h'].includes(command)) throw Error('Run elevator-wars help.')
    console.log(`elevator-wars race [blue] [gold] [seed] [events]
elevator-wars bench [blue] [gold] [firstSeed] [count] [events]
elevator-wars strategy [local|express]
elevator-wars mcp

Use local, express, a JSON file or inline JSON for each strategy.
Example: {"name":"Lift","weights":{"age":1,"distance":-3,"drop":15}}
Each floor scores the sum of feature × weight. Highest score wins.
Features: ${features.join(', ')}.
Rules add weights when a feature reaches a threshold.
Events: '[{"at":30,"type":"conference"},{"at":60,"type":"break"}]'
Lower cost wins: 2 × waiting seconds + riding seconds + floors traveled.`)
  }
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
