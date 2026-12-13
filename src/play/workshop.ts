import type {Group} from 'three'
import {Demonstrator} from '../world/demonstrator'
import {clamp} from '../geo'
import {hands} from './hud'
import {find,focus,type Session,type PlayContext} from './context'
import {singleSteps} from './craft'
import './arm-panel.css'

// The drive belongs to the actual model in the workshop. Leave the star in
// the last completed position on the bench, even if a visitor walks away.
const installations=new WeakMap<Group,{drive:Demonstrator;seated:boolean}>()
const stops=[0,.137,.275,.346,.5]
type Direction=1|-1

export function workshop(ctx:PlayContext):Session{
 const view=ctx.views?.()?.open(ctx)
 const room=view?.scene.getObjectByName('mill · inside') as Group|undefined
 const hud=hands(ctx,'Brass star demonstration')
 const {top,line,actions}=hud
 const star=room?.getObjectByName('ArmStar'),cup=room?.getObjectByName('ArmSeat')
 if(!view||!room||!star||!cup){
  line.textContent='The little arm is on the workbench inside the mill.'
  focus(find(top,'[data-exit]'))
  return {}
 }
 singleSteps(ctx)
 let installation=installations.get(room)
 if(!installation){
  installation={drive:new Demonstrator(room),seated:false}
  installations.set(room,installation)
 }
 const machine=installation
 let now=machine.seated?.5:0
 let goal=now,direction:Direction=machine.seated?-1:1
 let running=false,readout='',pausedAt:number|undefined
 let radians=0
 let drag:{id:number;y:number;f:number;moved:boolean;wasRunning:boolean;wasGoing:Direction;seated:boolean}|undefined
 const touch=document.createElement('button')
 touch.dataset.armPiece=''
 touch.style.touchAction='none'
 touch.style.cursor='grab'
 touch.setAttribute('aria-label','Move the brass star')
 ctx.stage.append(touch)
 view.contact(touch,p=>{
  star.getWorldPosition(p)
  const y=p.y
  cup.getWorldPosition(p)
  p.y=(y+p.y)/2+.054
  return p
 },.334,1.45)
 actions.innerHTML='<button type="button" data-arm-play></button><button type="button" data-arm-step>One step</button><button type="button" data-arm-lab>Program arm</button>'
 const play=find(actions,'[data-arm-play]'),step=find(actions,'[data-arm-step]')
 const program=find(actions,'[data-arm-lab]')
 let lab:ReturnType<typeof import('./arm-panel').armPanel>|undefined
 function demo(){
  if(!lab?.active)return false
  lab.show(false)
  touch.hidden=false
  machine.drive.seek(now)
  readout=''
  read()
  focus(program)
  return true
 }
 program.onclick=async()=>{
  if(ctx.paused()||program.disabled)return
  program.disabled=true
  try{
   const {armPanel}=await import('./arm-panel')
   if(ctx.paused())return
   cancel()
   if(running)pausedAt=goal
   running=false
   radians=0
   lab??=armPanel(ctx,view,room,machine.drive,hud,demo)
   touch.hidden=true
   lab.show(true)
  }catch(e){
   console.error(e)
   line.textContent='The sorting jig could not load. Try opening it again.'
  }finally{program.disabled=false}
 }
 function read(){
  const f=now,dropping=direction===1
  const phase=f===0?'held':f===.5?'seated':f>=.346?'open':f>=.275?'contact':f<=.147?'arc':'level'
  if(ctx.stage.dataset.arm!==phase)ctx.stage.dataset.arm=phase
  if(ctx.stage.dataset.moving!==String(running))ctx.stage.dataset.moving=String(running)
  const prompt=running?'Pause':f===0?'Set it down':f===.5?'Pick it up':pausedAt!==undefined?'Resume':dropping?'Finish placing':'Finish lifting'
  if(play.textContent!==prompt)play.textContent=prompt
  const text=phase==='held'?'Tap the star or drag it down to the cup.':
    phase==='seated'?'The star is back in its cup.':
    phase==='open'?dropping?'The fingers swing clear.':'The open hand lowers.':
    phase==='contact'?dropping?'The star touches down.':'The fingers close.':
    'Watch how the wrist stays level.'
  if(text!==readout){line.textContent=readout=text}
 }
 function set(f:number,quiet=false){
  const prior=now
  now=clamp(f,0,.5)
  const movement=machine.drive.seek(now)
  if(!quiet&&!ctx.reduced())radians+=movement
  if(!quiet){
   if(prior<.275&&now>=.275)ctx.sound('bell',3)
   if(prior>.346&&now<=.346)ctx.sound('click')
   if(prior>0&&now===0)ctx.sound('pluck',2)
  }
  if(now===0||now===.5){
   direction=now===.5?-1:1
   machine.seated=now===.5
  }
 }
 function start(f:number){
  goal=f
  direction=f>now?1:-1
  pausedAt=undefined
  running=now!==f
  if(ctx.reduced()){
   set(goal)
   running=false
  }else if(running)ctx.sound('turn')
  read()
 }
 function go(){
  if(ctx.paused()||drag)return
  if(running){pausedAt=goal;running=false;read();return}
  start(pausedAt??(direction===1?.5:0))
 }
 function one(d:Direction=direction){
  if(ctx.paused()||drag)return
  const next=d>0?stops.find(t=>t>now+.0001):stops.findLast(t=>t<now-.0001)
  if(next!==undefined)start(next)
 }
 play.onclick=go
 step.onclick=()=>one()
 touch.onpointerdown=e=>{
  if(ctx.paused()||drag||e.button!==0)return
  touch.setPointerCapture(e.pointerId)
  drag={id:e.pointerId,y:e.clientY,f:now,moved:false,wasRunning:running,wasGoing:direction,seated:machine.seated}
  running=false
  touch.style.cursor='grabbing'
 }
 touch.onpointermove=e=>{
  if(!drag||e.pointerId!==drag.id||ctx.paused())return
  const d=e.clientY-drag.y
  if(!drag.moved&&Math.abs(d)<6)return
  drag.moved=true
  const next=drag.f+.5*d/clamp(innerHeight*.225,74,166)
  direction=next>now?1:-1
  set(next)
  read()
 }
 touch.onpointerup=e=>{
  if(!drag||e.pointerId!==drag.id)return
  const was=drag;drag=undefined
  touch.style.cursor='grab'
  if(!was.moved){
   running=was.wasRunning
   go()
  }else if(now>0&&now<.5){
   start(now>.263?.5:0)
  }else read()
 }
 touch.onclick=e=>{if(e.detail===0)go()}
 function cancel(){
  if(!drag)return
  const was=drag
  drag=undefined
  running=was.wasRunning
  direction=was.wasGoing
  touch.style.cursor='grab'
  machine.seated=was.seated
  set(was.f,true)
  read()
 }
 touch.onpointercancel=e=>{if(drag?.id===e.pointerId)cancel()}
 touch.onlostpointercapture=e=>{if(drag?.id===e.pointerId)cancel()}
 ctx.stage.addEventListener('keydown',e=>{
  if(lab?.active||ctx.paused()||e.repeat||e.altKey||e.metaKey||e.ctrlKey)return
  if(e.key==='ArrowRight'||e.key==='ArrowDown'){e.preventDefault();one(1)}
  if(e.key==='ArrowLeft'||e.key==='ArrowUp'){e.preventDefault();one(-1)}
 },{signal:ctx.signal})
 view.tick=dt=>{
  if(lab?.active){lab.frame(dt);return}
  if(running){
   const remaining=Math.abs(now-goal),delta=dt/5.2
   if(remaining<=delta){
    running=false
    set(goal)
   }else set(now+direction*delta)
   read()
  }
  // Scrubbing can deliver more than one change between two rendered poses.
  if(radians&&dt>0)ctx.sound('servo',radians/dt)
  radians=0
 }
 view.onExit(()=>{cancel();lab?.show(false);machine.drive.seek(machine.seated?.5:0)})
 read()
 focus(play)
 return {escape:()=>lab?.cancel()||demo(),pause(on){if(on){cancel();lab?.pause();radians=0}}}
}
