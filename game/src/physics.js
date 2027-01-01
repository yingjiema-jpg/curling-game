export const tee = 154, hack = 750, radius = 12, house = 108, hog = 350
export const clamp = (x,min,max) => Math.max(min,Math.min(max,x))
export const distance = s => Math.hypot(s.x,s.y-tee)
export const touchesHouse = s => distance(s)<=house+radius
export const guard = s => !touchesHouse(s) && s.y>tee && s.y+radius<hog
export const stone = (team,x=0,y=hack) => ({team,x,y,vx:0,vy:0,spin:0,rotation:0})
export const step = 1/120
const drag = 78
export const powerForRange = range => (Math.sqrt(range/(hack-tee))-.32)/.895

export function deliver(team,angle,power,spin) {
  const speed = Math.sqrt(2*drag*(hack-tee))*(.32+.895*power)
  return {...stone(team),vx:speed*Math.sin(angle),vy:-speed*Math.cos(angle),spin,speed}
}

// Four-unit cells. Keep fresh polish separate until the next delivery.
export function newIce() {
  const field=new Float32Array(91*206), fresh=new Map()
  const index=(x,y)=>Math.round(y/4)*91+Math.round((x+180)/4)
  return {
    lanes:[],
    sample:({x,y})=>field[index(x,y)]||0,
    brush(s) {
      let lane=this.lanes.at(-1)
      if(!lane || lane.owner!==s || Math.hypot(lane.at(-1).x-s.x,lane.at(-1).y-s.y)>5) {
        lane=[]
        lane.owner=s
        this.lanes.push(lane)
      }
      const {x,y}=s
      if(lane.length && Math.hypot(lane.at(-1).x-x,lane.at(-1).y-y)<2) return
      lane.push({x,y})
      for(let u=Math.max(-180,Math.ceil((x-30)/4)*4);u<=Math.min(180,x+30);u+=4)
        for(let v=Math.ceil((y-30)/4)*4;v<=y+30;v+=4) {
          const k=index(u,v), strength=clamp((30-Math.hypot(u-x,v-y))/16,0,1)
          if(strength>(fresh.get(k)||field[k])) fresh.set(k,strength)
        }
    },
    commit(){for(const [k,v] of fresh) field[k]=v;fresh.clear()},
    reset(){field.fill(0);fresh.clear();this.lanes.length=0}
  }
}
export const reduction=strength=>({drag:.21*strength,curl:.74*strength})

function slideAndCurl(s,sweep,ice) {
  const v = Math.hypot(s.vx,s.vy)
  if(!v) return
  const bonus=reduction(ice?.sample(s)||0)
  const next = Math.max(0,v-drag*(1-bonus.drag)*(sweep?.84:1)*step)
  const turn = s.spin*.16*(1-bonus.curl)*(1-v/s.speed)*(sweep?.35:1)*step || 0
  const x = s.vx*Math.cos(turn)-s.vy*Math.sin(turn)
  const y = s.vx*Math.sin(turn)+s.vy*Math.cos(turn)
  s.x += x*step*(v+next)/(2*v)
  s.y += y*step*(v+next)/(2*v)
  s.vx=x*next/v
  s.vy=y*next/v
  s.rotation+=s.spin*next*.012*step
}

function transferMomentum(a,b,clack) {
  const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy)
  if(d>=radius*2 || !d) return
  const nx=dx/d,ny=dy/d,overlap=(radius*2-d)/2
  a.x-=nx*overlap
  a.y-=ny*overlap
  b.x+=nx*overlap
  b.y+=ny*overlap
  const impulse=.965*((a.vx-b.vx)*nx+(a.vy-b.vy)*ny)
  if(impulse<=0) return
  a.vx-=impulse*nx
  a.vy-=impulse*ny
  b.vx+=impulse*nx
  b.vy+=impulse*ny
  a.spin=b.spin=0
  a.hit=b.hit=true
  clack?.(impulse)
}

export function advanceIce(stones,active,sweep,clack,ice) {
  if(sweep && stones.includes(active)) ice?.brush(active)
  for(const s of stones) slideAndCurl(s,s===active && sweep,ice)
  for(let i=0;i<stones.length;i++)
    for(let j=i+1;j<stones.length;j++) transferMomentum(stones[i],stones[j],clack)
  for(let i=stones.length-1;i>=0;i--) {
    const s=stones[i]
    if(Math.abs(s.x)>=180-radius || s.y<tee-house-radius || s.y>820) stones.splice(i,1)
  }
  return stones.some(s=>s.vx || s.vy)
}

export function traceDraw(angle,power,spin,sweep=false,ice) {
  const s=deliver(0,angle,power,spin),path=[{x:0,y:hack}]
  for(let i=1;s.vy || s.vx;i++) {
    slideAndCurl(s,sweep,ice)
    if(i%10===0 || !s.vy) path.push({x:s.x,y:s.y})
  }
  return path
}

export function settleDelivery(stones,active,before,shot) {
  if(shot<4 && before.some((s,i)=>s.team!==active.team && guard(s) && !stones.includes(s.original))) {
    stones.splice(0,stones.length,...before.map(({original,...s})=>s))
    return 'Protected guard • stones restored'
  }
  if(!stones.includes(active)) return 'Out of play'
  if(active.y+radius>=hog && !active.hit) {
    stones.splice(stones.indexOf(active),1)
    return 'Short of hog line'
  }
  return active.hit?'Contact':touchesHouse(active)?'In the house':'Guard in play'
}
