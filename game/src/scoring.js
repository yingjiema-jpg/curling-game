import {distance,touchesHouse} from './physics.js'

export function analyzeEnd(stones) {
  const rocks=stones.filter(touchesHouse).sort((a,b)=>distance(a)-distance(b))
  const scoring=rocks.filter(s=>{
    const rival=rocks.find(other=>other.team!==s.team)
    return !rival || distance(s)<distance(rival)
  })
  return {scoring,points:[0,1].map(t=>scoring.filter(s=>s.team===t).length)}
}

export function scoreEnd(stones) {
  return analyzeEnd(stones).points
}

export function nextHammer(points,hammer) {
  return points[0]?1:points[1]?0:hammer
}

export function matchTotal(ends,team) {
  return ends.reduce((sum,end)=>sum+end[team],0)
}
