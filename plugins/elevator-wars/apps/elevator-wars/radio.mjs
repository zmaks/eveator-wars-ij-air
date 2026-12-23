import {metrics} from './engine.mjs'

export const suggestions = ['rush', 'conference', 'break', 'repair', 'blackout']
const defaults = {
  start: 'Pick a tower. Try Conference +24 and watch which team clears floor 12 first.',
  conference: 'The conference is over. Watch floor 12. Which team sends an empty lift first?',
  rush: 'The lobby just got busy. Watch the queues on G and the rider counts on the way up.',
  break: 'Lift 2 will drop off its riders and stop. Try Repair lift 2 when the queues turn red.',
  repair: 'Lift 2 is back. Watch the oldest wait to see which tower recovers first.',
  limited: 'The lifts now move at half speed. Try Restore power when you want to speed them up.',
  restored: 'Full speed again. Compare the queues before the next rush.',
  halfway: 'Halfway! Blue has {blue} waiting and Gold has {gold}. Try a lobby rush to test both.',
  finish: 'Final gap: {gap} points. Ask the agent to replay this race and explain the result.',
}
export const triggers = Object.keys(defaults)
const speakers = ['host', 'blue', 'gold']

function clean(text) {
  if (typeof text !== 'string' || !text.trim() || text.length > 180)
    throw Error('Use 1–180 characters for each radio message.')
  return text.trim().replace(/\s+/g,' ')
}

function post(game, speaker, text, suggest) {
  const blue = metrics(game.blue,game.time), gold = metrics(game.gold,game.time)
  const values = {blue:blue.waiting, gold:gold.waiting, gap:Math.abs(blue.cost-gold.cost)}
  const message = text.replace(/\{(blue|gold|gap)\}/g, (_,key) => values[key])
  game.radio ??= []
  game.radio.push({speaker, message, at:game.time, ...(suggest ? {suggest} : {})})
  game.radio = game.radio.slice(-8)
}

export function say(game, {speaker = 'host', message, suggest, cues}) {
  if (!speakers.includes(speaker)) throw Error('Choose host, blue or gold.')
  if (suggest !== undefined && !suggestions.includes(suggest)) throw Error('Unknown radio action.')
  const text = clean(message)
  if (cues !== undefined) {
    if (speaker !== 'host' || !cues || typeof cues !== 'object' || Array.isArray(cues))
      throw Error('Only the host can prepare event messages.')
    const script = {}
    for (const [key,value] of Object.entries(cues)) {
      if (!triggers.includes(key)) throw Error('Unknown radio event.')
      script[key] = clean(value)
    }
    game.cues = script
  }
  post(game,speaker,text,suggest)
}

export function announce(game, trigger) {
  const text = game.cues?.[trigger]
  post(game, text ? 'host' : 'arena', text ?? defaults[trigger])
}
