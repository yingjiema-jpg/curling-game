import {distance,touchesHouse} from './physics.js'

export function scoreEnd(stones) {
  const rocks=stones.filter(touchesHouse).sort((a,b)=>distance(a)-distance(b))
  return [0,1].map(team=>{
    const rival=rocks.find(s=>s.team!==team)
    return rocks.filter(s=>s.team===team && (!rival || distance(s)<distance(rival))).length
  })
}

export function nextHammer(points,hammer) {
  return points[0]?1:points[1]?0:hammer
}
