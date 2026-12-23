import {readFile} from 'node:fs/promises'
import {createInterface} from 'node:readline'
import {arena} from './arena.mjs'
import {scene} from './scene.mjs'
import {suggestions, triggers} from './radio.mjs'
import {events, features, race, sides} from './engine.mjs'

const app = process.argv.includes('--app')
const uri = 'ui://elevator-wars/main'
const mimeType = 'text/html;profile=mcp-app'
const object = (properties, required = []) => ({type: 'object', properties, required, additionalProperties: false})
const choice = values => ({type: 'string', enum: values})
const weights = object(Object.fromEntries(features.map(key => [key, {type: 'number', minimum: -100, maximum: 100}])))
const strategy = object({
  name: {type: 'string', maxLength: 22}, weights,
  rules: {type: 'array', maxItems: 8, items: object({if: choice(features), gte: {type: 'number'}, add: weights}, ['if', 'gte', 'add'])},
}, ['name', 'weights'])
const seed = {type: 'integer', minimum: 1, maximum: 2147483647}
const line = {type:'string', minLength:1, maxLength:180}
const tool = (name, description, inputSchema, readOnlyHint = false, destructiveHint = false) => ({
  name, description, inputSchema, annotations: {readOnlyHint, destructiveHint},
  ...(app ? {_meta: {ui: {visibility: ['app']}}} : {}),
})
const tools = [
  tool('facts', 'Read both live towers, their queues, strategies, costs and events. Floor indexes start at zero.', object({}), true),
  tool('event', 'Apply one event to both towers. Blackout toggles half speed.', object({type: choice(events)}, ['type'])),
  tool('control', 'Play, pause or change speed. Restart keeps strategies. Reset restores both presets.',
    object({command: choice(['restart','reset','play','pause','speed']), seed, speed: {type: 'integer', enum: [1,2,4,8]}}, ['command']), false, true),
  ...(app ? [tool('tick', 'Advance the race while the view is open.', object({}))] : [
    tool('say', 'Speak to the player in the arena. An optional suggestion adds a button. Only a click triggers it. Host cues replace the script for future events. Use {blue} and {gold} for waiting counts and {gap} for the point gap.',
      object({speaker:choice(['host',...sides]), message:line, suggest:choice(suggestions),
        cues:object(Object.fromEntries(triggers.map(key=>[key,line])))}, ['message'])),
    tool('deploy', 'Replace one strategy. Cars finish their current trip. The higher floor score wins dispatch.',
      object({side: choice(sides), strategy}, ['side', 'strategy']), false, true),
    tool('preview', 'Replay the current event timeline from the start with one candidate. Lower cost wins. No live changes.',
      object({side: choice(sides), strategy}, ['side', 'strategy']), true),
  ]),
]

async function answer(method, params) {
  switch (method) {
    case 'initialize': return {
      protocolVersion: params.protocolVersion ?? '2025-06-18',
      capabilities: {tools: {}, ...(app ? {resources: {}, experimental: {'x-air-app': {version: '1.0.0'}}} : {})},
      serverInfo: {name: app ? 'elevator-arena' : 'elevator-wars', version: '1.1.0'},
      instructions: 'Read facts before changing the race. Use say for brief guidance in the arena. Use preview before deploying to the assigned side.',
    }
    case 'ping': return {}
    case 'resources/list': return {resources: app ? [{uri, name: 'Elevator Wars', mimeType}] : []}
    case 'resources/read': {
      if (!app || params.uri !== uri) throw {code: -32602, message: 'Unknown resource.'}
      const page = await readFile(new URL('page.html', import.meta.url), 'utf8')
      const text = page.replace('/* inline scene */', () => scene.toString())
      return {contents: [{uri, mimeType, text}]}
    }
    case 'tools/list': return {tools}
    case 'tools/call': {
      const {name, arguments: args = {}} = params
      if (!tools.some(tool => tool.name === name)) throw {code: -32602, message: 'Unknown tool.'}
      try {
        let data
        if (name === 'preview') {
          if (!sides.includes(args.side)) throw Error('Choose blue or gold.')
          const state = await arena('facts')
          state[args.side].strategy = args.strategy
          data = race(state.seed, state.blue.strategy, state.gold.strategy, state.events)
        } else data = await arena(name, args)
        return {structuredContent: data, content: [{type: 'text', text: JSON.stringify(data)}]}
      } catch (error) {
        return {isError: true, content: [{type: 'text', text: error.message}]}
      }
    }
    default: throw {code: -32601, message: 'Unknown method.'}
  }
}

const send = msg => process.stdout.write(JSON.stringify({jsonrpc: '2.0', ...msg}) + '\n')
for await (const line of createInterface({input: process.stdin})) {
  if (!line.trim()) continue
  let msg
  try { msg = JSON.parse(line) }
  catch { send({id: null, error: {code: -32700, message: 'Invalid JSON.'}}); continue }
  if (msg?.id === undefined || !msg.method) continue
  try { send({id: msg.id, result: await answer(msg.method, msg.params ?? {})}) }
  catch (error) { send({id: msg.id, error: {code: Number.isInteger(error.code) ? error.code : -32603, message: error.message}}) }
}
