import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {openSync,closeSync,mkdtempSync,readFileSync,readdirSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {stone,tee,deliver,traceDraw,settleDelivery,advanceIce} from './game/src/physics.js'
import {scoreEnd,nextHammer} from './game/src/scoring.js'
import {planDelivery} from './game/src/ai.js'

const files=readdirSync('game',{recursive:true,withFileTypes:true})
  .filter(f=>f.isFile()).map(f=>join(f.parentPath,f.name))
for(const file of files.filter(f=>f.endsWith('.js'))) {
  const check=spawnSync(process.execPath,['--check',file],{stdio:'inherit'})
  if(check.error) throw check.error
  assert.equal(check.status,0,check.stderr)
}
assert.deepEqual(scoreEnd([stone(0,1,tee),stone(0,32,tee),stone(1,60,tee),stone(0,90,tee)]),[2,0])
assert.deepEqual(scoreEnd([stone(1,120,tee),stone(1,121,tee)]),[0,1])
assert.deepEqual(scoreEnd([stone(0,25,tee),stone(1,-25,tee)]),[0,0])
assert.equal(nextHammer([0,0],1),1)
assert.equal(nextHammer([0,2],1),0)
assert.equal(nextHammer([3,0],0),1)
const draw=traceDraw(0,.76,1).at(-1),swept=traceDraw(0,.76,1,true).at(-1)
assert.ok(draw.x>0 && swept.x<draw.x && swept.y<draw.y)
const hit=deliver(0,0,1,0),target=stone(1,0,tee),pair=[hit,target]
let collisions=0
while(advanceIce(pair,hit,false,()=>collisions++)) {}
assert.equal(collisions,1)
assert.deepEqual(pair,[hit])
const guard=stone(1,0,299)
settleDelivery(pair,hit,[{...guard,original:guard}],2)
assert.deepEqual(pair,[guard])
for(let level=0;level<3;level++) {
  const rocks=[]
  for(let shot=0;shot<16;shot++) {
    const before=rocks.map(original=>({...original,original}))
    const p=planDelivery(rocks,shot%2,shot,level)
    const rock=deliver(shot%2,p.angle,p.power,p.spin)
    rocks.push(rock)
    let ticks=0
    while(advanceIce(rocks,rock,p.sweep&&!rock.hit)) assert.ok(++ticks<1500)
    settleDelivery(rocks,rock,before,shot)
    assert.ok(rocks.every(s=>Number.isFinite(s.x+s.y)))
  }
  assert.ok(scoreEnd(rocks).every(Number.isInteger))
}
console.log('Syntax, physics, guards, scoring, hammer and AI ends passed')
const dir=mkdtempSync('./.test-')
try {
  const log=join(dir,'stderr.log'),fd=openSync(log,'w')
  const result=spawnSync(process.execPath,['main.ts'],{stdio:['ignore','inherit',fd],env:{...process.env,MAKEFUN_OUTPUT_DIR:dir},encoding:'utf8'})
  closeSync(fd)
  result.stderr=readFileSync(log,'utf8')
  for(const file of files) assert.deepEqual(readFileSync(join(dir,file)),readFileSync(file))
  if(readdirSync('screenshots').some(name=>!name.startsWith('.'))) {
    assert.equal(result.status,0,result.stderr)
    JSON.parse(readFileSync(join(dir,'dossier.json'),'utf8'))
    console.log('Dossier built')
  } else {
    assert.equal(result.status,1)
    assert.match(result.stderr,/screenshots\/ holds no image/)
    console.log('Files copied. Expected empty screenshot rejection:',result.stderr.trim())
  }
} finally {
  rmSync(dir,{recursive:true,force:true})
}

// Regression cases use the same delivery and settlement paths as the match.
import {analyzeEnd,matchTotal} from './game/src/scoring.js'
const edge=[120,120.01].map(x=>scoreEnd([stone(0,x,tee)]))
assert.deepEqual(edge,[[1,0],[0,0]])
console.log('T01',edge)
const tied=scoreEnd([stone(1,20,tee),stone(0,-20,tee)])
assert.deepEqual(tied,[0,0])
console.log('T02',tied)
const nearest=stone(0,0,tee)
const analysis=analyzeEnd([nearest,stone(1,30,tee),stone(0,-30,tee)])
assert.deepEqual(analysis,{points:[1,0],scoring:[nearest]})
console.log('T03',analysis.points)
const retained=[0,1].map(h=>nextHammer(scoreEnd([]),h))
assert.deepEqual(retained,[0,1])
console.log('T04',retained)
for(let shot=0;shot<5;shot++){
  const shooter=stone(0,0,tee),board=[shooter]
  settleDelivery(board,shooter,[{...guard,original:guard}],shot)
  assert.deepEqual(board,shot<4?[guard]:[shooter])
  console.log('T06 throw',shot+1,'remaining y',board[0].y)
}
for(const y of [338,337.99]){
  const rock=stone(0,0,y),board=[rock]
  const message=settleDelivery(board,rock,[],5)
  assert.equal(board.length,y===338?0:1)
  console.log('T07',y,message)
}
const energy=board=>board.reduce((sum,s)=>sum+s.vx**2+s.vy**2,0)
for(const offset of [0,22]){
  const a=deliver(0,0,.76,0),board=[a,stone(1,offset,300)]
  let previous=energy(board),contacts=0
  for(let tick=0;;tick++){
    assert.ok(tick<1500)
    const moving=advanceIce(board,a,false,()=>contacts++)
    assert.ok(board.every(s=>Number.isFinite(s.x+s.y)))
    assert.ok(energy(board)<=previous+1e-6)
    previous=energy(board)
    if(!moving) break
  }
  assert.ok(contacts>0)
  console.log('T08 offset',offset,'contacts',contacts,'final energy',previous)
}
const incoming=deliver(0,0,.8,0)
const cluster=[incoming,...[-24,0,24].flatMap(x=>[154,178,202].map(y=>stone(1,x,y)))]
let ticks=0
while(advanceIce(cluster,incoming,false)) assert.ok(++ticks<1500)
assert.ok(incoming.hit&&cluster.length>=5)
const gaps=cluster.flatMap((a,i)=>cluster.slice(i+1).map(b=>Math.hypot(a.x-b.x,a.y-b.y)))
assert.ok(Math.min(...gaps)>23.5)
const rest=structuredClone(cluster)
for(let i=0;i<120;i++) assert.equal(advanceIce(cluster,incoming,false),false)
cluster.forEach((s,i)=>assert.ok(Math.hypot(s.x-rest[i].x,s.y-rest[i].y)<.1))
console.log('T09 ticks',ticks,'min distance',Math.min(...gaps))
assert.ok(Math.abs(swept.x)<Math.abs(draw.x)&&swept.y<draw.y)
console.log('T10',draw,swept)
let deliveries=0
for(let level=0;level<3;level++){
  let hammer=1
  const ends=[],totals=[0,0]
  for(let end=0;end<4;end++){
    const board=[],surface=newIce()
    for(let shot=0;shot<16;shot++){
      const team=shot%2?hammer:1-hammer
      const before=board.map(original=>({...original,original}))
      const p=planDelivery(board,team,shot,level,surface)
      assert.ok([p.angle,p.power,p.spin].every(Number.isFinite))
      const rock=deliver(team,p.angle,p.power,p.spin)
      board.push(rock)
      let frames=0
      do {
        assert.ok(++frames<1500)
        const moving=advanceIce(board,rock,p.sweep&&!rock.hit&&rock.y>50&&rock.vy<0,null,surface)
        assert.ok([...board,rock].every(s=>Number.isFinite(s.x+s.y+s.vx+s.vy+s.rotation)))
        if(!moving) break
      } while(true)
      assert.equal(energy(board),0)
      deliveries++
      surface.commit()
      settleDelivery(board,rock,before,shot)
    }
    const points=scoreEnd(board)
    assert.ok(points.every(n=>Number.isInteger(n)&&n>=0&&n<=8))
    ends.push(points)
    totals[0]+=points[0]
    totals[1]+=points[1]
    hammer=nextHammer(points,hammer)
  }
  assert.equal(ends.length,4)
  for(const team of [0,1]) assert.equal(totals[team],matchTotal(ends,team))
  console.log('T05/T12',level,ends,totals)
}
assert.equal(deliveries,192)
console.log('T11 zero energy',deliveries)

import {newIce,reduction} from './game/src/physics.js'
const ice=newIce()
const brush=deliver(0,0,.72,0),sheet=[brush]
while(advanceIce(sheet,brush,true,null,ice)) {}
const mid={x:0,y:400}
assert.equal(ice.sample(mid),0)
ice.commit()
assert.deepEqual(reduction(ice.sample(mid)),{drag:.21,curl:.74})
assert.ok(ice.sample({...mid,x:24})>0 && ice.sample({...mid,x:24})<1)
assert.equal(ice.sample({...mid,x:40}),0)
const run=team=>{
  const rock=deliver(team,0,.62,1),board=[rock]
  while(advanceIce(board,rock,false,null,ice)) {}
  return [rock.x,rock.y]
}
const inherited=run(1)
assert.deepEqual(run(0),inherited)
ice.reset()
assert.equal(ice.lanes.length,0)
assert.equal(ice.sample(mid),0)
const clean=run(1)
assert.ok(inherited[1]<clean[1] && Math.abs(inherited[0])<Math.abs(clean[0]))
console.log('T13 lane inheritance and reset',inherited,clean)
