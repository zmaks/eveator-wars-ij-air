import {mkdir, readFile, rename, rm, stat, writeFile} from 'node:fs/promises'
import {homedir} from 'node:os'
import {join} from 'node:path'
import {setTimeout as delay} from 'node:timers/promises'
import {create, DURATION, incident, policy, sides, snapshot, step} from './engine.mjs'
import {announce, say} from './radio.mjs'

function view(game) {
  return {...snapshot(game), radio: game.radio}
}

const base = process.platform === 'darwin' ? join(homedir(), 'Library', 'Application Support')
  : process.env.XDG_STATE_HOME || join(homedir(), '.local', 'state')
const dir = join(base, 'elevator-wars')
const file = join(dir, 'arena-v1.json')
const lock = join(dir, 'writer.lock')

async function acquire() {
  await mkdir(dir, {recursive: true, mode: 0o700})
  for (let i = 0; i < 150; i++) {
    try {
      await mkdir(lock)
      return
    } catch (error) {
      if (error.code !== 'EEXIST') throw error
      const info = await stat(lock).catch(() => null)
      if (info && Date.now() - info.mtimeMs > 30000) await rm(lock, {recursive: true, force: true})
      else await delay(20)
    }
  }
  throw Error('The arena is busy. Retry in a moment.')
}

export async function arena(action, args = {}) {
  await acquire()
  try {
    let game
    try { game = JSON.parse(await readFile(file, 'utf8')) }
    catch (error) {
      if (error.code !== 'ENOENT') throw error
      game = create()
    }
    if (!game.radio) announce(game,'start')
    const now = Date.now()
    switch (action) {
      case 'facts': return view(game)
      case 'say': say(game,args); break
      case 'tick': {
        const elapsed = Math.max(0, now - (game.clock ?? now))
        if (!game.paused && elapsed < 3000) {
          const ticks = Math.floor(elapsed * game.speed / 1000)
          if (!ticks && game.clock) return view(game)
          for (let i = 0; i < ticks && game.time < DURATION; i++) {
            step(game)
            if (game.time === DURATION / 2) announce(game,'halfway')
            if (game.time === DURATION) announce(game,'finish')
          }
          game.clock = (game.clock ?? now) + ticks * 1000 / game.speed
        } else game.clock = now
        break
      }
      case 'deploy':
        if (!sides.includes(args.side)) throw Error('Choose blue or gold.')
        game[args.side].strategy = policy(args.strategy)
        break
      case 'event':
        incident(game, args.type)
        announce(game, args.type === 'blackout' ? (game.power ? 'limited' : 'restored') : args.type)
        break
      case 'control':
        if (args.command === 'restart') {
          const next = create(args.seed ?? game.seed, game.blue.strategy, game.gold.strategy)
          next.cues = game.cues
          game = next
        }
        else if (args.command === 'reset') game = create(args.seed ?? 42)
        else if (args.command === 'pause') game.paused = true
        else if (args.command === 'play') game.paused = false
        else if (args.command === 'speed' && [1, 2, 4, 8].includes(args.speed)) game.speed = args.speed
        else throw Error('Unknown race command or speed.')
        if (!game.radio) announce(game,'start')
        game.clock = now
        break
      default: throw Error('Unknown arena action.')
    }
    const temp = file + '.' + process.pid + '.tmp'
    await writeFile(temp, JSON.stringify(game), {mode: 0o600})
    await rename(temp, file)
    return view(game)
  } finally {
    await rm(lock, {recursive: true, force: true})
  }
}
