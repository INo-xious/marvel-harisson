import {returnSpace} from '../ui/return-key'
import * as T from 'three'
import {tap} from '../rooms/fittings'
import {glyph} from '../ui/glyphs'
import type {Admission} from '../living/moonpass'
import type {CavernPaint} from './pigment'
import {Keeper} from './keeper'
import {Trail} from './trail'
import {Glassfin} from './glassfin'
import {button,Line,type Panel} from './line'
import {bath,closest,shore,spring,start} from './path'
import './visitor.css'

const {abs,hypot}=Math
const walkKeys=['KeyW','KeyS','KeyA','KeyD','KeyQ','KeyE','ArrowUp','ArrowDown','ArrowRight','ArrowLeft','ShiftLeft','ShiftRight']
export class Visitor{
 private keeper:Keeper
 private depth?:{id:number,direction:number}
 private depthPress=0
 private depthPad:HTMLElement
 private friend:HTMLButtonElement
 private lastPhase=''
 get bubbles(){return this.keeper.bubbles}
 get below(){return this.keeper.below}
 get fishingFrame(){
  if(!this.fish.playing)return ''
  const {x,y,phase,pull,tension}=this.fish.game
  return [x,y,phase,pull,tension,this.fish.wearing].join('/')
 }
 private line:Line
 private trail:Trail
 private fish:Glassfin
 private ray=new T.Raycaster()
 private root:HTMLElement
 private text:HTMLElement
 private left:HTMLButtonElement
 private toggle:HTMLButtonElement
 private mute:HTMLButtonElement
 private pad:HTMLElement
 private keys=new Set<string>()
 private drag?:{id:number,x:number,y:number,moved:number}
 private stick?:number
 private horizontal=0
 private forward=0
 private tip=0
 private wheel=0
 private when=0
 private unlock=-600
 private key=''
 private water=0
 private pending=''
 private primary=''
 private get locked(){return document.pointerLockElement===this.root}
 constructor(private visit:Admission,private art:CavernPaint,private ledge:T.Mesh){
  const {signal,mount,host,leave}=visit
  this.trail=new Trail(art,host,leave)
  this.fish=new Glassfin(art,host,this.trail)
  this.root=mount
  mount.innerHTML=`<div class="cave-veil"></div><i class="cave-cut" aria-hidden="true"></i>
   <nav aria-label="Mooncap Hollow">
   <button data-hollow="back">${glyph('return')}<span>Echo pool</span></button>
   <button data-hollow="follow" title="Ask the hatchling to wait or follow (F)" hidden></button>
   <button data-hollow="lock" title="Lock mouse (V)">${glyph('aim')}<span>Lock mouse</span></button>
   <button data-hollow="gentle" data-gentle aria-label="Gentle timing" title="No time limit. Tap once for each short pull." hidden>Gentle</button>
   <button data-hollow="sound"></button>
   </nav>
   <div class="cave-stop" aria-live="polite" aria-atomic="true"></div>
   <div class="cave-stick" aria-hidden="true"><i></i></div>
   <div class="cave-depth" hidden>
    <button aria-label="Swim up and jump (Space or E)" data-depth="-1" title="Hold to jump (Space or E)"><svg aria-hidden="true" viewBox="0 0 32 32"><path d="M5 19 16 8 27 19M5 25q5-4 11 0t11 0"/></svg></button>
    <button aria-label="Swim down (Shift or Q)" data-depth="1" title="Swim down (Shift or Q)"><svg aria-hidden="true" viewBox="0 0 32 32"><path d="M5 13 16 24 27 13M5 7q5-4 11 0t11 0"/></svg></button>
   </div>
   <span class="cave-dive-tip" hidden></span>
   <i class="cave-aim" aria-hidden="true"></i>
   <span class="cave-alert" role="status"></span>`
  this.depthPad=mount.querySelector('.cave-depth')!
  this.friend=mount.querySelector('[data-hollow=follow]')!
  this.keeper=new Keeper(art,host,this.trail,this.fish,mount)
  this.line=new Line(this.fish,mount,signal,this.keeper,host,name=>this.act(name))
  this.text=mount.querySelector('.cave-stop')!
  this.left=mount.querySelector('[data-hollow=back]')!
  this.toggle=mount.querySelector('[data-hollow=lock]')!
  this.mute=mount.querySelector('[data-hollow=sound]')!
  this.pad=mount.querySelector('.cave-stick')!
  this.toggle.hidden=typeof mount.requestPointerLock!=='function'
  mount.addEventListener('click',e=>{
   const lift=(e.target as Element).closest<HTMLElement>('[data-depth]')
   if(lift&&!e.detail&&this.keeper.swimming){this.depthPress=.29*Number(lift.dataset.depth);return}
   const action=(e.target as Element).closest<HTMLElement>('[data-hollow]')?.dataset.hollow
   if(action&&!this.locked){e.preventDefault();this.act(action)}
  },{signal})
  document.addEventListener('keydown',this.keyDown,{signal,capture:true})
  document.addEventListener('keyup',e=>this.keys.delete(e.code),{signal})
  document.addEventListener('pointerlockchange',this.lockChange,{signal})
  document.addEventListener('pointerlockerror',this.lockFail,{signal})
  document.addEventListener('mousemove',e=>{
   if(this.locked&&!this.fish.playing&&!this.root.inert&&(e.movementX||e.movementY))
    this.look(e.movementX*.0023,e.movementY*.0023)
  },{signal})
  window.addEventListener('blur',this.reset,{signal})
  matchMedia('(orientation:portrait)').addEventListener('change',this.reset,{signal})
  document.addEventListener('visibilitychange',this.reset,{signal})
  mount.addEventListener('pointerdown',this.down,{signal})
  mount.addEventListener('pointermove',this.move,{signal})
  mount.addEventListener('pointerup',this.up,{signal})
  for(const kind of ['pointercancel','lostpointercapture'] as const)
   mount.addEventListener(kind,e=>this.release(e.pointerId),{signal})
  mount.addEventListener('wheel',this.roll,{signal,passive:false})
  this.draw()
 }
 private reset=()=>{
  this.keys.clear();this.depth=undefined;this.depthPress=0
  this.line.reset()
  this.drag=undefined
  this.stick=undefined;this.forward=this.horizontal=0
  this.pad.firstElementChild?.removeAttribute('style')
 }
 private look(x:number,y:number){
  if(this.keeper.active)this.keeper.look(x,y)
  else this.trail.look(x,y)
 }
 private get panel():Panel{
  const special=this.keeper.panel
  if(special)return special
  const t=this.trail
  if(t.seated)return ['',button('rise','Step out')]
  if(t.walking)return ['',button('stop','Stop walking')]
  if(t.place==='rim')return ['Mooncap Hollow',button('lake','Walk to the lake')]
  if(t.place==='spring')return ['The hot spring',button('sit','Step into the spring')+button('lake','Back to the lake')]
  if(t.place==='lake')return ['The underground lake',button('ring','Ring the rain chime')+button('mist','Follow the mist')]
  if(t.place==='pass')return ['',button('mist','Follow the mist')+button('lake','Back to the lake')]
  return ['',button('lake','Walk to the lake')]
 }
 private get phase(){
  if(this.keeper.active)return this.keeper.state
  return this.fish.playing?this.fish.state:this.trail.seated?'seated':
   this.trail.walking?'walking':this.trail.place
 }
 private draw(){
  const on=this.visit.host.sound(),phase=this.phase
  const k=this.keeper
  const key=phase+'-'+on+'-'+this.locked+'-'+k.stamp+(this.fish.playing?this.line.stamp:'')
  if(key===this.key)return
  this.key=key
  this.root.dataset.view=phase
  const special=k.active&&!k.swimming
  if(this.lastPhase!==phase){
   this.lastPhase=phase
   this.tip=phase==='swim'?7:0
   const cue=this.root.querySelector<HTMLElement>('.cave-dive-tip')!
   cue.hidden=!this.tip
   cue.textContent=matchMedia('(pointer:coarse)').matches?'Hold ↑ to leap':'Hold Space to leap · Shift to dive'
   if(special||phase==='swim')this.reset()
   if(special&&this.locked)document.exitPointerLock()
  }
  this.depthPad.hidden=!k.swimming
  const call=k.swimming?k.below?.friend:''
  this.friend.hidden=!call
  this.friend.textContent=call??''
  this.pad.hidden=special||this.fish.playing||this.trail.seated
  this.toggle.hidden=special||this.fish.playing||typeof this.root.requestPointerLock!=='function'
  const label=k.active?k.exit:this.fish.playing?'Put the rod away':this.trail.seated?'Stand up':'Echo pool'
  this.left.lastElementChild!.textContent=label
  this.left.hidden=k.active?!label:this.trail.seated||this.trail.returning||phase==='caught'||phase==='release'
  this.mute.setAttribute('aria-label',on?'Mute sound':'Turn on sound')
  this.mute.setAttribute('aria-pressed',String(on))
  this.mute.innerHTML=glyph(on?'on':'off')
  const angling=this.fish.playing
  const putAway=!angling&&this.root.hasAttribute('data-angling')
  this.root.toggleAttribute('data-angling',angling)
  this.text.hidden=angling
  this.line.update()
  if(angling){
   this.primary=''
   this.text.replaceChildren()
   return
  }
  this.root.querySelector<HTMLButtonElement>('[data-gentle]')!.hidden=true
  if(k.swimming&&k.below?.choir.listening&&!this.visit.host.still){
   const button=this.root.querySelector<HTMLButtonElement>('[data-gentle]')!
   button.hidden=false
   button.setAttribute('aria-pressed',String(k.below.choir.gentle))
   button.title='The shoal will wait for your song.'
  }else this.root.querySelector<HTMLButtonElement>('[data-gentle]')!.title='No time limit. Tap once for each short pull.'
  const [heading,actions,hint]=this.panel
  const focused=this.text.contains(document.activeElement)
  this.text.innerHTML=(heading?'<h2>'+heading+'</h2>':'')+(hint?'<p>'+hint+'</p>':'')+'<div>'+actions+'</div>'
  const first=this.text.querySelector<HTMLElement>('[data-hollow=cast]')??this.text.querySelector<HTMLElement>('button')
  this.primary=first?.dataset.hollow??''
  this.line.frame(0)
  if(focused||putAway)(first??this.root.parentElement)?.focus({preventScroll:true})
 }
 private lockChange=()=>{
  this.reset()
  this.root.toggleAttribute('data-aim',this.locked)
  if(this.locked)this.root.querySelector('.cave-alert')!.textContent=''
  if(!this.locked)this.unlock=performance.now()
  this.root.parentElement?.focus({preventScroll:true})
  this.draw()
 }
 private lockFail=()=>{
  const hint=this.root.querySelector<HTMLElement>('.cave-alert')
  if(hint)hint.textContent='Drag to look around. Mouse lock is unavailable.'
 }
 private lock(){
  if(this.locked){document.exitPointerLock();return}
  if(this.toggle.hidden)return
  try{const task=this.root.requestPointerLock();if(task)void task.catch(this.lockFail)}
  catch{this.lockFail()}
 }
 private roll=(e:WheelEvent)=>{
  if(e.ctrlKey||this.root.inert)return
  e.preventDefault()
  const now=performance.now()
  if(now-this.when>216)this.wheel=0
  this.when=now
  if(this.keeper.active||this.trail.atRest||this.trail.walking||this.fish.playing||abs(e.deltaY)<abs(e.deltaX)||!Number.isFinite(this.wheel))return
  this.wheel+=e.deltaY*(e.deltaMode===1?18:e.deltaMode===2?innerHeight:1)
  if(abs(this.wheel)<42)return
  const here=this.trail.s
  const to=this.wheel>0?here<shore-.6?shore:spring:here>shore+.6?shore:start
  this.wheel=Infinity
  if(abs(here-to)>.61)this.trail.follow(to)
 }
 private cancel(){
  this.pending=''
  if(this.keeper.active)this.keeper.act('back')
  else if(this.fish.playing){
   if(this.fish.state==='caught')this.fish.release()
   else if(this.fish.state!=='release')this.fish.stop()
  }
  else if(this.trail.atRest)this.trail.sit(false)
  else if(this.trail.walking)this.trail.halt()
  else return false
  this.draw()
  return true
 }
 private act(name:string){
  if(this.root.inert)return
  const {host}=this.visit
  const t=this.trail,fish=this.fish
  if((name==='meet'||name==='cross')&&!this.keeper.active&&!t.aligned(shore)){
   this.reset();this.pending=name;t.follow(shore);this.draw();return
  }
  if(name!=='sound'&&name!=='lock'&&this.keeper.act(name)){this.draw();return}
  switch(name){
   case 'sound':host.sound(!host.sound());break
   case 'lock':this.lock();break
   case 'back':
    this.pending=''
    if(t.seated||fish.playing)this.cancel()
    else t.follow(0)
    break
   case 'stop':this.cancel();break
   case 'lake':t.follow(shore);break
   case 'mist':t.follow(spring);break
   case 'sit':
   case 'ring':{
    this.reset()
    const goal=name==='sit'?spring:shore
    if(!t.aligned(goal)){this.pending=name;t.follow(goal)}
    else if(name==='ring'){
     if(this.locked)document.exitPointerLock()
     fish.call()
    }
    else t.sit(true)
    break
   }
   case 'rise':t.sit(false);break
  }
  this.draw()
 }
 private keyDown=(e:KeyboardEvent)=>{
  if(this.root.inert||e.defaultPrevented||e.altKey||e.metaKey||e.ctrlKey)return
  if(!this.keeper.swimming&&returnSpace(e)&&(this.fish.playing||this.trail.atRest||this.keeper.active||this.trail.walking)){
   e.preventDefault()
   if(!e.repeat)this.cancel()
   return
  }
  if(e.code==='Escape'){
   if(this.locked||performance.now()-this.unlock<201){
    if(this.locked)document.exitPointerLock()
   }else if(!e.repeat&&!this.cancel())this.act('back')
   e.preventDefault();return
  }
  if(this.fish.playing){
   if(e.code==='KeyG'){e.preventDefault();if(!e.repeat)this.line.glasses()}
   return
  }
  if(this.locked&&e.key==='Tab'){document.exitPointerLock();e.preventDefault();return}
  if(e.code==='KeyV'){e.preventDefault();if(!e.repeat)this.lock();return}
  if(this.keeper.swimming){
   if(e.code==='Space'){
    e.preventDefault()
    if(!e.repeat)this.keys.add(e.code)
    return
   }
   if(e.code==='KeyF'){
    e.preventDefault()
    if(!e.repeat)this.act('follow')
    return
   }
  }
  if(e.code==='Space'||e.key==='Enter'){
   if((e.target as HTMLElement)?.closest('button')&&!this.locked)return
   e.preventDefault()
   if(!e.repeat)this.act(this.primary)
   return
  }
  if(!walkKeys.includes(e.code))return
  e.preventDefault()
  if(!this.fish.playing)this.keys.add(e.code)
 }
 private stickAt(e:PointerEvent){
  const b=this.pad.getBoundingClientRect()
  const x=e.clientX-b.x-b.width/2,y=e.clientY-b.y-b.height/2
  const d=hypot(x,y),w=Math.max(28,b.width*.336,d)
  this.forward=d<4?0:-y/w
  this.horizontal=d<4?0:x/w
  this.pad.firstElementChild!.setAttribute('style','transform:translate('+(x/w*27)+'px,'+(y/w*27)+'px)')
 }
 private down=(e:PointerEvent)=>{
  if(e.button!==0||this.root.inert)return
  if(this.fish.playing)return
  if(this.keeper.swimming){
   const control=(e.target as Element).closest<HTMLButtonElement>('[data-depth]')
   if(control&&!this.depth){
    e.preventDefault()
    this.depth={id:e.pointerId,direction:Number(control.dataset.depth)}
    this.depthPress=.178*this.depth.direction
    this.root.setPointerCapture(e.pointerId)
    return
   }
  }
  if(this.locked){e.preventDefault();this.tap(innerWidth/2,innerHeight/2);return}
  const target=e.target as Element
  if(target.closest('button'))return
  if(this.pad.contains(target)&&this.stick===undefined){
   this.stick=e.pointerId;this.stickAt(e)
  }else if(!this.drag)this.drag={id:e.pointerId,x:e.clientX,y:e.clientY,moved:0}
  else return
  this.root.setPointerCapture(e.pointerId)
  this.root.parentElement?.focus({preventScroll:true})
 }
 private move=(e:PointerEvent)=>{
  if(this.locked||this.root.inert)return
  if(e.pointerId===this.stick){this.stickAt(e);return}
  const d=this.drag
  if(!d||d.id!==e.pointerId)return
  const x=e.clientX-d.x,y=e.clientY-d.y
  d.x=e.clientX;d.y=e.clientY;d.moved+=hypot(x,y)
  if(d.moved>4&&!this.fish.playing){
   this.pending=''
   const speed=e.pointerType==='mouse'?.0041:.00583
   this.look(x*speed,y*speed)
  }
 }
 private release(id:number){
  if(this.depth?.id===id)this.depth=undefined
  if(id===this.drag?.id)this.drag=undefined
  if(id===this.stick){
   this.stick=undefined;this.forward=this.horizontal=0
   this.pad.firstElementChild!.removeAttribute('style')
  }
 }
 private up=(e:PointerEvent)=>{
  if(this.drag?.id===e.pointerId&&this.drag.moved<7)this.tap(e.clientX,e.clientY)
  this.release(e.pointerId)
 }
 private tap(x:number,y:number){
  if(this.root.inert)return
  const t=this.trail
  if(this.keeper.swimming){
   if(this.primary)this.act(this.primary)
   return
  }
  this.ray.setFromCamera(new T.Vector2(x/innerWidth*2-1,1-y/innerHeight*2),this.art.camera)
  if(this.fish.playing)return
  const special=this.keeper.tap(this.ray.ray)
  if(special){this.act(special);return}
  if(this.keeper.active)return
  if(t.seated){this.act('rise');return}
  if(t.place==='rim'&&this.ray.ray.direction.z>.661){this.act('back');return}
  if(t.place==='spring'&&this.ray.ray.intersectsSphere(new T.Sphere(bath,2.62))){this.act('sit');return}
  if(t.place==='lake'&&this.ray.ray.direction.x>.377&&this.ray.ray.direction.y<.09){this.act('ring');return}
  const hit=this.ray.intersectObject(this.ledge,false)[0]
  if(hit&&hit.distance<11.28){
   const q=closest(hit.point.x,hit.point.z)
   if(abs(q.a.length-t.s)<11.5){this.pending='';t.follow(q.a.length<.656?0:q.a.length)}
  }else if(this.locked)this.act(this.primary)
 }
 step(dt:number){
  const k=(a:string)=>Number(this.keys.has(a))
  const f=this.forward+k('KeyW')+k('ArrowUp')-k('KeyS')-k('ArrowDown')
  const d=this.horizontal+k('KeyD')-k('KeyA')
  const a=k('ArrowRight')-k('ArrowLeft'),tilt=k('KeyQ')-k('KeyE')
  if(d||f||a||tilt)this.pending=''
  if(!this.keeper.active){
   if(tilt)this.trail.look(0,tilt*dt*1.055)
   this.trail.walk(dt,d,f,a,!!(k('ShiftLeft')||k('ShiftRight')))
  }
  if(this.visit.signal.aborted)return
  if(this.pending&&!this.trail.walking&&!this.trail.atRest){
   const next=this.pending;this.pending=''
   this.act(next)
  }
  this.art.camera.updateMatrixWorld()
  this.fish.frame(dt)
  const dive=this.keeper.swimming?
   Number(!!(k('KeyQ')||k('ShiftLeft')||k('ShiftRight')))-Number(!!(k('KeyE')||k('Space'))):tilt
  if(this.tip>0){
   this.tip=this.depth||this.depthPress||dive||this.keeper.below?.choir.engaged?0:Math.max(0,this.tip-dt)
   if(!this.tip)this.root.querySelector<HTMLElement>('.cave-dive-tip')!.hidden=true
  }
  this.keeper.frame(dt,d,f,a,this.depth?.direction??(Math.sign(this.depthPress)||dive))
  this.root.toggleAttribute('data-above',!!(this.keeper.swimming&&this.keeper.below?.aboveWater))
  this.depthPress=Math.sign(this.depthPress)*Math.max(0,abs(this.depthPress)-dt)
  this.art.camera.updateMatrixWorld()
  if(this.trail.seated&&!this.keeper.active&&!this.visit.host.still&&this.visit.host.sound()){
   const t=Math.floor(this.art.uniforms.seconds.value*.59+.24)
   if(t!==this.water){
    const audio=this.visit.host.audio()
    this.water=t
    tap(audio,588+72*Math.sin(3.43*t),.106,.008)
    if(t%3===1)tap(audio,731,.078,.005,.116)
   }
  }
  this.draw()
  this.line.frame(dt)
 }
 dispose(){
  this.keeper.dispose()
  this.reset()
  if(this.locked)document.exitPointerLock()
 }
}
