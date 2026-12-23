import {writeFileSync} from 'node:fs'
import {create, incident, step, snapshot} from '../plugins/elevator-wars/apps/elevator-wars/engine.mjs'
import {scene} from '../plugins/elevator-wars/apps/elevator-wars/scene.mjs'

const game = create(42)
for (let i=0; i<54; i++) {
  if (i===27) incident(game,'conference')
  if (i===46) incident(game,'rush')
  step(game)
}
writeFileSync(new URL('../docs/race.svg',import.meta.url),scene(snapshot(game))+'\n')
