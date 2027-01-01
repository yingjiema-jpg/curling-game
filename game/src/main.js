import {stone,step,deliver,advanceIce,settleDelivery,clamp,hack,traceDraw,guard,touchesHouse} from './physics.js'
import {scoreEnd,nextHammer,matchTotal} from './scoring.js'
import {planDelivery} from './ai.js'
import {renderMatch,resizeRink} from './render.js'
import * as sound from './audio.js'

const $=selector=>document.querySelector(selector)
const dialog=$('dialog'),sheet=$('#sheet')
const g={level:1,demo:new URLSearchParams(location.search).get('demo')==='1'}
let inputOwner=null,holding=false,accumulator=0,lastFrame=0
const teamNames=['Red','Yellow']
const total=t=>matchTotal(g.ends,t)
const human=()=>!g.demo && g.team===0

function startMatch(title=false) {
  dialog.close()
  cancelHold()
  accumulator=0
  lastFrame=performance.now()
  Object.assign(g,{paused:false,before:[],message:"",charged:false,guided:false,swept:false,ends:[],hammer:1,shot:0,angle:-.052,team:0,power:0,spin:1,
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
  cancelHold()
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
  cancelHold()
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
  const n=points[0]+points[1],winner=points[1]?1:0
  const rival=teamNames[1-winner]
  const outcome=n?teamNames[winner].toUpperCase()+' +'+n:'Blank end'
  const reason=!n?(g.stones.some(touchesHouse)?'Nearest stones tied':'No stones in the house'):
    n+(n===1?' stone':' stones')+(g.stones.some(s=>s.team!==winner&&touchesHouse(s))?
      " closer than "+rival+"'s nearest":' in the house · '+rival+' has none')
  const result=total(0)===total(1)?'Match drawn':total(0)>total(1)?(g.demo?'Red wins':'You win!'):'Yellow wins'
  const final=g.phase==='result'
  const breakdown=g.ends.map(([a,b],i)=>'<div>End '+(i+1)+' &nbsp; '+a+' – '+b+'</div>').join('')
  openPanel(final?'MATCH COMPLETE':'END '+g.ends.length+' OF 4',
    '<h2>'+(g.demo?'RED':'YOU')+' '+total(0)+' · SKIP '+total(1)+'</h2>'+
    (final?'<b>'+result+'</b><h3>End scores</h3>'+breakdown:'<canvas id="review"></canvas>')+
    '<p>END '+g.ends.length+' · '+outcome+'<br>'+reason+'</p>'+
    (final?'':(n?'Next hammer':'Hammer retained')+' · '+teamNames[g.hammer]),
    final?'Play again':'CLICK TO CONTINUE',final?()=>startMatch():beginEnd)
}
function canSweep() {
  return g.phase==='slide' && g.stones.includes(g.active) &&
    !g.active.hit && g.active.y>50 && g.active.vy<0
}
function preview() {
  const p=traceDraw(g.angle,g.power,g.spin).at(-1)
  return touchesHouse(p)?'Draw':guard(p)?'Guard':p.y>=338?'Too short':'Through'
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
    g.brushing=(human()?holding:g.plan.sweep) && canSweep()
    if(human() && g.brushing && (g.sweepTime+=step)>=.4) g.swept=true
    if(!advanceIce(g.stones,g.active,g.brushing,sound.clack)) finishDelivery()
    else if(!canSweep()) g.brushing=false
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
  $('#count').textContent=g.phase==='slide'?'In motion':title?'House preview':points[0]?'Red lies '+points[0]:points[1]?'Yellow lies '+points[1]:'No stones scoring'
  let table='<div class="row"><span>TEAM</span><span>1</span><span>2</span><span>3</span><span>4</span><span>Σ</span></div>'
  for(const t of [0,1]) {
    const color=t?'#ffce31':'#ff5867'
    const used=g.shot+Number(g.phase==='slide')
    const thrown=done?8:Math.floor(used/2)+(used%2 && t!==g.hammer?1:0)
    table+='<div class="row"><span style="color:'+color+'">'+(t?'Yellow':g.demo?'Red':'You')+(!done&&g.hammer===t?' <span class="hammer"></span>':'')+'</span>'
    for(let i=0;i<4;i++) table+='<span>'+(g.ends[i]?.[t]??'·')+'</span>'
    table+='<span>'+total(t)+'</span></div><div class="rocks" style="--team:'+color+'">'+
      '<em></em>'.repeat(8-thrown)+'<em class="used"></em>'.repeat(thrown)+'</div>'
  }
  $('#score').innerHTML=table
  document.body.dataset.phase=g.phase
  $('#meter').classList.toggle('focus',g.phase==='aim'&&(g.guided||g.charging))
  if(title) return
  $('#turn').textContent=(human()?'Your throw':teamNames[g.team]+' · CPU')+' / '+Math.min(8,Math.floor((g.shot-Number(g.phase==='settled'))/2)+1)+' of 8'
  $('#turn').style.color=g.team?'#ffce31':'#ff6874'
  if(done) $('#turn').textContent=g.phase==='result'?'MATCH COMPLETE':'END '+end+' OF 4'
  const instructions={
    aim:g.charging?['Set power',preview()]:['Aim your shot',g.guided?
      'Hold the mouse button to charge. Release to throw — and watch the weight.':'Move on the ice or use ← →. Hold click or Space for power.'],
    plan:['Lining up', 'Planned shot · '+g.plan?.type],
    slide:[g.brushing?'Sweeping!':'On the ice',!human()?'Computer delivery · '+g.plan?.type:
      !canSweep()?(g.active?.hit?'Contact · sweeping ended':'Sweeping ended'):
      g.brushing?'Sweeping · farther and straighter':g.swept?'Hold to sweep':'Hold again — or press Space — to sweep while it slides.'],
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
  const review=$('#review')
  if(review) {
    const zoom=$('#zoom')
    review.width=review.height=zoom.width
    review.getContext('2d').drawImage(zoom,0,0)
  }
}
function toggleHelp() {
  if(dialog.open) {
    if(g.paused) $('#continue').click()
    return
  }
  g.paused=true
  cancelHold()
  updateHud()
  openPanel('How to play',`
  <p>Aim on the ice or tap ← →. A / D bends the path left or right. The dotted line previews a draw on clear ice.</p>
  <p>Hold the mouse on the ice or Space to charge. Release near 76% for the button, earlier for a guard or later for a takeout. Hold again to sweep farther and straighter.</p>
  <p>Clear the far hog line. Opposing guards outside the house are protected from removal on throws 1–4.</p>
  <p>Each team throws eight stones. Count one for each stone touching the house closer than the nearest opponent. The scoring team throws first next end. A blank keeps the hammer.</p>
  <p>Highest total after four ends wins. M toggles sound.</p>`,g.phase==='title'?'Back':'Resume',()=>{g.paused=false;lastFrame=performance.now();accumulator=0})
}
function setCurl(spin) {
  if(g.phase==='aim') {g.guided=!g.charged;g.spin=spin;updateHud()}
}
function aimAtPointer(e) {
  if(!e.isPrimary||g.phase!=='aim'||g.charging||dialog.open) return
  const box=sheet.getBoundingClientRect()
  const x=(e.clientX-box.left)*360/box.width-180
  const y=(e.clientY-box.top)*820/box.height
  g.angle=clamp(Math.atan2(x,Math.max(100,hack-y)),-.34,.34)
}
function cancelHold() {
  inputOwner=null
  holding=g.charging=g.brushing=false
  g.power=g.chargeTime=g.sweepTime=0
}
function beginHold(owner) {
  if(dialog.open||!human()||inputOwner!==null) return false
  if(g.phase==='aim') {
    g.charging=true
    g.power=g.chargeTime=0
    updateHud()
  } else if(canSweep()) holding=true
  else return false
  inputOwner=owner
  return true
}
function endHold(owner,cancel=false) {
  if(owner!==inputOwner) return
  const short=g.charging && g.chargeTime<.1-1e-9
  inputOwner=null
  holding=false
  if(cancel||short||dialog.open) {
    cancelHold()
    updateHud()
    if(short&&!cancel) $('#hint').textContent='Hold to charge'
  } else if(g.charging) {
    g.charged=true
    g.guided=false
    releaseStone()
  } else g.sweepTime=0
}
function updateMuteButton() {
  $('#mute').innerHTML=(sound.muted?'Muted':'Sound')+' <kbd>M</kbd>'
}
function bindControls() {
  window.addEventListener('resize',()=>{resizeRink();renderMatch(g,performance.now())})
  window.addEventListener('pointerdown',sound.enableSound)
  sheet.onpointermove=aimAtPointer
  window.addEventListener('pointerdown',e=>{
    if(!e.isPrimary||e.button!==0||inputOwner!==null||e.target.closest('button')) return
    if(e.target===sheet) aimAtPointer(e)
    else if(!canSweep()) return
    if(beginHold(e.pointerId)) sheet.setPointerCapture(e.pointerId)
  })
  window.onpointerup=e=>endHold(e.pointerId)
  window.onpointercancel=sheet.onlostpointercapture=e=>endHold(e.pointerId,true)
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
    if(key===' '){e.preventDefault();beginHold('keyboard')}
    if(g.phase==='aim' && ['arrowleft','arrowright'].includes(key))
      g.angle=clamp(g.angle+(key==='arrowleft'?-.005:.005),-.34,.34)
  }
  window.onkeyup=e=>{if(e.key===' ') endHold('keyboard')}
}
function frame(time) {
  const live=!dialog.open || (g.demo&&!g.paused)
  if(live) {
    accumulator+=clamp((time-lastFrame)/1000,0,.08)*(g.demo?7:g.phase==='slide'&&!human()?1.65:1)
    const brushing=g.brushing,available=canSweep(),guided=g.swept
    while(accumulator>=step) {
      advanceMatch()
      accumulator-=step
    }
    if(brushing!==g.brushing||available!==canSweep()||guided!==g.swept) updateHud()
    if(g.charging) $('#hint').textContent=preview()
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
