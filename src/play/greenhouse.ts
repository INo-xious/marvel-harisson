import {clamp,localXZ,mix,places,smooth,type Vec} from '../geo'
import {localLens} from '../world/lenses'
import type {Garden} from '../world/garden'
import type {Lens} from '../world/valley'
import {glyph} from '../ui/glyphs'
import {find,focus} from './context'
import {wingSound} from './wing-sound'
import type {SceneView} from './views'

const {sin,cos,atan,hypot,PI,max,min}=Math
type Gesture='plant'|'water'|'harvest'
type Drag={id:number,x:number,y:number,start:number,rise:number,moved:boolean,el:HTMLElement}
const labels=['Left pot','Middle pot','Right pot','Swallowtail']
// At the leaf, put the proboscis in profile against the drop. Both antennae
// were obscuring the point of contact in the original head-on view.
const butterflyAngle=.572
const direction=(a:Vec,b:Vec,f:number)=>a.map((v,i)=>mix(v,b[i],f)) as Vec
const duration={water:1.54,plant:1.2,harvest:1.12}

// This is a different view of the same sill. All edits still go through the
// garden's own actions and every point is projected by the shared camera.
export function greenhouse(view:SceneView,garden:Garden,top:HTMLElement,pots:HTMLButtonElement[],wings:HTMLButtonElement,
                           occupied:()=>boolean,refresh:()=>void){
 const {ctx}=view,{stage,signal}=ctx
 const glass=document.createElement('button')
 glass.type='button'
 glass.dataset.loupe=''
 glass.setAttribute('aria-keyshortcuts','Z')
 find(top,'[data-light]').before(glass)
 const arrows=[-1,1].map(dir=>{
  const button=document.createElement('button')
  button.type='button'
  button.dataset.slide=String(dir)
  button.innerHTML=glyph(dir>0?'next':'prev')
  button.onclick=()=>slide(dir)
  button.hidden=true
  stage.append(button)
  return button
 })
 let slot=-1,last=-1
 let side=0,up=0
 let drag:Drag|undefined,ignore=false
 let from:Lens|undefined,latest:Lens|undefined
 let progress=1
 let move:Gesture|undefined,elapsed=0,stillHarvest=false
 let listening:ReturnType<typeof wingSound>|undefined
 const blocked=()=>ctx.paused()||!!drag||occupied()
 const count=()=>garden.visitors?4:3
 const follow=()=>slot===3
 const next=(dir:number)=>(slot+dir+count())%count()
 const selected=()=>last>=0&&last<count()?last:max(0,ctx.records.state.plots.findIndex(Boolean))
 function announce(){
  glass.innerHTML=glyph(slot>=0?'wider':'nearer')
  glass.setAttribute('aria-label',slot>=0?'Show all three pots':'Look closer at the garden')
  glass.title=slot>=0?'All pots (Z)':'Look closer (Z)'
 }
 function show(){
  const close=slot>=0
  if(close)stage.dataset.lean=follow()?'butterfly':'pot'
  else delete stage.dataset.lean
  for(const [i,b] of pots.entries())b.hidden=close&&slot!==i
  wings.hidden=!garden.visitors||close&&!follow()
  for(const button of arrows){
   button.hidden=!close
   if(close){
    button.title=labels[next(Number(button.dataset.slide))]
    button.setAttribute('aria-label','Look at '+button.title.toLowerCase())
   }
  }
 }
 function choose(i:number,keyboard=false,initial=false){
  from=latest
  progress=initial||ctx.reduced()?1:0
  stage.toggleAttribute('data-focusing',progress===0)
  slot=i
  listening=i===3&&!ctx.reduced()?wingSound(ctx.sound):undefined
  if(i>=0)last=i
  side=i===3?butterflyAngle:0
  up=0
  garden.emphasize(-1)
  garden.guide.hold=false
  if(slot>=0)stage.setAttribute('aria-description','Drag or use the arrow keys to change the angle. Home centres the view. Page Up and Page Down move along the sill. Escape returns to all the pots.')
  else stage.removeAttribute('aria-description')
  if(i===3&&ctx.reduced()){
   // The regular still pose also works with a closer camera.
   garden.guide.hold=true
  }
  view.gardenLens=pose
  announce()
  show()
  refresh()
  if(keyboard)focus(slot===3?wings:slot<0?glass:pots[slot])
  else if(document.activeElement instanceof HTMLElement&&document.activeElement.hidden)focus(glass)
 }
 function flip(keyboard:boolean){
  if(blocked()||move)return
  const i=pots.indexOf(document.activeElement as HTMLButtonElement)
  choose(slot>=0?-1:document.activeElement===wings?3:i>=0?i:selected(),keyboard)
 }
 function slide(dir:number,key=false){
  if(slot>=0&&!blocked()&&!move)choose(next(dir),key)
 }
 glass.onclick=e=>flip(!e.detail)
 announce()
 function closeView(day:number):Lens{
  const aspect=innerWidth/innerHeight
  const narrow=smooth(1.26,.625,aspect)
  const short=smooth(555,355,innerHeight)
  if(follow()){
   const pt=garden.guide.position
   const [x,z]=localXZ('library',pt.x,pt.z)
   const y=pt.y-places.library.house[2]
   const land=smooth(-.15,-.328,z)
   const yaw=.42-land*.139+side
   const pitch=.178+.362*land+up
   const reach=1.382
   const dx=reach*cos(pitch)
   const eye=[x+sin(yaw)*dx,y+sin(pitch)*reach,z+cos(yaw)*dx]
   const at=[x,y+.024,z]
   const radius=max(.235+.042*short-.019*land,(.35-.037*land)/aspect)
   return {...localLens('library',eye,at,360/PI*atan(radius/reach),day),focus:[reach-.075,.014]}
  }
  const {x,z}=garden.pot(slot).position
  const flower=ctx.records.state.plots[slot]
  const water=move==='water',harvest=move==='harvest'
  const start=move?smooth(0,harvest?.337:.447,elapsed):0
  const wave=move?start*(1-smooth(duration[move]-.473,duration[move],elapsed)):0
  const sign=slot===2?-1:1
  const shift=sign*(water?.286:harvest?.101:.022)*wave
  const base=(slot-1)*.232
  // After a cut the camera continues to the leaf. Don't swing back to
  // the user's original angle halfway through the pan.
  const steady=harvest?start:wave
  const yaw=base+side*(1-steady*.68)
  const pitch=.378+up*(1-steady*.58)
  const reach=1.87
  const r=reach*cos(pitch)
  // Leave a little ground between the pot and the fan. Raise the camera
  // with the packet, then hold the planted level until the snips arrive.
  const empty=innerWidth>=820?.661:innerHeight<521?.506:
   .431-.07*smooth(740,521,innerHeight)+.087*smooth(.62,.46,aspect)*smooth(575,840,innerHeight)
  const planted=move==='plant'?smooth(.02,.689,elapsed):harvest||flower?1:0
  const level=mix(empty,.688-narrow*.064,planted)
  const y=mix(level,water?1.052:harvest?1.007:.792,wave)
  // Leave the blades in focus through contact. As the cutting lifts, use
  // its movement to bring the butterfly into the same shot. The next
  // camera move starts at the last rendered position, even on a slow frame.
  const fly=harvest&&garden.visitors&&garden.guide.elapsed>0?smooth(.447,1.124,elapsed):0
  const lift=sin(PI*fly)
  const at=[x+shift,y,z]
  let width=.69+(water?.176:0)*wave
  if(fly){
   const pt=garden.guide.position
   const [a,b]=localXZ('library',pt.x,pt.z)
   // Let the flower and butterfly share the narrow frame for a moment.
   width+=lift*(.084+min(.363,.25*Math.abs(x-a)))
   at[0]=mix(at[0],a,fly*.878)
   at[1]=mix(at[1],pt.y-places.library.house[2],fly*.92)+lift*.114
   at[2]=mix(z,b,fly*.61)
  }
  const eye=[at[0]+sin(yaw)*r,at[1]+sin(pitch)*reach,at[2]+cos(yaw)*r]
  const height=.875+.126*short+(water?.14:harvest?-.21:.024)*wave+.132*lift
  return {...localLens('library',eye,at,360/PI*atan(max(height,width/aspect)/reach),day),focus:[reach-.063,.0086]}
 }
 function pose(wide:Lens){
  const goal=slot>=0?closeView(wide.day):wide
  if(progress>=1||ctx.reduced())return latest=goal
  const a=from??wide
  const f=smooth(0,1,progress)
  const focus:[number,number]=[mix(a.focus?.[0]??2.9,goal.focus?.[0]??2.9,f),mix(a.focus?.[1]??0,goal.focus?.[1]??0,f)]
  return latest={...wide,eye:direction(a.eye,goal.eye,f),target:direction(a.target,goal.target,f),fov:mix(a.fov,goal.fov,f),focus}
 }
 function orbit(x:number,y:number){
  side=clamp(x,follow()?-.85:-.622,follow()?.991:.622)
  up=clamp(y,-.227,.411)
 }
 function down(e:PointerEvent){
  if(e.isPrimary&&e.button===0)ignore=false
  if(!e.isPrimary||e.button!==0||!(e.target instanceof Element))return
  const hit=e.target.closest('button')
  if(hit&&!hit.matches('[data-plot],[data-butterfly]'))return
  // The pot under a stationary fingertip can change during a glide. Only
  // accept a touch on the new target once it has settled under the camera.
  if(progress<1||move){ignore=true;return}
  // The whole row is stationary but its large buttons would still receive
  // a click after a drag. Track those presses too, without turning the view.
  // Let the wing keep its own moving capture in the wide view.
  if(slot<0){
   if(!hit?.matches('[data-plot]')||ctx.paused()||drag)return
  }else if(blocked())return
  const el=hit||stage
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,start:side,rise:up,moved:false,el}
  el.setPointerCapture(e.pointerId)
 }
 function slideView(e:PointerEvent){
  if(!drag||drag.id!==e.pointerId||ctx.paused())return
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y
  if(!drag.moved&&hypot(dx,dy)<7)return
  drag.moved=true
  if(slot<0)return
  stage.classList.add('looking-around')
  orbit(drag.start-dx/min(529,innerWidth*.69),drag.rise+dy/min(554,innerHeight*.72))
 }
 function finish(cancel:boolean){
  if(!drag)return false
  const d=drag
  drag=undefined
  ignore=d.moved||cancel
  if(cancel&&slot>=0)orbit(d.start,d.rise)
  stage.classList.remove('looking-around')
  if(d.el.hasPointerCapture(d.id))d.el.releasePointerCapture(d.id)
  return true
 }
 stage.addEventListener('pointerdown',down,{signal,capture:true})
 stage.addEventListener('pointermove',slideView,{signal,capture:true})
 stage.addEventListener('pointerup',e=>{
  if(drag?.id!==e.pointerId)return
  // A quick flick can be coalesced into the release.
  if(!drag.moved)slideView(e)
  finish(ctx.paused())
 },{signal})
 for(const name of ['pointercancel','lostpointercapture'] as const)
  stage.addEventListener(name,e=>{if(drag?.id===e.pointerId)finish(true)},{signal})
 stage.addEventListener('click',e=>{
  if(ignore&&e.detail&&e.target instanceof Element&&(e.target===stage||e.target.closest('[data-plot],[data-butterfly]'))){
   ignore=false
   e.preventDefault()
   e.stopImmediatePropagation()
   return
  }
  if(e.target!==stage||slot<0||follow()||blocked()||move)return
  // Neighbouring pots can still be visible at the sides of a wide view.
  // A touch brings one closer, preserving the flower until a second tap.
  const ray=view.sight(e.clientX/innerWidth,e.clientY/innerHeight)
  const pot=garden.row.getObjectByName('Glazed pots')!
  const first=ray.intersectObjects([pot,garden.pot(0),garden.pot(1),garden.pot(2)],true)[0]
  if(!first)return
  const x=garden.row.worldToLocal(first.point).x
  const i=pots.findIndex((_,i)=>Math.abs(x-garden.pot(i).position.x)<.57)
  if(i>=0&&i!==slot)choose(i)
 },{signal,capture:true})
 // The activity may start with the dialog itself focused. A drag in the
 // scenery can also leave the focus outside the group.
 document.addEventListener('keydown',e=>{
  if(e.defaultPrevented||e.altKey||e.metaKey||e.ctrlKey||ctx.paused())return
  if(e.target instanceof HTMLElement&&e.target.closest('input,textarea,select,[contenteditable]'))return
  if(e.key.toLowerCase()==='z'){
   if(!e.repeat)flip(true)
  }else if(slot<0||blocked()||move)return
  else if(e.key==='PageDown'||e.key==='PageUp')slide(e.key==='PageDown'?1:-1,true)
  else if(e.key==='ArrowLeft'||e.key==='ArrowRight')orbit(side+(e.key==='ArrowLeft'?-.129:.129),up)
  else if(e.key==='ArrowUp'||e.key==='ArrowDown')orbit(side,up+(e.key==='ArrowUp'?.102:-.102))
  else if(e.key==='Home')orbit(follow()?butterflyAngle:0,0)
  else return
  e.preventDefault()
 },{signal})
 view.onExit(()=>{finish(true);view.gardenLens=undefined})
 return {
  get slot(){return slot},
  get inspecting(){return !!drag},
  start:()=>choose(selected(),true,true),
  show,
  clear:()=>finish(true),
  escape(){
   if(finish(true))return true
   if(slot<0)return false
   choose(-1,true)
   return true
  },
  action(i:number,kind:Gesture){
   last=i
   stillHarvest=slot>=0&&ctx.reduced()&&kind==='harvest'
   if(slot<0||ctx.reduced())return
   move=kind
   elapsed=0
  },
  tick(dt:number,done:boolean){
   if(listening&&progress>.59)listening(garden.guide.stroke,garden.guide.landed,dt)
   if(stillHarvest&&garden.visitors){
    stillHarvest=false
    if(slot>=0)choose(3,true)
   }
   if(progress<1){
    progress=min(1,progress+dt/(slot===3?1.26:.849))
    if(progress===1)stage.removeAttribute('data-focusing')
   }
   else if(slot<0&&view.gardenLens){view.gardenLens=undefined;latest=from=undefined}
   if(!move)return
   elapsed+=dt
   if(!done)return
   const butterfly=slot>=0&&move==='harvest'&&garden.visitors
   move=undefined
   if(butterfly)choose(3,true)
  }
 }
}
