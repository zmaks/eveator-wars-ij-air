export function scene(state, previous) {
  const parts = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 444" width="100%" role="img" aria-label="Twelve floors in each tower. People wait beside the three lift shafts.">']
  function rect(x,y,w,h,c) {
    parts.push(`<path fill="${c}" d="M${x} ${y}h${w}v${h}h-${w}z"/>`)
  }
  function label(x,y,text,color,size = 12,anchor = 'middle') {
    parts.push(`<text x="${x}" y="${y}" font-family="monospace" font-size="${size}" font-weight="bold" fill="${color}" text-anchor="${anchor}">${text}</text>`)
  }
  const ink = '#101629', blue = '#58d7ff', gold = '#ffc35e', coral = '#ff687d'
  const floorY = floor => 388 - floor * 29
  rect(0,0,800,444,ink)
  for (let j = 0; j < 9; j++) rect(0,40+j*42,800,42,['#171c36','#1a2141','#21294a','#2a3154','#343963','#45416d','#604979','#87597c','#cc787c'][j])
  for (let i = 1; i < 95; i++) rect(i*239%798,i*i*127%230,2,2,'#8998be')
  rect(389,19,20,22,'#ffedc6')
  rect(386,22,26,16,'#ffedc6')
  rect(384,16,19,18,ink)
  for (let i = 0; i < 27; i++) {
    const x = i*31, h = 49 + i*139%182
    rect(x,432-h,30,h,'#202641')
    for (let j=1; j<h/12; j++) {
      for (let k=0; k<3; k++) if ((i*j+k)%4) rect(x+4+k*8,432-h+j*12,4,6,(i+j+k)%5 ? '#485275' : '#f6a77d')
    }
  }
  function person(x,y,index,angry) {
    const shirt = angry ? coral : [blue,'#af92ff','#60dfbf',gold,'#eb91cd'][index%5]
    const skin = ['#fbbf91','#eb966d','#ac654d'][index%3]
    const stride = (state.time + index)%2
    rect(x+2,y-16,7,6,skin)
    rect(x+1,y-18,8,3,ink)
    rect(x+1,y-16,2,4,ink)
    rect(x+7,y-14,1,2,ink)
    rect(x+1,y-10,9,7,shirt)
    rect(x,y-9,2,5,skin)
    rect(x+2-stride,y-3,3,3,'#b9c9e6')
    rect(x+6+stride,y-3,3,3,'#b9c9e6')
    if (angry) label(x+5,y-20,'!',coral,10)
  }
  for (const side of ['blue','gold']) {
    const x = side === 'blue' ? 30 : 430, accent = side === 'blue' ? blue : gold
    const tower = state[side]
    rect(x-6,57,352,371,ink)
    rect(x+12,42,316,15,'#303957')
    rect(x+20,36,53,6,'#414c68')
    rect(x+256,27,3,18,'#6d7896')
    rect(x+255,24,5,5,coral)
    rect(x-6,54,352,4,accent)
    label(x+165,49,side.toUpperCase()+'  /  '+tower.cost,accent,14)
    for (let f=0; f<12; f++) {
      const y = floorY(f), q = tower.queues[f]
      rect(x,y,340,27,f%2 ? '#232d48' : '#273452')
      rect(x+31,y,2,27,'#414f6a')
      label(x+15,y+18,f ? f+1 : 'G',q.count ? accent : '#98a8c9')
      for (let i = 0; i < 3; i++) {
        rect(x+199+i*46,y,40,27,ink)
        rect(x+217+i*46,y,3,27,'#303b59')
      }
      for (let j=0; j<Math.min(q.count,9); j++) person(x+173-13*j,y+26,j+f,q.age>=30)
      if (q.count > 9) label(x+48,y+19,'+'+(q.count-9),accent,11)
      if (!q.count) {
        for (let j=0; j<3; j++) {
          rect(x+46+49*j,y+4,39,16,'#303f61')
          rect(x+63+49*j,y+4,3,16,'#232d48')
        }
        rect(x+42,y+23,143,2,'#405172')
      }
    }
    tower.cars.forEach((car,i) => {
      const offline = i===1 && state.broken && car.load===0
      const color = offline ? coral : accent
      const cy = floorY(car.floor), cx = x+200+i*46
      const before = previous?.[side].cars[i]
      parts.push(`<g transform="translate(${cx} ${cy})">`)
      if (before && before.floor !== car.floor && previous.time < state.time && state.time-previous.time <= 3) {
        parts.push(`<animateTransform attributeName="transform" type="translate" from="${cx} ${floorY(before.floor)}" to="${cx} ${cy}" dur="${Math.min(0.46,(state.time-previous.time)/state.speed)}s" fill="freeze"/>`)
      }
      rect(0,0,38,27,color)
      rect(3,3,32,21,ink)
      if (car.doors && !offline) {
        rect(4,4,4,19,color)
        rect(30,4,4,19,color)
      }
      label(19,17,offline ? '×' : car.load,color,15)
      for (let j=0; j<car.load; j++) rect(5+5*j,20,3,2,color)
      parts.push('</g>')
    })
    rect(x-6,419,352,3,accent)
  }
  rect(0,432,800,12,'#0e1426')
  for (let x=0; x<800; x+=35) rect(x,437,18,2,'#59657e')
  return parts.join('')+'</svg>'
}
