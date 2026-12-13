import { singleSteps } from './craft'
import {find,type PlayContext,type Session,type Destination} from './context'
import {canWater,seeds,type Seed} from './model'
import {hands} from './hud'
import {glyph} from '../ui/glyphs'
import './garden.css'
import {SeedFan} from './seed-fan'
import {greenhouse} from './greenhouse'
import type {InHand} from '../world/tools'

const positions=['Left','Middle','Right']
const indices=[0,1,2] as const
const irrigationDelay=3600
// In the close lens, fit the gesture to what is growing. The pot is 48 cm
// tall. Allow extra room at its foot and over the flared moonflower for
// perspective as the visitor tips the view. Leave bare air free to drag.
const plotsInFocus=[
 {offset:-.19,aspect:1.033},
 {offset:-.106,aspect:1.252},
 {offset:.026,aspect:1.502},
 {offset:.151,aspect:1.836}
]
// The two ends of the row are seen obliquely. The trumpet of an open
// moonflower reaches beyond the outer rim, particularly on the right.
const wideContact={offset:.091,aspect:1.61}
const endContact={offset:.113,aspect:1.61}
const leftFlower={offset:.131,aspect:1.604}
const rightFlower={offset:.14,aspect:1.53}

export function garden(ctx:PlayContext,near=false):Session{
 const {records,stage}=ctx
 const {top,bottom,line,actions}=hands(ctx,'Greenhouse pots','<button data-light></button>')
 stage.classList.add('garden-visit')
 const live=ctx.views?.()?.open(ctx),garden=ctx.garden?.()
 singleSteps(ctx)
 actions.innerHTML='<div class="seeds" role="group" aria-label="Choose a seed">'+indices.map(i=>
   `<button data-seed="${i}" aria-pressed="${!i}">${seeds[i]}</button>`).join('')+'</div>'
 const help=document.createElement('div')
 help.className='trail'
 help.innerHTML='<button data-trail></button>'
 bottom.append(help)
 const packets=indices.map(i=>find(stage,'[data-seed="'+i+'"]'))
 const fan=live&&garden?new SeedFan(live,packets):undefined
 let tossed:Seed|undefined
 const light=find(top,'[data-light]')
 const journal=find(top,'[data-journal]')
 const icon=journal.querySelector('svg')!
 let fresh:Seed|undefined
 function pressed(){
   if(fresh===undefined)return
   journal.dataset.pressed=seeds[fresh].toLowerCase()
   journal.setAttribute('aria-label','Field journal, pressed '+journal.dataset.pressed)
   fresh=undefined
 }
 function bookmark(){
   let width=0,height=0
   const end={x:0,y:0}
   return ()=>{
    if(width!==innerWidth||height!==innerHeight){
      width=innerWidth;height=innerHeight
      const glyph=icon.getBoundingClientRect()
      const box=glyph.width?glyph:journal.getBoundingClientRect()
      end.x=box.x+box.width*.5
      end.y=box.y+box.height*.5
    }
    return end
   }
 }
 const trail=find(help,'[data-trail]')
 let active:Seed=ctx.carryingSeeds?.()&&records.state.fed?2:0
 let busy:''|'plant'|'water'|'harvest'=''
 let pending:Seed|undefined
 let waiting=false
 let night=ctx.night()
 let destination:Destination='mill'
 let timer=0,remaining=irrigationDelay,due=0
 let cue=()=>{}
 let afterContact:(()=>void)|undefined
 let drag:{id:number;seed:Seed;x:number;y:number;moving:boolean;tug?:boolean;paper?:InHand}|undefined
 let skipClick=-1
 let changedWhileBusy=false
 const canSow=()=>!busy||busy==='plant'&&pending===undefined
 const pots=indices.map(i=>{
  const b=document.createElement('button')
  b.dataset.plot=String(i)
  b.innerHTML='<span></span>'
  stage.append(b)
  if(live&&garden){
   // The target extends from the bottom of the pot to the top petals.
   // Leave the gaps between the pots free, even on narrow screens.
   const trumpet=()=>!stage.dataset.lean&&i!==1&&records.state.plots[i]?.seed===2&&b.dataset.stage==='3'
   function area(){
    if(stage.dataset.lean)return plotsInFocus[Number(b.dataset.stage)||0]
    if(trumpet())return i===0?leftFlower:rightFlower
    return i===1?wideContact:endContact
   }
   const radius=()=>trumpet()?(i===0 ? .523 : .558):.494
   live.contact(b,p=>{
    garden.pot(i).getWorldPosition(p)
    p.y+=area().offset
    return p
   },radius,()=>area().aspect)
   b.classList.add('pot')
   b.onpointerenter=()=>{if(!busy||canSow()&&!records.state.plots[i])garden.emphasize(i)}
   b.onpointerleave=()=>garden.emphasize(-1)
   b.onfocus=()=>garden.emphasize(i)
   b.onblur=()=>garden.emphasize(-1)
  }else b.className='pot-text'
  return b
 })
 // Use a real button on the projected thorax. The worded shortcut remains
 // stationary, and asking Moth for seeds doesn't reroute the insect.
 const wings=document.createElement('button')
 wings.hidden=true
 let hover=false,perched=false,tapped=false
 let press:{id:number;x:number;y:number}|undefined
 const close=live&&garden?greenhouse(live,garden,top,pots,wings,()=>!!busy||!!drag||!!press,()=>update()):undefined
 function holdWing(){
   if(garden)garden.guide.hold=close?.slot===3?ctx.reduced():hover||perched||!!press
 }
 function cancelWing(){
   const id=press?.id
   press=undefined
   tapped=false
   holdWing()
   if(id!==undefined&&wings.hasPointerCapture(id))wings.releasePointerCapture(id)
 }
 if(live&&garden){
   const guide=garden.guide
   guide.active=true
   guide.elapsed=0
   guide.hold=false
   live.onExit(()=>{guide.active=false})
   wings.dataset.butterfly=''
   stage.append(wings)
   // Allow for the nearer wing projecting beyond the resting wingspan.
   live.contact(wings,p=>p.copy(guide.position),.29)
   wings.onpointerenter=e=>{hover=e.pointerType!=='touch';holdWing()}
   wings.onpointerleave=()=>{hover=false;holdWing()}
   wings.onfocus=()=>{perched=wings.matches(':focus-visible');holdWing()}
   wings.onblur=()=>{perched=false;cancelWing()}
   wings.onpointerdown=e=>{
     if(ctx.paused()||drag||press||!e.isPrimary||e.button!==0)return
     if(close?.slot===3){tapped=true;return}
     tapped=false
     press={id:e.pointerId,x:e.clientX,y:e.clientY}
     holdWing()
     wings.setPointerCapture(e.pointerId)
   }
   const near=(e:PointerEvent)=>press&&Math.hypot(e.clientX-press.x,e.clientY-press.y)<=14
   wings.onpointermove=e=>{if(press?.id===e.pointerId&&!near(e))cancelWing()}
   wings.onpointerup=e=>{
     if(press?.id!==e.pointerId)return
     tapped=!!near(e)
     press=undefined
     holdWing()
   }
   wings.onpointercancel=wings.onlostpointercapture=e=>{if(press?.id===e.pointerId)cancelWing()}
   wings.onclick=e=>{
     const follow=!e.detail||tapped
     tapped=false
     if(follow&&!ctx.paused()&&!drag&&!wings.hidden)ctx.go(records.state.shrine?'tree':'shrine')
   }
 }
 function controls(){
  const disable=(b:HTMLButtonElement,off:boolean)=>{
   if(off)b.setAttribute('aria-disabled','true')
   else b.removeAttribute('aria-disabled')
  }
  disable(light,!!busy)
  for(const b of stage.querySelectorAll<HTMLButtonElement>('[data-loupe],[data-slide]'))disable(b,!!busy)
  for(const i of indices){
   disable(packets[i],!canSow())
   disable(pots[i],!!busy&&(!canSow()||!!records.state.plots[i]))
   packets[i].setAttribute('aria-pressed',String(i===(drag?.moving?drag.seed:active)))
  }
 }
 function start(i:number,kind:'plant'|'harvest'|'water',seed:Seed){
  if(!live||!garden)return
  const still=ctx.reduced()
  close?.action(i,kind)
  tossed=!still&&kind==='plant'?seed:undefined
  garden.begin(i,kind,seed,still,tossed===undefined?undefined:fan?.take(tossed))
  if(still)return
  busy=kind
  waiting=true
  stop()
  const bloom=kind==='water'&&records.state.plots[i]?.stage===2
  cue=()=>ctx.sound(kind==='plant'?'sow':kind==='harvest'?'snip':bloom?'bloom':'water',i)
 }
 if(live&&garden)live.tick=dt=>{
  // Trail has now put the visitor in the scene, including on a saved visit.
  if(wings.hidden&&garden.visitors&&close?.slot===-1)wings.hidden=false
  const step=garden.tick(dt)
  if(step==='impact'){
   // The shared scene has already posed its plants for this frame. Pose
   // the new meshes at the same instant, before the shadow and colour
   // passes. Waiting until the next update hid the cutting for one frame.
   garden.update()
   if(busy==='harvest')garden.toBook(live.camera,bookmark(),!!close&&close.slot>=0)
   waiting=false
   cue()
   afterContact?.()
   afterContact=undefined
  }
  close?.tick(dt,step==='done')
  if(!waiting&&fresh!==undefined&&garden.lastCut()>.907)pressed()
  if(step==='done'){
   tossed=undefined
   busy=''
    if(pending!==undefined&&records.state.plots[pending]){
    const slot=pending
    pending=undefined
    start(slot,'plant',records.state.plots[slot]!.seed)
    update()
    }else {
     if(pending!==undefined){pending=undefined;garden.stop()}
     controls()
    }
   schedule(true)
  }
  if(changedWhileBusy&&idle()){
    changedWhileBusy=false
    if(!records.refresh())refresh()
  }
  fan?.step(dt,drag?.moving?drag.seed:pending===undefined?undefined:records.state.plots[pending]?.seed,tossed)
 }
 function pointTo(where:Destination,text:string){
   destination=where
   trail.textContent=text
 }
 trail.onclick=()=>{if(!ctx.paused()&&!drag&&!press)ctx.go(destination)}
 function update(text?:string,locked=false){
   controls()
   if(waiting){
    afterContact=()=>paint(text,locked)
    line.textContent=''
   }else paint(text,locked)
 }
 function paint(text?:string,locked=false){
   const s=records.state
   const wait=s.plots.some(p=>p?.seed===2&&p.stage===2&&!night)
   const ripe=s.plots.filter(p=>p?.stage===3)
   const young=s.plots.some(p=>canWater(p,night))
   const dayLabel=night?'Daylight':'Moonlight'
   if(light.textContent!==dayLabel){
    light.innerHTML=glyph(night?'sun':'moon')+dayLabel
    light.title=dayLabel
    light.setAttribute('aria-label',dayLabel)
   }
   if(locked)pointTo('bridge','Find Moth')
   else if(s.shrine)pointTo('tree','Follow the trail')
   else if(s.flowers)pointTo('shrine','Follow the butterfly')
   else if(!s.mill)pointTo('mill','Visit the mill')
   else pointTo('tea','Take a tea break')
   wings.setAttribute('aria-label',s.shrine?'Follow the butterfly to the ancient tree':'Follow the butterfly to the forest shrine')
   trail.classList.toggle('with-guide',!locked&&!!s.flowers)
   help.hidden=!(locked||s.flowers>0||s.mill||young)
   line.textContent=drag?.moving?'':text||(
     wait?'The moonflower opens after dark.':
     ripe.length===1?'Pick the '+seeds[ripe[0]!.seed].toLowerCase()+'.':
     ripe.length?'Pick an open flower.':
     young?s.mill?'The mill will water these.':s.plots.some(p=>p?.stage===2)?'One more drink.':'Touch a sprout to water it.':
     s.flowers?'There’s room for another seed.':'Touch the soil or drag a seed to a pot.')
   actions.hidden=s.plots.every(Boolean)&&!locked
   close?.show()
   if(close&&close.slot>=0){
    const i=close.slot
    const plant=s.plots[i]
    actions.hidden=i===3||!!plant||busy==='harvest'
    if(i===3){
     line.textContent='Drag to look around.'
     pointTo(s.shrine?'tree':'shrine',s.shrine?'To the ancient tree':'Follow the butterfly')
     help.hidden=false
    }else if(!locked&&!drag?.moving){
     help.hidden=true
     line.textContent=busy==='harvest'?'':plant?
      plant.stage===3?'Pick the '+seeds[plant.seed].toLowerCase()+'.':
      !canWater(plant,night)?'The moonflower needs moonlight.':
      plant.stage===2?'One more drink.':'Touch the sprout to water it.':
      'Touch the soil or drag a seed here.'
    }
   }
   for(const i of indices){
    const p=pending===i?null:s.plots[i]
    const button=pots[i]
    const flower=p?seeds[p.seed]:''
    const hint=!p?'Plant':p.stage===3?'Pick':canWater(p,night)?'Water':'Moonlight'
    const describe=!p?'Plant '+seeds[active]:hint==='Moonlight'?'Bring out the moon for '+flower:
       hint==='Water'?'Water '+flower+(p.stage===1?' sprout':' bud'):'Pick '+flower
    button.setAttribute('aria-label',positions[i]+' pot. '+describe)
    button.dataset.stage=String(p?.stage??0)
    button.firstElementChild!.textContent=live?hint:positions[i]+' · '+describe
   }
   packets[2].setAttribute('aria-label',s.fed?'Moonflower':'Moonflower seeds. Ask Moth where to find them.')
   packets[2].classList.toggle('unfound',!s.fed)
 }
 function stop(){
   if(!timer)return
   remaining=Math.max(0,due-performance.now())
   clearTimeout(timer)
   timer=0
 }
 function schedule(restart=false){
   stop()
   if(restart)remaining=irrigationDelay
   const {mill,plots}=records.state
   if(ctx.paused()||busy||drag?.moving||!mill||!plots.some(p=>canWater(p,night)))return
   due=performance.now()+remaining
   timer=window.setTimeout(()=>{
     timer=0
     if(ctx.paused()||busy)return
     const before=records.state
     const next=records.record({type:'irrigate',night})
     if(before!==next){
       ctx.sound('pour')
       update()
     }
     schedule(true)
   },remaining)
 }
 function setLight(on:boolean){
   night=on
   ctx.setNight(night)
   ctx.sound('bell',night?4:1)
   update(night&&records.state.plots.some(p=>p?.seed===2&&p.stage===2)?
    'Water the moonflower once more.':undefined)
   schedule(true)
 }
 function cancel(){
   close?.clear()
   cancelWing()
   const current=drag
   if(!current)return
   drag=undefined
   if(current.tug)fan?.pull(0,0)
   garden?.putBack()
   skipClick=current.seed
   if(current.moving){
    update()
    schedule()
   }
   const b=packets[current.seed]
   if(b.hasPointerCapture(current.id))b.releasePointerCapture(current.id)
 }
 function target(e:PointerEvent){
   return indices.find(i=>{
    const b=pots[i].getBoundingClientRect()
    return !pots[i].hidden&&!records.state.plots[i]&&e.clientX>=b.left&&e.clientX<=b.right&&e.clientY>=b.top&&e.clientY<=b.bottom
   })
 }
 function plant(i:Seed){
   // Save the drop now. If the first handful is still falling, leave this
   // envelope at the new pot until the other packet has cleared the frame.
   if(busy){
    pending=i
    garden?.reserve(i)
   }else start(i,'plant',active)
   records.record({type:'plant',slot:i,seed:active})
   if(!busy)ctx.sound('sow',i)
   update()
   schedule(true)
 }
 light.onclick=()=>{if(!busy&&!ctx.paused()&&!drag&&!press)setLight(!night)}
 function sealed(){
   update('Share a fish with Moth for moonflower seeds.',true)
   ctx.sound('purr')
 }
 for(const i of indices){
   const packet=packets[i]
   packet.onpointerdown=e=>{
     if(ctx.paused()||!canSow()||!live||!garden||drag||press||close?.inspecting||!e.isPrimary||e.button!==0)return
     skipClick=-1
     drag={id:e.pointerId,seed:i,x:e.clientX,y:e.clientY,moving:false}
     packet.setPointerCapture(e.pointerId)
   }
   packet.onpointermove=e=>{
     if(!drag||e.pointerId!==drag.id||ctx.paused()||!live||!garden)return
     const dx=e.clientX-drag.x,dy=e.clientY-drag.y
     if(!drag.moving){
       if(!drag.tug&&Math.hypot(dx,dy)<7)return
       if(i===2&&!records.state.fed){
         if(!drag.tug)sealed()
         drag.tug=true
         fan?.pull(dx,dy)
         return
       }
       drag.moving=true
       drag.paper=fan?.take(i)
       for(const index of indices)packets[index].setAttribute('aria-pressed',String(i===index))
       stop()
       ctx.sound('turn')
       line.textContent=''
     }
     if(Math.hypot(dx,dy)>=86)drag.paper=undefined
     const grip=drag.paper&&{paper:drag.paper,dx,dy}
     garden.carry(i,live.camera,e.clientX,e.clientY-(e.pointerType==='touch'?18:3),grip)
     garden.emphasize(target(e)??-1)
   }
   packet.onpointerup=e=>{
     if(!drag||drag.id!==e.pointerId)return
     if(drag.tug){
       fan?.pull(0,0)
       skipClick=i
       drag=undefined
       return
     }
     if(!drag.moving){drag=undefined;return}
     const slot=target(e)
     if(ctx.paused()||!canSow()||slot===undefined){cancel();return}
     skipClick=i
     drag=undefined
     active=i
     plant(slot)
   }
   packet.onpointercancel=packet.onlostpointercapture=e=>{
    if(drag?.id===e.pointerId)cancel()
   }
   packet.onclick=e=>{
     if(ctx.paused()||!canSow()||drag||press||e.detail&&skipClick===i)return
     if(i===2&&!records.state.fed)return sealed()
     ctx.sound('turn')
     active=i
     update(i===2?'Moonflowers need one drink by moonlight.':undefined)
   }
   pots[i].onclick=(e)=>{
     if(ctx.paused()||drag||press)return
     const p=records.state.plots[i]
     if(busy&&(p||!canSow()))return
     if(!p){
       if(e.detail>1)return
       plant(i)
       return
     }else if(p.stage===3){
       start(i,'harvest',p.seed)
       const count=records.state.blooms[p.seed]
       records.record({type:'harvest',slot:i})
       if(records.state.blooms[p.seed]>count){
        ctx.tuck?.(p.seed)
        journal.removeAttribute('data-pressed')
        journal.setAttribute('aria-label','Field journal')
        fresh=p.seed
        if(!busy)pressed()
       }
       if(!busy)ctx.sound('snip',i)
       update(records.state.blooms[p.seed]>count?'The '+seeds[p.seed].toLowerCase()+' is in your journal.':undefined)
     }else if(!canWater(p,night)){
       setLight(true)
       return
     }else{
       start(i,'water',p.seed)
       records.record({type:'water',slot:i,night})
       if(!busy)ctx.sound(p.stage===2?'bloom':'water',i)
       update()
     }
     schedule(true)
   }
 }
 window.addEventListener('resize',cancel,{signal:ctx.signal})
 window.addEventListener('blur',cancel,{signal:ctx.signal})
 ctx.signal.addEventListener('abort',()=>{cancel();stop();garden?.stop()},{once:true})
 if(near&&close)close.start()
 else update()
 schedule()

 // Don't change a target under a finger, or the plant at the end of a
 // moving spout. Pick up changes to other pots as soon as the hands rest.
 function idle(){return !busy&&!drag&&!press&&!close?.inspecting}
 function checkSave(){
   if(idle())records.refresh()
   else changedWhileBusy=true
 }
 function refresh(){
   if(!idle()){changedWhileBusy=true;return}
   if(active===2&&!records.state.fed)active=0
   update()
   schedule()
 }
 return {
   refresh,checkSave,
   pause(on){
     if(on){
       if(stage.inert){
         fresh=undefined
         journal.removeAttribute('data-pressed')
         journal.setAttribute('aria-label','Field journal')
       }
       cancel();stop()
     }else schedule()
   },
   escape(){if(!drag&&!press)return close?.escape()??false;cancel();return true}
 }
}
