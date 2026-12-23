import test from 'node:test'
import assert from 'node:assert/strict'
import {spawnSync, execFile} from 'node:child_process'
import {mkdtempSync, rmSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {fileURLToPath} from 'node:url'
import {create, step, incident, snapshot, race, policy} from '../plugins/elevator-wars/apps/elevator-wars/engine.mjs'
import {announce, say} from '../plugins/elevator-wars/apps/elevator-wars/radio.mjs'

const root = fileURLToPath(new URL('../plugins/elevator-wars/apps/elevator-wars/',import.meta.url))
const schedule = [{at:10,type:'conference'},{at:15,type:'break'},{at:45,type:'rush'},
  {at:50,type:'blackout'},{at:90,type:'repair'},{at:150,type:'blackout'}]

test('same decisions, same queues, no lost riders and an exact replay', () => {
  const game = create(17,'local','local')
  for (let i=0; i<300; i++) {
    for (const event of schedule) if (event.at === i) incident(game,event.type)
    step(game)
    assert.deepEqual(game.blue, game.gold)
    const t = game.blue
    assert.equal(t.delivered + t.queues.flat().length + t.cars.flatMap(c=>c.riders).length,game.arrivals)
    assert.ok(t.cars.every(c=>c.floor>=0 && c.floor<12 && c.riders.length<=6))
    if (i===44) assert.equal(t.cars[1].riders.length,0)
  }
  assert.deepEqual(snapshot(game),race(17,'local','local',schedule))
})
test('the engine rejects invalid policies and timelines', () => {
  assert.throws(()=>policy({name:'Test',weights:{distance:101}}))
  assert.throws(()=>policy({name:'Test',weights:{speed:2}}))
  assert.throws(()=>race(42,'local','express',[{at:300,type:'break'}]))
  assert.throws(()=>race(42,'local','express',[{at:0,type:'unknown'}]))
  assert.throws(()=>create(0))
})
test('CLI and live engine agree on a seeded race with incidents',()=>{
  const result = spawnSync(process.execPath,[join(root,'cli.mjs'),'race','local','express','37',JSON.stringify(schedule)],{encoding:'utf8'})
  assert.equal(result.status,0,result.stderr)
  assert.deepEqual(JSON.parse(result.stdout),race(37,'local','express',schedule))
})
test('radio messages use live values without affecting results', () => {
  const game = create(99)
  const before = snapshot(game)
  say(game,{message:'Ready',suggest:'break',cues:{halfway:'Waiting: {blue} vs {gold}. Gap: {gap}.'}})
  assert.deepEqual(snapshot(game),before)
  assert.equal(game.broken,false)
  for (let i=0; i<150; i++) step(game)
  const {blue,gold} = snapshot(game)
  announce(game,'halfway')
  assert.equal(game.radio.at(-1).message,`Waiting: ${blue.waiting} vs ${gold.waiting}. Gap: ${Math.abs(blue.cost-gold.cost)}.`)
  assert.equal(game.radio.at(-1).at,150)
  assert.throws(()=>say(game,{speaker:'gold',message:'Oops',cues:{}}))
  assert.throws(()=>say(game,{message:'x'.repeat(181)}))
  assert.throws(()=>say(game,{message:'Go',suggest:'reset'}))
  assert.throws(()=>say(game,{message:'Go',cues:{unknown:'x'}}))
  for (let i=0; i<12; i++) say(game,{speaker:'blue',message:'Hint '+i})
  assert.equal(game.radio.length,8)
  assert.equal(game.radio[0].message,'Hint 4')
})
test('the app and concurrent MCP clients share one arena', async t => {
  const home = mkdtempSync(join(tmpdir(),'elevator-wars-'))
  t.after(()=>rmSync(home,{recursive:true,force:true}))
  const env = {...process.env, HOME:home, XDG_STATE_HOME:home}
  function rpc(app,...calls) {
    const input = calls.map(([method,params],id)=>JSON.stringify({id,method,params,jsonrpc:'2.0'})).join('\n')+'\n'
    return new Promise((resolve,reject)=>{
      const child = execFile(process.execPath,app?[join(root,'server.mjs'),'--app']:[join(root,'cli.mjs'),'mcp'],{env},(err,stdout)=>{
        if (err) return reject(err)
        try {
          const replies = stdout.trim().split('\n').map(s=>JSON.parse(s))
          assert.equal(replies.length,calls.length)
          for (const r of replies) assert.equal(r.error,undefined,JSON.stringify(r.error))
          resolve(replies.map(r=>r.result))
        } catch(e) { reject(e) }
      })
      child.stdin.end(input)
    })
  }
  const call = (name,args={})=>['tools/call',{name,arguments:args}]
  const [init,list,page,first] = await rpc(true,['initialize',{}],['tools/list'],['resources/read',{uri:'ui://elevator-wars/main'}],call('tick'))
  assert.ok(init.capabilities.experimental['x-air-app'])
  assert.ok(list.tools.some(t=>t.name==='tick'))
  assert.ok(!list.tools.some(t=>t.name==='say'))
  assert.match(page.contents[0].text,/function scene\(/)
  assert.equal(first.structuredContent.seed,42)
  const script = page.contents[0].text.split('<script type="module">')[1].split('</script>')[0]
  const check = spawnSync(process.execPath,['--input-type=module','--check'],{input:script,encoding:'utf8'})
  assert.equal(check.status,0,check.stderr)
  const [mcp,tools] = await rpc(false,['initialize',{}],['tools/list'])
  assert.ok(mcp.capabilities.tools)
  assert.ok(tools.tools.some(t=>t.name==='preview'))
  assert.ok(tools.tools.some(t=>t.name==='say'))
  assert.ok(!tools.tools.some(t=>t.name==='tick'))
  await Promise.all(['blue','gold'].map(side=>rpc(false,call('deploy',{side,strategy:{name:side,weights:{drop:1}}}))))
  const [state,event] = await rpc(true,call('facts'),call('event',{type:'rush'}))
  assert.equal(state.structuredContent.blue.strategy.name,'blue')
  assert.equal(state.structuredContent.gold.strategy.name,'gold')
  assert.equal(event.structuredContent.arrivals,42)
  const [preview,live,invalid] = await rpc(false,call('preview',{side:'blue',strategy:policy('express')}),call('facts'),call('event',{type:'oops'}))
  assert.equal(preview.structuredContent.time,300)
  assert.deepEqual(live.structuredContent,event.structuredContent)
  assert.equal(invalid.isError,true)
  const [restart,reset] = await rpc(true,call('control',{command:'restart',seed:123}),call('control',{command:'reset'}))
  assert.equal(restart.structuredContent.blue.strategy.name,'blue')
  assert.equal(restart.structuredContent.seed,123)
  assert.equal(reset.structuredContent.gold.strategy.name,'Express')
  await rpc(true,call('control',{command:'pause'}))
  await rpc(false,call('say',{message:'Проверим лифт?',suggest:'break',
    cues:{break:'Смотри на второй лифт!',start:'Поехали!'}}))
  const [paused,broken,again,cleared] = await rpc(true,call('facts'),call('event',{type:'break'}),
    call('control',{command:'restart'}),call('control',{command:'reset'}))
  assert.equal(paused.structuredContent.paused,true)
  assert.equal(paused.structuredContent.broken,false)
  assert.equal(paused.structuredContent.radio.at(-1).message,'Проверим лифт?')
  assert.equal(paused.structuredContent.radio.at(-1).suggest,'break')
  assert.equal(broken.structuredContent.radio.at(-1).message,'Смотри на второй лифт!')
  assert.equal(again.structuredContent.radio.at(-1).message,'Поехали!')
  assert.equal(cleared.structuredContent.radio.at(-1).speaker,'arena')
  await Promise.all(['blue','gold'].map(speaker=>rpc(false,call('say',{speaker,message:speaker}))))
  const [updated] = await rpc(true,call('facts'))
  assert.deepEqual(updated.structuredContent.radio.slice(-2).map(m=>m.speaker).sort(),['blue','gold'])
})
