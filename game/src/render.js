import {analyzeEnd} from './scoring.js'
import {tee,hack,hog,house,traceDraw,stone} from './physics.js'

const sheet=document.querySelector('#sheet'),zoom=document.querySelector('#zoom')
const ice=document.createElement('canvas')
const colors=['#E85C65','#EBC34B']
let particles=[],tracks=[],seed=6
function random() {
  seed=(seed*16807)%2147483647
  return seed/2147483647
}
function surface(canvas,w,h) {
  const scale=canvas===ice?3:devicePixelRatio*canvas.clientWidth/w
  canvas.width=Math.round(w*scale)
  canvas.height=Math.round(h*scale)
  const c=canvas.getContext('2d')
  c.setTransform(canvas.width/w,0,0,canvas.height/h,0,0)
  return c
}
function disk(c,x,y,r,color) {
  c.beginPath()
  c.arc(x,y,r,0,Math.PI*2)
  c.fillStyle=color
  c.fill()
}
function line(c,x,y,u,v,color,width=1) {
  c.beginPath()
  c.moveTo(x,y)
  c.lineTo(u,v)
  c.strokeStyle=color
  c.lineWidth=width
  c.stroke()
}
function gradient(c,x,y,u,v,...stops) {
  const g=c.createLinearGradient(x,y,u,v)
  stops.forEach((s,i)=>g.addColorStop(i/(stops.length-1),s))
  return g
}
function drawPolarNight() {
  const c=surface(document.querySelector('#landscape'),innerWidth,innerHeight)
  const w=innerWidth,h=innerHeight
  c.fillStyle=gradient(c,0,0,0,h,'#081525','#10405d','#39849b','#06172c')
  c.fillRect(0,0,w,h)
  for(let x=0;x<w;x+=2) {
    const wave=Math.sin(x/w*8+1)+.25*Math.sin(x/w*19)
    const y=h*(.36-.15*wave)
    c.globalAlpha=.15+random()*.1
    c.fillStyle=gradient(c,x,y,x+85,y-h*.34,'#0ce8b800','#4FE3C1','#9278E8','#00000000')
    c.beginPath()
    c.moveTo(x,y)
    c.lineTo(x+2,y)
    c.lineTo(x+87,y-h*.34)
    c.lineTo(x+85,y-h*.34)
    c.fill()
  }
  c.globalAlpha=1
  for(let i=0;i<470;i++) disk(c,random()*w,random()*h*.68,random()*1.1,'#ffffff90')
  for(let layer=0;layer<3;layer++) {
    let prev=h*.65
    for(let x=-50;x<w;) {
      const next=x+w*(.06+.095*random()),peak=x+(next-x)*(.25+.46*random())
      const y=h*(.35+layer*.135+random()*.18),base=y+h*(.09+random()*.12)
      c.fillStyle=['#285575','#163954','#0b233e'][layer]
      c.beginPath()
      c.moveTo(x,prev)
      c.lineTo(peak,y)
      c.lineTo(next,base)
      c.lineTo(next,h)
      c.lineTo(x,h)
      c.fill()
      c.fillStyle=['#6591a9','#315774','#153650'][layer]
      c.beginPath()
      c.moveTo(x,prev)
      c.lineTo(peak,y)
      for(let j=1;j<=9;j++) c.lineTo(peak-(peak-x)*(j*.083+random()*.32),y+(prev-y)*j*.14)
      c.fill()
      x=next
      prev=base
    }
  }
  for(let x=0;x<w;x+=5) {
    const y=h*(.76+Math.sin(x/w*10)*.05+random()*.13)
    c.fillStyle='#05182d'
    for(let i=0;i<6;i++) {
      c.beginPath()
      c.moveTo(x,y+i*10)
      c.lineTo(x-6-i*3,y+25+i*12)
      c.lineTo(x+6+i*3,y+25+i*12)
      c.fill()
    }
    c.fillRect(x-5,y+70,11,h)
  }
  c.fillStyle=gradient(c,0,0,0,h,'#02132b10','#01122c66','#021225bb')
  c.fillRect(0,0,w,h)
}

function paintPebbledSheet() {
  const c=surface(ice,360,820)
  c.fillStyle=gradient(c,0,0,360,0,'#c6dfea','#E5F2F7','#f8fdff','#def3ff','#c6dfea')
  c.fillRect(0,0,360,820)
  c.translate(180,0)
  for(const [r,color] of [[house,'#174780'],[76,'#f8ffff'],[48,'#E85C65'],[19,'#fff'],[5,'#255b99']])
    disk(c,0,tee,r,color)
  for(const y of [tee,tee-house,710]) line(c,-180,y,180,y,'#24487199',1.5)
  for(const y of [hog,658]) line(c,-180,y,180,y,'#cc3650',6)
  line(c,0,16,0,795,'#1a3e6e88',1.6)
  for(const sign of [-1,1]) {
    for(let y=10;y<820;y+=10) line(c,180*sign,y,(y%50?173:164)*sign,y,'#33678788',2)
    for(let j=0;j<3;j++) line(c,sign*(132+j*11),339,sign*(139+j*11),326,'#ce4056',5)
    line(c,sign*14,783,sign*43,783,'#294863',10)
    line(c,sign*14,781,sign*43,781,'#65829a',4)
  }
  for(let i=0;i<41000;i++) {
    const x=random()*360-180,y=random()*820
    c.fillStyle=i%2?'#ffffff09':'#32648408'
    c.fillRect(x,y,random()*1.6,random()*1.6)
    if(i<1300) line(c,x,y,x+random()*46-23,y+random()*120,'#ffffff44',random()*.8)
  }
}
export const horizontal=()=>matchMedia('(min-aspect-ratio: 6/5)').matches && document.body.dataset.phase!=='title'
// Keep the house circular and stretch only the approach.
let stretch=1
const project=y=>y<=300?y:300+(y-300)*stretch
export function iceY(u){
  const d=(1-u)*project(820)
  return d<=300?d:300+(d-300)/stretch
}
export function resizeRink() {
  seed=6
  drawPolarNight()
  paintPebbledSheet()
  if(horizontal()){
    stretch=(360*sheet.clientWidth/sheet.clientHeight-300)/520
    surface(sheet,project(820),360)
  } else {
    stretch=1
    surface(sheet,360,820)
  }
  surface(zoom,254,254)
}
function drawGraniteStone(c,s,scale=1,current=false) {
  c.save()
  c.translate(s.x,s.y)
  c.scale(scale,scale)
  c.shadowColor='#04213540'
  c.shadowBlur=4
  c.shadowOffsetY=2
  disk(c,1,3,12,'#243045')
  c.shadowColor='transparent'
  if(current) ring(c,'white',14,2/scale)
  disk(c,0,1,12,gradient(c,-12,0,12,0,'#223447','#c9d2d8','#57677a','#1a2435'))
  disk(c,0,-1,11.7,gradient(c,0,-12,0,10,'#fff','#8c9aaa','#485464'))
  disk(c,0,-1,10,'#263449')
  const color=colors[s.team]
  disk(c,0,-1.6,9.4,gradient(c,0,-11,0,8,s.team?'#ffff91':'#ff8690',color,s.team?'#d08703':'#ad0924'))
  c.translate(0,-2)
  c.rotate(s.rotation-.32)
  c.lineCap='round'
  line(c,-5,1,5,1,'#3f14248a',5)
  line(c,-5,-1,5,-1,color,4)
  line(c,-5,-2,4,-2,'#ffffffbb',1.2)
  c.restore()
}
function ring(c,color,r,width) {
  c.beginPath()
  c.arc(0,0,r,0,2*Math.PI)
  c.lineWidth=width
  c.strokeStyle=color
  c.stroke()
}
function drawShotGuide(c,g) {
  const path=traceDraw(g.angle,g.charging||g.active?g.power:.76,g.spin)
  const end=path.at(-1)
  c.beginPath()
  for(const p of path) c.lineTo(p.x,project(p.y))
  c.strokeStyle='#093764c9'
  c.lineWidth=2.8
  c.setLineDash([6,7])
  c.stroke()
  c.setLineDash([])
  disk(c,end.x,project(end.y),12,'#0c395554')
  c.strokeStyle='#073955'
  c.lineWidth=2
  c.stroke()
  disk(c,end.x,project(end.y),3,'white')
  for(let j=0;j<3;j++) {
    const p=path[2+j]
    if(!p) continue
    for(const d of [-1,1]) line(c,p.x,project(p.y),p.x+d*7,project(p.y)+6,'#0d4968',3)
  }
}
function sweepEffects(c,g,time) {
  const s=g.active && {...g.active,y:project(g.active.y)},x=Math.sin(time*.043)*17
  if(g.brushing) {
    tracks.push({x:s.x+x,y:s.y-27,time})
    for(let i=0;i<4;i++) particles.push({x:s.x+x,y:s.y-28,v:Math.random()-.5,time})
  }
  tracks=tracks.filter(p=>time-p.time<1250)
  particles=particles.filter(p=>time-p.time<300)
  for(const p of tracks) {
    c.globalAlpha=.8*(1-(time-p.time)/1250)
    line(c,p.x-10,p.y,p.x+10,p.y+4,'#73cce5',4)
    line(c,p.x-10,p.y,p.x+10,p.y+4,'white',2)
  }
  for(const p of particles) {
    const age=time-p.time
    c.globalAlpha=1-age/300
    disk(c,p.x+p.v*age*.32,p.y-age*.09,2,'white')
  }
  c.globalAlpha=1
  if(g.brushing) {
    c.save()
    c.translate(s.x+x,s.y-27)
    c.scale(s.x>0?-1:1,1)
    const stride=Math.sin(time*.018)*7
    const jacket=colors[g.team]
    c.lineCap='round'
    for(const side of [-1,1]) {
      const foot=66+side*stride
      line(c,60,-20,foot,-18+side*13,'#152942',9)
      line(c,foot,-21+side*13,foot,-14+side*13,'#071829',7)
    }
    disk(c,53,-21,15,'#142b42')
    disk(c,52,-22,13,jacket)
    for(const side of [-1,1]) {
      const grip=31+side*10
      line(c,52,-22+side*11,grip,-grip*.45,'#17263b',10)
      line(c,52,-22+side*11,grip,-grip*.45,jacket,7)
      disk(c,grip,-grip*.45,5,'#102133')
    }
    disk(c,47,-23,10,'#142b42')
    disk(c,46,-24,8,'white')
    line(c,44,-30,44,-18,jacket,3)
    c.rotate(.50)
    line(c,0,0,42,-55,'#182f47',5)
    line(c,0,0,42,-55,'#7da2ae',2)
    c.fillStyle='#102c42'
    c.fillRect(-14,-6,28,12)
    c.fillStyle='#27efba'
    c.fillRect(-12,-4,24,6)
    c.restore()
  }
}
export function renderMatch(g,time) {
  const c=sheet.getContext('2d')
  c.save()
  if(horizontal()){
    c.translate(project(820),0)
    c.rotate(Math.PI/2)
  }
  c.drawImage(ice,0,0,1080,900,0,0,360,300)
  c.drawImage(ice,0,900,1080,1560,0,300,360,520*stretch)
  c.translate(180,0)
  drawLanes(c,g)
  if(['aim','title','slide','settled'].includes(g.phase)) drawShotGuide(c,g)
  if(g.active && g.trail) {
    c.beginPath()
    for(const p of g.trail) c.lineTo(p.x,project(p.y))
    c.strokeStyle='#072743'
    c.lineWidth=6
    c.stroke()
    c.strokeStyle=g.team?'#ffd12e':'#ff334c'
    c.lineWidth=3.5
    c.stroke()
  }
  sweepEffects(c,g,time)
  if(g.phase==="slide" && g.active.y>hack-95 && !g.active.hit) {
    const travel=hack-g.active.y
    c.globalAlpha=Math.max(0,1-travel/95)
    c.lineWidth=3
    c.strokeStyle=colors[g.team]
    c.beginPath()
    c.arc(0,project(hack),13+travel*.26,0,Math.PI*2)
    c.stroke()
    c.globalAlpha=1
  }
  for(const s of g.stones) drawGraniteStone(c,{...s,y:project(s.y)},1,s===g.active&&g.phase==="slide")
  if(['title','aim','plan'].includes(g.phase)) drawGraniteStone(c,stone(g.team,0,project(hack)),1.3,true)
  c.restore()
  const z=zoom.getContext('2d')
  z.save()
  z.drawImage(ice,53*3,(tee-127)*3,762,762,0,0,254,254)
  z.translate(127,127-tee)
  for(const s of g.stones) drawGraniteStone(z,s)
  if(g.phase!=='slide') for(const s of analyzeEnd(g.stones).scoring) {
    z.save()
    z.translate(s.x,s.y)
    ring(z,'#805206',15,4)
    ring(z,'#ffdf66',15,2.5)
    z.restore()
  }
  z.restore()
}

function drawLanes(c,g) {
  c.save()
  c.lineCap=c.lineJoin='round'
  for(const lane of g.ice.lanes){
    c.beginPath()
    for(const p of lane) c.lineTo(p.x,project(p.y))
    const alpha=lane.owner===g.active?1:.48
    for(const [width,color] of [[60,'#007eb547'],[52,'#00bada55'],[42,'#00efd966'],[29,'#88fff4a8'],[16,'#ffffffaa']]){
      c.globalAlpha=alpha
      c.lineWidth=width
      c.strokeStyle=color
      c.stroke()
    }
    c.globalAlpha=alpha
    for(const offset of [-23,23]){
      c.beginPath()
      for(const p of lane) c.lineTo(p.x+offset,project(p.y))
      c.strokeStyle='white'
      c.lineWidth=1.8
      c.stroke()
    }
  }
  c.restore()
}
