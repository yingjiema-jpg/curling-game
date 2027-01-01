let context,master,rumble,brush,noise
export let muted=false
export function enableSound() {
  try {
    const Audio=window.AudioContext || window.webkitAudioContext
    if(!Audio) return
    if(!context) initialize(Audio)
    context.resume()?.catch(()=>{})
  } catch {
    context=master=null
  }
}
function initialize(Audio) {
  context=new Audio()
  master=context.createGain()
  master.connect(context.destination)
  master.gain.value=muted?0:.5
  noise=context.createBuffer(1,context.sampleRate*2,context.sampleRate)
  const samples=noise.getChannelData(0)
  for(let i=0;i<samples.length;i++) samples[i]=Math.random()*2-1
  rumble=noiseLoop(230)
  brush=noiseLoop(3900)
}
function noiseLoop(frequency) {
  const source=context.createBufferSource(),filter=context.createBiquadFilter(),gain=context.createGain()
  source.buffer=noise
  source.loop=true
  filter.type='bandpass'
  filter.frequency.value=frequency
  gain.gain.value=0
  source.connect(filter).connect(gain).connect(master)
  source.start()
  return gain.gain
}
export function toggleMute() {
  muted=!muted
  if(master) master.gain.value=muted?0:.5
}
export function iceSounds(speed,sweep) {
  if(!context) return
  const t=context.currentTime
  rumble.setTargetAtTime(speed/950,t,.05)
  brush.setTargetAtTime(sweep?.085*(1+Math.sin(43*t)):0,t,.024)
}
function tone(freq,time,length,volume) {
  if(!context) return
  const osc=context.createOscillator(),gain=context.createGain(),start=context.currentTime+time
  osc.frequency.value=freq
  gain.gain.setValueAtTime(volume,start)
  gain.gain.exponentialRampToValueAtTime(.0001,start+length)
  osc.connect(gain).connect(master)
  osc.start(start)
  osc.stop(start+length)
}
export function clack(force) {
  tone(420,0,.085,force/440)
  tone(1450,0,.036,force/900)
}
export function scoreChime() {
  ;[523,659,784].forEach((hz,i)=>tone(hz,i*.1,.48,.18))
}
