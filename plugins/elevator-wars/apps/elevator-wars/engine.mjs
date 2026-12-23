export const FLOORS = 12, DURATION = 300, CAPACITY = 6
export const sides = ['blue', 'gold']
export const events = ['rush', 'conference', 'blackout', 'break', 'repair']
export const features = ['age', 'size', 'distance', 'load', 'drop', 'ahead', 'reserved', 'lobby', 'high']
export const presets = {
  local: {name: 'Local', weights: {distance: -6, age: 0.1, size: 1, drop: 8}},
  express: {name: 'Express', weights: {distance: -2, age: 0.45, size: 3, drop: 24, ahead: 8, reserved: -18}},
}

export function policy(input) {
  if (typeof input === 'string' && Object.hasOwn(presets, input)) input = presets[input]
  if (!input || typeof input.name !== 'string' || !/^[\w .-]{1,22}$/.test(input.name) || !input.name.trim())
    throw Error('Give the strategy a name of 1–22 letters, digits, spaces, dots, dashes or underscores.')
  const readWeights = weights => {
    if (!weights || typeof weights !== 'object' || Array.isArray(weights) || !Object.keys(weights).length)
      throw Error('Supply a nonempty weights object.')
    for (const [key, value] of Object.entries(weights)) {
      if (!features.includes(key) || !Number.isFinite(value) || Math.abs(value) > 100)
        throw Error('Invalid weight for ' + key + '. Use a number between -100 and 100.')
    }
    return {...weights}
  }
  const rules = input.rules ?? []
  if (!Array.isArray(rules) || rules.length > 8) throw Error('Use at most eight rules.')
  return {name: input.name.trim(), weights: readWeights(input.weights), rules: rules.map(rule => {
    if (!features.includes(rule?.if) || !Number.isFinite(rule.gte)) throw Error('A rule needs if and gte.')
    return {if: rule.if, gte: rule.gte, add: readWeights(rule.add)}
  })}
}

function tower(strategy) {
  return {
    strategy: policy(strategy), queues: Array.from({length: FLOORS}, () => []),
    cars: [0, 5, 10].map(floor => ({floor, target: floor, direction: 0, riders: [], doors: 0})),
    delivered: 0, wait: 0, ride: 0, moves: 0, boarded: 0, worst: 0,
  }
}

export function create(seed = 42, blue = 'local', gold = 'express') {
  if (!Number.isInteger(seed) || seed < 1 || seed > 2147483647) throw Error('Use a seed from 1 to 2147483647.')
  const game = {seed, random: seed, time: 0, broken: false, power: false, paused: false, speed: 2,
    events: [], arrivals: 0, blue: tower(blue), gold: tower(gold)}
  for (let i = 0; i < 18; i++) arrive(game, i < 12 ? 0 : random(game, FLOORS))
  return game
}

function random(game, n) {
  game.random = (Math.imul(1664525, game.random) + 1013904223) >>> 0
  return Math.floor(game.random / 4294967296 * n)
}

function arrive(game, from) {
  const to = from === 0 ? 1 + random(game, FLOORS - 1) : 0
  const person = {at: game.time, to, id: ++game.arrivals}
  for (const side of sides) game[side].queues[from].push(person)
}

export function incident(game, type) {
  if (!events.includes(type)) throw Error('Unknown event.')
  if (game.time >= DURATION || game.events.length >= 40) throw Error('Start a new race to add events.')
  game.events.push({at: game.time, type})
  if (type === 'break' || type === 'repair') game.broken = type === 'break'
  if (type === 'blackout') game.power = !game.power
  if (type === 'rush' || type === 'conference')
    for (let i = 0; i < 24; i++) arrive(game, type === 'rush' ? 0 : FLOORS - 1)
}

function dot(weights, values) {
  let sum = 0
  for (const key in weights) sum += weights[key] * values[key]
  return sum
}

function target(t, car, time, retiring) {
  let best = -Infinity, target = car.floor
  const {weights, rules} = t.strategy
  for (let f = 0; f < FLOORS; f++) {
    const queue = t.queues[f]
    const drop = Number(car.riders.some(p => p.to === f))
    if (!drop && (retiring || !queue.length || car.riders.length >= CAPACITY)) continue
    const values = {
      age: queue.length ? time - queue[0].at : 0, size: Math.min(queue.length, CAPACITY),
      distance: Math.abs(f - car.floor), load: car.riders.length, drop,
      ahead: Number(Math.sign(f - car.floor) === car.direction && car.direction !== 0),
      reserved: Number(t.cars.some(c => c !== car && c.target === f && (c.floor !== f || c.doors))),
      lobby: Number(f === 0), high: Number(f >= FLOORS / 2),
    }
    let score = dot(weights, values)
    for (const rule of rules) if (values[rule.if] >= rule.gte) score += dot(rule.add, values)
    if (score > best) { best = score; target = f }
  }
  return target
}

function advance(t, game) {
  for (const [i, car] of t.cars.entries()) {
    const retiring = game.broken && i === 1
    if (car.doors) { car.doors--; continue }
    if (retiring && !car.riders.length) { car.target = car.floor; continue }
    if (car.floor === car.target || retiring && !car.riders.some(p => p.to === car.target))
      car.target = target(t, car, game.time, retiring)
    if (car.floor !== car.target) {
      if (game.power && game.time % 2) continue
      car.direction = Math.sign(car.target - car.floor)
      car.floor += car.direction
      t.moves++
    }
    if (car.floor !== car.target) continue
    const count = car.riders.length
    car.riders = car.riders.filter(p => p.to !== car.floor)
    const delivered = count - car.riders.length
    t.delivered += delivered
    const q = t.queues[car.floor]
    let boarded = 0
    while (!retiring && q.length && car.riders.length < CAPACITY) {
      const p = q.shift()
      car.riders.push(p)
      t.worst = Math.max(t.worst, game.time - p.at)
      t.boarded++
      boarded++
    }
    if (delivered || boarded) car.doors = 1
  }
  t.wait += t.queues.reduce((n, q) => n + q.length, 0)
  t.ride += t.cars.reduce((n, c) => n + c.riders.length, 0)
}

export function step(game) {
  if (game.time >= DURATION) return
  game.time++
  if (game.time <= 260 && random(game, 100) < 54)
    arrive(game, random(game, 100) < 68 ? 0 : 1 + random(game, FLOORS - 1))
  for (const side of sides) advance(game[side], game)
}

export function metrics(t, time) {
  return {
    waiting: t.queues.reduce((n, q) => n + q.length, 0), delivered: t.delivered,
    oldest: Math.max(...t.queues.map(q => q.length ? time - q[0].at : 0)),
    moves: t.moves, cost: t.wait * 2 + t.ride + t.moves,
  }
}

export function snapshot(game) {
  const {seed, time, paused, speed, broken, power, events, arrivals} = game
  const result = {seed, time, paused, speed, broken, power, events, arrivals, duration: DURATION}
  for (const side of sides) {
    const t = game[side]
    result[side] = {strategy: t.strategy, ...metrics(t, time),
      queues: t.queues.map(q => ({count: q.length, age: q.length ? time - q[0].at : 0})),
      cars: t.cars.map(c => ({floor: c.floor, target: c.target, doors: c.doors, load: c.riders.length}))}
  }
  return result
}

export function race(seed, blue, gold, schedule = []) {
  const game = create(seed, blue, gold)
  let index = 0
  while (game.time < DURATION) {
    while (index < schedule.length && schedule[index].at === game.time) incident(game, schedule[index++].type)
    step(game)
  }
  if (index !== schedule.length) throw Error('Sort events by time and use seconds 0–299.')
  return snapshot(game)
}
