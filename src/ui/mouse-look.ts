import {el} from './dom'
import {places,validPlace} from '../geo'
import type {Travel} from '../world/travel'
import type {HUD} from './hud'
import './mouse-look.css'

const descriptions:Record<string,string>={
 through:'Walk outside',cat:'Pet Moth',map:'Open the map',forward:'Follow the butterfly',
 'fish-reflection':'Follow the reflection','sail-boat':'Take the helm','row-boat':'Go rowing'
}
/** Pointer lock is always opt-in. No lock is reacquired after a menu, Escape,
 * tab change or browser prompt. The centre ray is also used for activating. */
export function mouseLook(t:Travel,hud:Pick<HUD,'pick'>,action:(id:string)=>void,modal:()=>boolean,release:()=>void,toast:(s:string)=>void){
 const canvas=el<HTMLCanvasElement>('landscape'),button=el<HTMLButtonElement>('lookLock')
 const root=el('world'),cross=el('reticle'),hint=el('unpin'),label=cross.querySelector('span')!
 const active=()=>document.pointerLockElement===canvas
 const exit=()=>{if(active())document.exitPointerLock()}
 const supported=typeof canvas.requestPointerLock==='function'
 const fine=matchMedia('(any-pointer:fine)')
 let previous='',ignoreEscape=-1000
 let inspectAt=0,checked=false,lastFast='',precise=''
 const lastCamera=t.world.camera.matrixWorld.clone()
 let pending=false
 const pick=(exact=false)=>hud.pick(innerWidth*.5,innerHeight*.5,exact)||''
 function target(){
  const fast=pick()
  if(t.room||t.boat||t.motion||t.busy){checked=false;inspectAt=0;return fast}
  // Compound façades use triangle hits. Only refine the centre ray after the
  // view settles, and reuse that result until the camera or a subject moves.
  const matrix=t.world.camera.matrixWorld
  if(!inspectAt||lastFast!==fast||!lastCamera.equals(matrix)){
   lastFast=fast;lastCamera.copy(matrix);inspectAt=performance.now()+75;checked=false
  }
  if(!checked&&performance.now()>=inspectAt){precise=pick(true);checked=true}
  return checked?precise:fast
 }
 function describe(key:string){
  if(!key||key==='blocked')return ''
  const item=t.life?.props.get(key)
  if(item)return item.label()
  if(key.startsWith('chime-'))return t.evening?'Bring back daylight':'Ring for nightfall'
  if(key.startsWith('goto-')||key.startsWith('door-')){
   const id=key.slice(5)
   if(validPlace(id)){
    const name=id==='cottage'?'the cottage':id==='tree'?'the ancient tree':places[id].title
    return (key.startsWith('door-')?'Enter ':'Find ')+name
   }
  }
  if(key==='fish')return t.id==='lake'?'Fish at the lake':'Go fishing'
  if(descriptions[key])return descriptions[key]
  const selector='[data-do="'+CSS.escape(key)+'"]'
  return el('pins').querySelector(selector)?.getAttribute('aria-label')||
   el('stop').querySelector(selector)?.textContent||'Use'
 }
 function showFailure(){
  if(!pending)return
  pending=false
  toast('Mouse lock is unavailable here. Drag to look or try the site in a browser tab.')
 }
 const toggle=()=>{
  if(active()){exit();return}
  if(pending||modal()||t.rest)return
  pending=true
  if(!supported){showFailure();return}
  try{
   const task=canvas.requestPointerLock()
   if(task)void task.catch(showFailure)
  }catch{showFailure()}
 }
 const update=()=>{
  const locked=active()
  const visible=(fine.matches||locked)&&supported&&!t.rest&&(t.mode==='walk'||!!t.room)&&!t.crossing
  if(button.hidden===visible)button.hidden=!visible
  if(!locked)return
  if(t.rest||modal()||t.mode==='tour'&&!t.room){exit();return}
  const name=describe(target())
  if(previous===name)return
  previous=name
  cross.classList.toggle('near',!!name)
  label.textContent=name
 }
 document.addEventListener('pointerlockerror',showFailure)
 document.addEventListener('pointerlockchange',()=>{
  const has=active()
  pending=false
  if(has&&modal()){exit();return}
  // Only suppress a trailing browser Escape on the walk. A newly opened
  // interaction owns its first Escape, even during the unlock event.
  if(!has)ignoreEscape=modal()?-1:performance.now()+195
  release()
  if(has){
   if(!t.room&&!t.boat)t.walk(false)
   canvas.focus({preventScroll:true})
   el('notice').hidden=true
  }
  root.toggleAttribute('data-locked',has)
  cross.hidden=hint.hidden=!has
  button.setAttribute('aria-pressed',String(has))
  previous='-';inspectAt=0;update()
 })
 window.addEventListener('blur',exit)
 document.addEventListener('visibilitychange',()=>{if(document.hidden)exit()})
 document.addEventListener('mousemove',e=>{
  if(!active()||modal()||t.busy||t.crossing||!e.movementX&&!e.movementY)return
  // A browser can send a large synthetic jump when recentring on activation.
  if(Math.abs(e.movementX)>420||Math.abs(e.movementY)>370)return
  t.orbit(e.movementX*.00255,-e.movementY*.00255)
 })
 const use=()=>{
  if(t.boat){t.life?.paddleTo(innerWidth*.5,innerHeight*.5);return}
  const key=pick(true)
  if(key&&key!=='blocked')action(key)
 }
 button.addEventListener('click',toggle)
 document.addEventListener('keydown',e=>{
  if(e.defaultPrevented||e.metaKey||e.ctrlKey||e.altKey)return
  if(e.code==='Escape'&&(active()||!modal()&&performance.now()<ignoreEscape)){
   exit();e.preventDefault();e.stopImmediatePropagation();return
  }
  if(modal())return
  if(e.code==='KeyV'&&!t.rest){
   e.preventDefault()
   if(!e.repeat)toggle()
  }else if(active()&&['Space','Enter'].includes(e.code)){
   e.preventDefault()
   if(!e.repeat)use()
  }else if(active()&&e.code==='Tab'){
   e.preventDefault();exit()
  }
 },true)
 canvas.addEventListener('mousedown',event=>{
  if(active()&&!modal()&&event.button===0){event.preventDefault();use()}
 })
 return {active,update}
}
