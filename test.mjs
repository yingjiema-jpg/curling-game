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
