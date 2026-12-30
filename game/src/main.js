import {stone,step,deliver,advanceIce,settleDelivery,clamp,hack} from './physics.js'
import {scoreEnd,nextHammer} from './scoring.js'
import {planDelivery} from './ai.js'
import {renderMatch,resizeRink} from './render.js'
import * as sound from './audio.js'

const $=selector=>document.querySelector(selector)
const dialog=$('dialog'),sheet=$('#sheet')
const g={level:1,demo:new URLSearchParams(location.search).get('demo')==='1'}
let holding=false,accumulator=0,lastFrame=0
const teamNames=['Red','Yellow']
const total=t=>g.ends.reduce((sum,end)=>sum+end[t],0)
const human=()=>!g.demo && g.team===0

function startMatch(title=false) {
  dialog.close()
  Object.assign(g,{ends:[],hammer:1,shot:0,angle:-.052,team:0,power:0,spin:1,
    stones:[],active:null,charging:false,brushing:false,phase:'title'})
  holding=false
  $('#menu').hidden=!title
  $('#controls').hidden=title
  if(title) {
    g.stones=[stone(1,-59,129),stone(0,32,106),stone(0,-14,168),stone(1,47,182),
      stone(1,-43,217),stone(0,19,285)]
    updateHud()
  } else beginEnd()
}
function beginEnd() {
  g.stones=[]
  g.shot=0
  beginTurn()
}
function beginTurn() {
  g.team=g.shot%2?g.hammer:1-g.hammer
  g.phase=human()?'aim':'plan'
  g.angle=-.052
  g.spin=1
  g.power=0
  g.active=null
  holding=false
  if(!human()) {
    g.plan=planDelivery(g.stones,g.team,g.shot,g.level)
    g.spin=g.plan.spin
    g.angle=g.plan.angle
    g.timer=1.15
  }
  updateHud()
}
function releaseStone() {
  g.before=g.stones.map(s=>({...s,original:s}))
  g.active=deliver(g.team,g.angle,g.power,g.spin)
  g.stones.push(g.active)
  g.phase='slide'
  g.charging=false
  holding=false
  updateHud()
}
function finishDelivery() {
  g.message=settleDelivery(g.stones,g.active,g.before,g.shot)
  g.shot++
  g.phase='settled'
  g.timer=1.25
  g.brushing=false
  updateHud()
}
function finishEnd() {
  const points=scoreEnd(g.stones)
  g.ends.push(points)
  g.hammer=nextHammer(points,g.hammer)
  g.phase=g.ends.length===4?'result':'summary'
  g.timer=3
  sound.scoreChime()
  updateHud()
  const outcome=points[0]?'Red scores '+points[0]:points[1]?'Yellow scores '+points[1]:'Blank end'
  const result=total(0)===total(1)?'Match drawn':total(0)>total(1)?(g.demo?'Red wins':'You win!'):'Yellow wins'
  const final=g.phase==='result'
  openPanel(final?result:outcome,
    '<h3>End '+g.ends.length+' of 4 · '+outcome+'</h3><h2>Red '+total(0)+' &nbsp;–&nbsp; '+total(1)+' Yellow</h2>'+
    (final?'Match complete':teamNames[g.hammer]+' has the hammer next end.'),
    final?'Play again':'Next end',final?()=>startMatch():beginEnd)
}
function advanceMatch() {
  if(g.phase==='aim' && g.charging) {
    g.chargeTime+=step
    g.power=1-Math.abs(1-(g.chargeTime/1.6)%2)
  }
  if(g.phase==='plan') {
    g.timer-=step
    g.power=g.plan.power*Math.min(1,(1.15-g.timer)*1.3)
    if(g.timer<=0) releaseStone()
  } else if(g.phase==='slide') {
    g.brushing=(human()?holding:g.plan.sweep) && g.stones.includes(g.active) &&
      !g.active.hit && g.active.y>50 && g.active.vy<0
    if(!advanceIce(g.stones,g.active,g.brushing,sound.clack)) finishDelivery()
  } else if(g.phase==='settled' && (g.timer-=step)<=0) {
    if(g.shot===16) finishEnd()
    else beginTurn()
  } else if(g.demo && dialog.open && (g.timer-=step)<=0) $('#continue').click()
}

function updateHud() {
  const title=g.phase==='title',done=['summary','result'].includes(g.phase)
  const end=done?g.ends.length:g.ends.length+1
  $('#end').innerHTML='End '+end+' / 4 <strong>'+(title?'Exhibition':g.demo?'Auto': ['Easy','Normal','Hard'][g.level])+'</strong>'
  const points=scoreEnd(g.stones)
  $('#count').textContent=title?'House preview':points[0]?'Red lies '+points[0]:points[1]?'Yellow lies '+points[1]:'No stones scoring'
  let table='<div class="row"><span>TEAM</span><span>1</span><span>2</span><span>3</span><span>4</span><span>Σ</span></div>'
  for(const t of [0,1]) {
    const color=t?'#ffce31':'#ff5867'
    const used=g.shot+Number(g.phase==='slide')
    const thrown=done?8:Math.floor(used/2)+(used%2 && t!==g.hammer?1:0)
    table+='<div class="row"><span style="color:'+color+'">'+(t?'Yellow':g.demo?'Red':'You')+(g.hammer===t?' <span class="hammer"></span>':'')+'</span>'
    for(let i=0;i<4;i++) table+='<span>'+(g.ends[i]?.[t]??'·')+'</span>'
    table+='<span>'+total(t)+'</span></div><div class="rocks" style="--team:'+color+'">'+
      '<em></em>'.repeat(8-thrown)+'<em class="used"></em>'.repeat(thrown)+'</div>'
  }
  $('#score').innerHTML=table
  if(title) return
  $('#turn').textContent=(human()?'Your throw':teamNames[g.team]+' · CPU')+' / '+Math.min(8,Math.floor((g.shot-Number(g.phase==='settled'))/2)+1)+' of 8'
  $('#turn').style.color=g.team?'#ffce31':'#ff6874'
  const instructions={
    aim:g.charging?['Set power','Release to throw. The white tick marks a draw to the button.']:['Aim your shot','Move on the ice or use ← →. Hold click or Space for power.'],
    plan:['Lining up', 'Planned shot · '+g.plan?.type],
    slide:[g.brushing?'Sweeping!':'On the ice',human()?'Hold click or Space to sweep for less curl and more distance.':'Computer delivery · '+g.plan?.type],
    settled:['Shot complete',g.message],
    result:['Full time','Match complete'],summary:['End complete','Scoring the house']
  }
  ;[$('#status').textContent,$('#hint').textContent]=instructions[g.phase]
  Array.from($('#spin').children).forEach((button,i)=>{
    button.classList.toggle('selected',g.spin===2*i-1)
    button.disabled=g.phase!=='aim'
  })
}
function openPanel(title,body,label,action) {
  $('#content').innerHTML='<h2>'+title+'</h2>'+body
  $('#continue').textContent=label
  $('#continue').onclick=()=>{dialog.close();action()}
  $('#restart').hidden=g.phase==='title'||g.phase==='result'
  $('#home').hidden=g.phase==='title'
  dialog.showModal()
}
function toggleHelp() {
  if(dialog.open) {
    if(g.paused) $('#continue').click()
    return
  }
  g.paused=true
  holding=g.charging=g.brushing=false
  updateHud()
  openPanel('How to play',`
  <p>Aim on the ice or tap ← →. A / D bends the path left or right. The dotted line previews a draw on clear ice.</p>
  <p>Hold the mouse on the ice or Space to charge. Release near 76% for the button, earlier for a guard or later for a takeout. Hold again to sweep farther and straighter.</p>
  <p>Clear the far hog line. Opposing guards outside the house are protected from removal on throws 1–4.</p>
  <p>Each team throws eight stones. Count one for each stone touching the house closer than the nearest opponent. The scoring team throws first next end. A blank keeps the hammer.</p>
  <p>Highest total after four ends wins. M toggles sound.</p>`,g.phase==='title'?'Back':'Resume',()=>{g.paused=false})
}
function setCurl(spin) {
  if(g.phase==='aim') {g.spin=spin;updateHud()}
}
function aimAtPointer(e) {
  if(g.phase!=='aim'||g.charging||dialog.open) return
  const box=sheet.getBoundingClientRect()
  const x=(e.clientX-box.left)*360/box.width-180
  const y=(e.clientY-box.top)*820/box.height
  g.angle=clamp(Math.atan2(x,Math.max(100,hack-y)),-.34,.34)
}
function beginHold() {
  if(dialog.open||!human()) return
  if(g.phase==='aim'&&!g.charging) {
    g.charging=true
    g.power=g.chargeTime=0
    updateHud()
  } else if(g.phase==='slide') holding=true
}
function endHold() {
  holding=false
  if(g.charging&&!dialog.open) releaseStone()
}
function updateMuteButton() {
  $('#mute').innerHTML=(sound.muted?'Muted':'Sound')+' <kbd>M</kbd>'
}
function bindControls() {
  window.addEventListener('resize',resizeRink)
  window.addEventListener('pointerdown',sound.enableSound)
  sheet.onpointermove=aimAtPointer
  sheet.onpointerdown=e=>{
    if(e.button!==0) return
    aimAtPointer(e)
    sheet.setPointerCapture(e.pointerId)
    beginHold()
  }
  window.addEventListener("pointerdown",e=>{
    if(g.phase==="slide" && e.button===0 && !e.target.closest("button")) beginHold()
  })
  window.onpointerup=endHold
  window.onblur=()=>{if(!dialog.open&&!g.demo&&g.phase!=='title') toggleHelp()}
  dialog.oncancel=e=>{e.preventDefault();toggleHelp()}
  $('#play').onclick=()=>startMatch()
  $('#restart').onclick=()=>{g.paused=false;startMatch()}
  $('#home').onclick=()=>{g.paused=g.demo=false;startMatch(true)}
  $('#mute').onclick=()=>{sound.toggleMute();updateMuteButton()}
  document.querySelectorAll('.help').forEach(button=>button.onclick=toggleHelp)
  Array.from($('#levels').children).forEach((button,i)=>button.onclick=()=>{
    $('#levels .selected').classList.remove('selected')
    button.classList.add('selected')
    g.level=i
  })
  Array.from($('#spin').children).forEach((button,i)=>button.onclick=()=>setCurl(2*i-1))
  window.onkeydown=e=>{
    if(!e.repeat) sound.enableSound()
    const key=e.key.toLowerCase()
    if(e.repeat&&!key.startsWith('arrow')) return
    if(key==='m') $('#mute').click()
    if(key==='h'||key==='?') toggleHelp()
    if(dialog.open||g.phase==='title') return
    if(key==='a'||key==='d') setCurl(key==='a'?-1:1)
    if(key===' '){e.preventDefault();beginHold()}
    if(g.phase==='aim' && ['arrowleft','arrowright'].includes(key))
      g.angle=clamp(g.angle+(key==='arrowleft'?-.005:.005),-.34,.34)
  }
  window.onkeyup=e=>{if(e.key===' ') endHold()}
}
function frame(time) {
  const live=!dialog.open || (g.demo&&!g.paused)
  if(live) {
    accumulator+=Math.min(.08,(time-lastFrame)/1000)*(g.demo?7:g.phase==='slide'&&!human()?1.65:1)
    const brushing=g.brushing
    while(accumulator>=step) {
      advanceMatch()
      accumulator-=step
    }
    if(brushing!==g.brushing) updateHud()
    const percent=Math.round(g.power*100)+'%'
    $('#percent').textContent=percent
    $('#meter div').style.width=percent
    renderMatch(g,time)
  }
  lastFrame=time
  sound.iceSounds(live&&g.phase==='slide'?Math.hypot(g.active.vx,g.active.vy):0,live&&g.brushing)
  requestAnimationFrame(frame)
}
resizeRink()
bindControls()
updateMuteButton()
startMatch(!g.demo)
requestAnimationFrame(frame)
