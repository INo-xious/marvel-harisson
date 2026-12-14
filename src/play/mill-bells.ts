import {TAU,smooth} from '../geo'
import {hands} from './hud'
import {find,focus,type Session} from './context'
import {beat,readSong,keepSong,names,pitches,strikes} from './bell-song'
import {frame} from './bell-frame'
import type {SceneView} from './views'
import type {Millworks} from '../world/engine'
import './mill-bells.css'

export function playBells(view:SceneView,drive:Millworks):Session{
 const ctx=view.ctx,stage=ctx.stage
 const {line,top,bottom,actions}=hands(ctx,'The mill bells','<button type="button" data-hear></button>')
 const house=view.scene.children.find(o=>o.name==='mill')
 if(!house){line.textContent='The mill is still loading.';focus(find(top,'[data-exit]'));return {}}
 const {rotor,pendants,hammer}=frame(view,house)
 drive.engage()
 const wet=ctx.records.state.mill,score=readSong()
 stage.classList.add('wheel-song')
 stage.dataset.current=String(wet)
 const hint='Tap a bell to tune it. Drag the rim to play.'
 const dry='Mend the pipes inside for running water.'
 const startLabel=wet?'Play on the current':'Crank once'
 const hear=find(top,'[data-hear]')
 const soundUI=()=>{
  hear.textContent=ctx.audioOn?.()?'Mute':'Sound on'
  hear.setAttribute('aria-pressed',String(!!ctx.audioOn?.()))
 }
 soundUI()
 hear.onclick=()=>{
  ctx.audioOn?.(!ctx.audioOn())
  soundUI()
  if(ctx.audioOn?.())ctx.sound('star',659.255)
 }
 actions.innerHTML='<button type="button" data-spin></button><button type="button" data-save-song>Keep tune</button><button type="button" data-undo-song>Undo</button>'
 const spin=find(actions,'[data-spin]'),save=find(actions,'[data-save-song]'),undo=find(actions,'[data-undo-song]')
 const edit=document.createElement('div')
 edit.className='mill-keys'
 edit.setAttribute('role','group')
 edit.setAttribute('aria-label','Eight bells. Press one to change its pitch. Use the left and right arrows to turn the wheel.')
 stage.insertBefore(edit,bottom)
 const button=(label:string)=>{
  const b=document.createElement('button')
  b.type='button';b.setAttribute('aria-label',label)
  edit.append(b)
  return b
 }
 const spindle=button(startLabel)
 spindle.dataset.crank=''
 // The handle runs in front of the hub. Its trigger includes the grip.
 view.contact(spindle,p=>rotor.localToWorld(p.set(.114,0,1.346)),.374)
 let angle=drive.turn,origin=angle,elapsed=0,playing=false
 let impact=2,turns=0,lockClicks=false
 let drag:{id:number,start:number,x:number,y:number,moved:boolean}|undefined
 const history:{k:number,n:number}[]=[]
 let lastNote=-1
 const controls=()=>{
  spin.textContent=playing?'Stop':startLabel
  spindle.setAttribute('aria-label',spin.textContent)
  spin.setAttribute('aria-pressed',String(playing))
  stage.dataset.spinning=String(playing)
  save.disabled=!score.some(Boolean)
  undo.disabled=!history.length
  stage.dataset.tune=score.join('')
 }
 function strike(k:number,manual=false){
  const n=score[k]
  lastNote=k
  stage.dataset.beat=String(k)
  if(!manual)impact=0
  if(n){ctx.sound('star',pitches[n]);pendants[k].strike()}
  else if(!manual)ctx.sound('click')
 }
 function turn(to:number){
  strikes(angle,to,k=>strike(k))
  angle=to
 }
 function halt(){
  playing=false
  elapsed=0
  lastNote=-1
  drag=undefined
  controls()
 }
 function crank(){
  if(ctx.paused())return
  if(playing){halt();line.textContent=hint;return}
  playing=true
  turns=elapsed=0
  drag=undefined
  origin=angle
  soundUI()
  controls()
  line.textContent=wet?'Tap any bell to change the tune.':'One turn by hand. '+dry
 }
 function announce(k:number,n:number){
  return 'Bell '+(k+1)+' · '+names[n]
 }
 function set(k:number,n:number){
  score[k]=n
  pendants[k].tune(n)
  const item=buttons[k]
  item.setAttribute('aria-label',announce(k,n))
  item.dataset.pitch=String(n)
 }
 function tune(k:number,undoChange?:number){
  if(ctx.paused())return
  if(undoChange===undefined){
   history.push({k,n:score[k]})
   if(history.length>64)history.shift()
  }
  set(k,undoChange??(score[k]+1)%names.length)
  line.textContent=announce(k,score[k])+(score[k]?'':' · Tap again to ring.')
  strike(k,true)
  controls()
 }
 const buttons=pendants.map(({point},i)=>{
  const item=button('')
  item.dataset.bell=String(i)
  item.setAttribute('aria-keyshortcuts',String(i+1))
  item.onclick=e=>{if(!lockClicks||!e.detail)tune(i)}
  view.contact(item,p=>point.localToWorld(p.set(0,0,.179)),.314)
  return item
 })
 score.forEach((n,i)=>set(i,n))
 function undoNote(){
  if(ctx.paused())return
  const note=history.pop()
  if(note)tune(note.k,note.n)
 }
 undo.onclick=undoNote
 spin.onclick=crank
 spindle.onclick=e=>{if(!lockClicks||!e.detail)crank()}
 save.onclick=()=>{
  if(!score.some(Boolean)||ctx.paused())return
  keepSong(score)
  ctx.collect?.('mill-song','Mill music box','Your eight notes from the waterwheel. Tune the bells again to change the song.')
  line.textContent='Your music box is in the satchel.'
  ctx.sound('turn')
 }
 const projection=rotor.position.clone()
 function bearing(e:PointerEvent){
  rotor.localToWorld(projection.set(0,0,.951)).project(view.camera)
  const dx=e.clientX-innerWidth*(projection.x+1)*.5
  const dy=e.clientY-innerHeight*(1-projection.y)*.5
  const k=innerHeight/(2*Math.tan(view.camera.fov*Math.PI/360))
  return {at:Math.atan2(-dy,dx),radius:Math.hypot(dx,dy)*3.814/k}
 }
 const {signal}=ctx
 function release(){drag=undefined}
 stage.addEventListener('pointerdown',e=>{
  if(ctx.paused()||e.button!==0||drag)return
  lockClicks=false
  if((e.target as Element)?.closest('.wbp-above,.wbp-below'))return
  const {at,radius}=bearing(e)
  if(radius>2.145)return
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,start:at,moved:false}
 },{signal})
 stage.addEventListener('pointermove',e=>{
  const d=drag
  if(!d||e.pointerId!==d.id||ctx.paused())return
  const {at,radius}=bearing(e)
  if(radius<.18)return
  if(!d.moved){
   if(Math.hypot(e.clientX-d.x,e.clientY-d.y)<6)return
   playing=false;elapsed=0;controls()
   line.textContent=wet?hint:dry
   lockClicks=d.moved=true
   stage.setPointerCapture(e.pointerId)
  }
  const v=at-d.start
  turn(angle+Math.atan2(Math.sin(v),Math.cos(v)))
  d.start=at
 },{signal})
 for(const kind of ['pointerup','pointercancel','lostpointercapture'] as const)
  stage.addEventListener(kind,e=>{if(drag?.id===e.pointerId)release()},{signal})
 document.addEventListener('keydown',e=>{
  if(ctx.paused()||e.altKey||e.ctrlKey||e.metaKey||e.isComposing)return
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
   e.preventDefault()
   halt()
   const sign=e.key==='ArrowLeft'?1:-1
   turn((Math.floor(angle*sign/beat+.00001)+1)*beat*sign)
   if(lastNote>=0)line.textContent=announce(lastNote,score[lastNote])
  }else if(/^[1-8]$/.test(e.key)&&!e.repeat){
   e.preventDefault()
   const k=Number(e.key)-1
   tune(k);focus(buttons[k])
  }else if(e.code==='Space'&&!(e.target instanceof HTMLButtonElement)){
   e.preventDefault()
   if(!e.repeat)crank()
  }
 },{signal})
 const rate=wet?5.424:5.867
 view.tick=dt=>{
  impact+=dt
  if(playing){
   elapsed+=dt
   const f=Math.min(1,elapsed/rate)
   const fraction=wet?elapsed/rate:f-.383*Math.sin(TAU*f)/TAU
   // In reduced motion the bells light in sequence on a stationary wheel.
   if(ctx.reduced()){
    const tally=Math.floor(fraction*8)
    while(turns<tally)strike((Math.floor(origin/beat)+ ++turns)&7)
   }else turn(origin+TAU*fraction)
   if(!wet&&f===1){halt();line.textContent=dry}
  }
  drive.crank(angle)
  rotor.rotation.z=angle
  const still=ctx.reduced()
  for(const bell of pendants)bell.pose(angle,dt,still)
  hammer.rotation.x=still?-.22:-.49+.49*(1-smooth(0,.273,impact))
 }
 view.onExit(()=>drive.disengage())
 controls()
 view.tick(0)
 line.textContent=hint
 focus(spin)
 return {pause(on){if(on)release()}}
}
