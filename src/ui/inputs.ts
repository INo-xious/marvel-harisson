import {returnSpace} from './return-key'
import {mouseLook} from './mouse-look'
import {maximum} from '../world/lenses'
import {type Travel} from '../world/travel'
import {clamp} from '../geo'
import {el,type HUD} from './hud'

export function controls(t:Travel,action:(key:string)=>void,modal:()=>boolean,unlock:()=>void,toast:(s:string)=>void,hud:Pick<HUD,'pick'|'update'>){
 const c=el<HTMLCanvasElement>('landscape')
 const pad=el('walkpad')
 let drag:{id:number,x:number,y:number,X:number,Y:number,tap:boolean}|undefined
 let joystick:number|undefined
 let lastWheel=-Infinity,sum=0,stepped=0
 const release=()=>{
  sum=stepped=0
  lastWheel=-Infinity
  if(drag&&c.hasPointerCapture(drag.id))c.releasePointerCapture(drag.id)
  drag=undefined
  if(joystick!==undefined&&pad.hasPointerCapture(joystick))pad.releasePointerCapture(joystick)
  joystick=undefined
  pad.firstElementChild!.removeAttribute('style')
  t.reset()
 }
 const look=mouseLook(t,hud,action,modal,release,toast)
 t.aimUpdate=look.update
 // Rotation moves the stick and the look surface under the fingers. Some
 // browsers keep pointer capture across this change. Let both thumbs start
 // fresh, while ordinary address-bar height changes keep the walk going.
 matchMedia('(orientation: portrait)').addEventListener('change',()=>{
  if(joystick!==undefined||drag)release()
 })
 window.addEventListener('blur',release)
 document.addEventListener('visibilitychange',release)
 window.addEventListener('pointerdown',()=>{document.documentElement.dataset.input='pointer';unlock()},{capture:true})
 window.addEventListener('keydown',()=>{document.documentElement.dataset.input='keyboard';unlock()},{capture:true})
 // Treat the pressure and the inertial tail of a trackpad gesture as
 // one request. Tiny horizontal or pinch gestures do not move the tour.
 el('world').addEventListener('wheel',event=>{
  if(modal()||event.ctrlKey||event.metaKey||t.mode!=='tour'||!t.canMove)return
  if(Math.abs(event.deltaX)>Math.abs(event.deltaY))return
  const y=event.deltaY*(event.deltaMode===1?19:event.deltaMode===2?innerHeight:1)
  if(!y)return
  event.preventDefault()
  const gap=event.timeStamp-lastWheel
  if(gap>210||gap<0){stepped=sum=0}
  lastWheel=event.timeStamp
  if(Math.sign(sum)!==Math.sign(y))sum=0
  sum+=y
  const sign=Math.sign(y)
  if(stepped===sign||Math.abs(sum)<(stepped?34:12))return
  stepped=sign
  sum=0
  t.advance(sign)
 },{passive:false})
 c.addEventListener('pointerdown',e=>{
  if(modal()||look.active()||drag||e.button!==0)return
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,X:e.clientX,Y:e.clientY,tap:true}
  c.setPointerCapture(e.pointerId);c.focus({preventScroll:true})
 })
 // Touch is already handled on pointerup. A freshly revealed button can
 // otherwise receive the browser's emulated click for the very same tap.
 c.addEventListener('touchend',e=>{if(e.cancelable)e.preventDefault()},{passive:false})
 c.addEventListener('pointermove',e=>{
  if(modal()||!drag||e.pointerId!==drag.id)return
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y
  drag.x=e.clientX;drag.y=e.clientY
  if(Math.hypot(e.clientX-drag.X,e.clientY-drag.Y)>7)drag.tap=false
  if(drag.tap)return
  if(t.mode!=='tour'||t.room||t.rest){
   t.orbit(dx*.0046,-dy*.0046)
  }
 })
 c.addEventListener('pointerup',e=>{
  if(!drag||e.pointerId!==drag.id)return
  const {tap,X,Y}=drag
  drag=undefined
  if(modal())return
  if(!tap&&(t.mode!=='tour'||t.room||t.rest)){
   // Catch the markers up once at release. The last turn can have
   // happened since the last frame, just before a tap at the new angle.
   hud.update()
   return
  }
  if(tap){
   const key=hud.pick(e.clientX,e.clientY,true)
   if(key==='blocked'){t.reset();return}
   if(key){action(key);return}
  }
  if(t.room){
   if(tap)t.inside.tap(e.clientX,e.clientY)
   return
  }
  if(t.boat){if(tap)t.life?.paddleTo(e.clientX,e.clientY);return}
  if(t.rest)return
  if(t.mode==='tour'){
   const diff=Y-e.clientY
   if(Math.abs(diff)>Math.max(28,Math.abs(e.clientX-X)))t.advance(Math.sign(diff))
   return
  }
  if(tap){
    const pt=t.paths.pick(t.world.camera,e.clientX,e.clientY)
    if(pt)t.click(...pt)
    else toast('Tap a path to walk there. Drag to look around.')
  }
 })
 c.addEventListener('pointermove',e=>{
  if(!drag&&!look.active()&&e.pointerType==='mouse'){
   c.style.cursor=hud.pick(e.clientX,e.clientY)?'pointer':''
  }
 })
 // Touch dispatch gives each finger its own implicit capture. A second
 // finger lifting, even on the same surface, must not end the first drag.
 function stopLook(e:PointerEvent){
  if(drag?.id===e.pointerId)drag=undefined
 }
 c.addEventListener('lostpointercapture',stopLook)
 c.addEventListener('pointercancel',stopLook)
 function stick(e:PointerEvent){
  if(e.pointerId!==joystick)return
  const b=pad.getBoundingClientRect(),x=(e.clientX-b.x-b.width/2)/32,y=(e.clientY-b.y-b.height/2)/32
  const d=Math.max(1,Math.hypot(x,y))
  // A thumb centred to within a few pixels should keep a straight course.
  const aim=(v:number)=>v*clamp((Math.abs(v)-.082)/.12)
  t.thumb=[aim(x/d),aim(y/d)]
  pad.firstElementChild!.setAttribute('style','transform:translate('+x/d*29+'px,'+y/d*29+'px)')
 }
 pad.addEventListener('pointerdown',e=>{
  if(joystick!==undefined)return
  joystick=e.pointerId;pad.setPointerCapture(e.pointerId);t.route=[];stick(e)
 })
 pad.addEventListener('pointermove',stick)
 function stopStick(e:PointerEvent){
  if(e.pointerId!==joystick)return
  joystick=undefined;t.thumb=[0,0];pad.firstElementChild!.removeAttribute('style')
 }
 pad.addEventListener('pointercancel',stopStick)
 pad.addEventListener('pointerup',stopStick)
 pad.addEventListener('lostpointercapture',stopStick)
 const movement=['KeyW','KeyS','KeyA','KeyD','ArrowLeft','ArrowRight','ArrowDown','ArrowUp','KeyQ','KeyE','ShiftLeft','ShiftRight']
 document.addEventListener('keyup',e=>{t.keys.delete(e.code)})
 document.addEventListener('keydown',e=>{
  if(modal()||e.defaultPrevented||e.altKey||e.metaKey||e.ctrlKey)return
  const code=e.code
  const hot:Record<string,string>={KeyM:'map',KeyJ:'journal',KeyI:'satchel',KeyH:'settings',KeyL:'lantern',KeyB:'carry-light',KeyR:'nearby',KeyF:t.mode==='walk'?'resume':'free'}
  if(code==='KeyF'&&(t.room||t.rest))return
  if(hot[code]&&!e.repeat){
   e.preventDefault();action(hot[code]);return
  }
  if((t.rest||t.boat)&&returnSpace(e)){
   e.preventDefault()
   if(!e.repeat)action('exit')
   return
  }
  if(e.key==='Escape'){
   if(e.repeat)return
   if(t.room||t.rest||t.boat)action('exit')
   else if(t.busy)t.cancelWait()
   else if(t.mode==='walk')action('resume')
   return
  }
  if(t.rest==='observatory'&&['ArrowLeft','ArrowRight','Home'].includes(code)){
   e.preventDefault()
   if(!e.repeat)t.alongRail(code==='Home'?0:Math.round(t.arc)+(code==='ArrowLeft'?-1:1))
   return
  }
  if(t.rest==='lake'){
   if(code.startsWith('Arrow')){
    e.preventDefault()
    t.orbit(code==='ArrowRight'?.1:code==='ArrowLeft'?-.1:0,code==='ArrowUp'?.052:code==='ArrowDown'?-.052:0)
   }else if((e.target===c||e.target===document.body)&&code==='Enter'){
    e.preventDefault()
    if(!e.repeat)action('skip')
   }
  }
  if(t.rest)return
  if(t.room){
   if((code==='KeyW'||code==='ArrowUp')&&t.inside.directStep){
    e.preventDefault()
    if(!e.repeat){action('through');t.keys.add(code)}
    return
   }
   if(!t.inside.moved&&(code==='ArrowLeft'||code==='ArrowRight')){
    e.preventDefault()
    if(!e.repeat)action(code==='ArrowLeft'?'left':'right')
   }else if(movement.includes(code)){
    e.preventDefault()
    if(!e.repeat)t.press(code)
   }
   return
  }
  if(e.target instanceof Element&&e.target.closest('.title-list')&&(code==='ArrowDown'||code==='ArrowUp')){
   const menu=Array.from(document.querySelectorAll<HTMLElement>('.title-list > *'))
   const index=menu.indexOf(e.target as HTMLElement)
   e.preventDefault();menu[(index+menu.length+(code==='ArrowDown'?1:-1))%menu.length]?.focus()
   return
  }
  if(t.mode==='tour'){
   if(code==='Home'||code==='End'){e.preventDefault();t.jump(code==='Home'?0:maximum);return}
   const next=['ArrowRight','ArrowDown','PageDown'].includes(code)
   if(next||['ArrowLeft','ArrowUp','PageUp'].includes(code)){
    e.preventDefault()
    if(!e.repeat)t.advance(next?1:-1)
    return
   }
   if(!code.startsWith('Key'))return
  }
  if(movement.includes(code)){
   e.preventDefault()
   // Travel reads held keys every frame. An auto-repeat from a key held
   // through a mode change cannot begin a new walk.
   if(e.repeat)return
   if(t.mode==='tour')release()
   t.press(code)
  }
 })
 return release
}
