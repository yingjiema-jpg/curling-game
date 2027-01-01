import {distance,touchesHouse,tee,hack,guard,powerForRange,traceDraw,clamp} from './physics.js'

function chooseTarget(stones,team,shot) {
  const closest=stones.filter(touchesHouse).sort((a,b)=>distance(a)-distance(b))[0]
  if(closest?.team===team && shot<15 && !stones.some(s=>guard(s)&&Math.abs(s.x-closest.x)<24))
    return {type:'Guard',x:closest.x*.8,y:300}
  if(closest && closest.team!==team && distance(closest)<85) {
    if(closest.y<tee-10 && shot<13 && Math.random()<.6)
      return {type:'Freeze',x:closest.x,y:closest.y+25}
    return {type:'Takeout',x:closest.x,y:closest.y+22}
  }
  if(!shot && Math.random()<.48) return {type:'Guard',x:0,y:305}
  return {type:'Draw',x:0,y:tee}
}

export function planDelivery(stones,team,shot,level,ice) {
  const target=chooseTarget(stones,team,shot)
  const sweep=Math.random()<.48
  let best
  for(const spin of [-1,1]) for(const offset of [0,26,-26,52,-52]) {
    const x=target.x+offset,y=target.y
    const range=Math.hypot(x,hack-y)
    let power=target.type==='Takeout'?.98:powerForRange(range*(sweep?.84:1))
    let angle=Math.atan2(x,hack-y),path
    for(let i=0;i<3;i++) {
      path=traceDraw(angle,power,spin,sweep,ice)
      if(ice && target.type!=='Takeout')
        power=clamp(powerForRange((hack-tee)*(.32+.895*power)**2*range/Math.hypot(path.at(-1).x,hack-path.at(-1).y)),0,1)
      const aim=path.find(p=>p.y<=y) || path.at(-1)
      angle+=(x-aim.x)/(hack-y)
    }
    let cost=Math.abs(offset)+Math.random()*4
    for(const s of stones) {
      if(s.y<=y+6) continue
      const p=path.find(p=>p.y<=s.y)
      if(p && Math.abs(p.x-s.x)<24) cost+=shot<4 && guard(s)?300:80
    }
    if(!best || cost<best.cost)
      best={cost,angle,power,spin,sweep,type:offset?'Draw':target.type}
  }
  const error=()=> (Math.random()+Math.random()-1)*[65,31,11][level]
  best.angle+=error()/600
  best.power=clamp(best.power+error()/1100,0,1)
  return best
}
