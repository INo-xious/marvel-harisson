import type {Group} from 'three'
import {claw,type Demonstrator,type Joints} from '../world/demonstrator'
import {SortingBench,benchLens} from '../world/sorting-bench'
import {find,focus,type PlayContext} from './context'
import type {SceneView} from './views'
import type {hands} from './hud'
import {ArmControl,castings,gripHeight,joints,limits,rad,sockets,station,trayName,type Axis} from './arm-control'

const keys=['AD','WS','QE']
const change=(el:HTMLElement,s:string)=>{if(el.textContent!==s)el.textContent=s}
const degree=(n:number)=>Math.round(n/rad)
export function armPanel(ctx:PlayContext,view:SceneView,room:Group,drive:Demonstrator,hud:ReturnType<typeof hands>,back:()=>void){
 const {stage,signal}=ctx
 const {top,line,actions,bottom}=hud
 const bench=new SortingBench(view,room,drive)
 const arm=new ArmControl(ctx.sound)
 const title=document.createElement('h2')
 title.className='arm-title'
 title.textContent='Sorting bench'
 line.before(title)
 const demo=document.createElement('button')
 demo.textContent='Star demo'
 demo.dataset.armDemo=''
 demo.onclick=back
 find(top,'[data-journal]').before(demo)
 const panel=document.createElement('div')
 panel.className='arm-controls'
 panel.innerHTML=`<div class="arm-joints" role="group" aria-label="Arm joints">
   ${joints.map((name,i)=>`<label>
    <span>${name} <small aria-hidden="true">${keys[i].split('').join(' ')}</small><output aria-hidden="true"></output></span>
    <input type="range" data-joint="${i}" aria-label="${name} angle" aria-keyshortcuts="${keys[i].split('').join(' ')}"
      min="${limits[i][0]}" max="${limits[i][1]}" step="1">
   </label>`).join('')}
  </div>
  <div class="wbp-choices">
    <button data-arm-grip aria-keyshortcuts="G">Grip</button>
    <button data-arm-record>Record</button>
    <button data-arm-replay>Replay</button>
    <button data-arm-reset>Reset</button>
  </div>`
 bottom.append(panel)
 const grip=find(panel,'[data-arm-grip]'),record=find(panel,'[data-arm-record]')
 const replay=find(panel,'[data-arm-replay]'),reset=find(panel,'[data-arm-reset]')
 const inputs=Array.from(panel.querySelectorAll('input'))
 const outputs=Array.from(panel.querySelectorAll('output'))
 const marks:SceneView['contacts']=[]
 const pads=Array.from({length:6},(_,i)=>{
  const spot=document.createElement('button')
  spot.dataset.armSlot=String(i)
  const {x,z}=station(i)
  marks.push(view.contact(spot,p=>bench.root.localToWorld(p.set(x,arm.state.slots.includes(i)?gripHeight+.034:.082,z)),.142,.933))
  spot.onclick=()=>{
   if(unavailable())return
   if(arm.tap(i)===false)return hint('That place is full. Choose an empty one.')
   start()
  }
  stage.append(spot)
  return spot
 })
 let on=false,servo=0,wasPlaying=false
 let drag:{id:number;start:Joints;u:number;v:number;y:number;x:number;z:number;moved:boolean}|undefined
 const unavailable=()=>!on||ctx.paused()||arm.locked||!!drag
 const hint=(s:string)=>change(line,s)
 function guidance(){
  const {held,fitted,nearest}=arm
  if(arm.playing)return 'Replaying move '+arm.progress+' of '+arm.length+'.'
  if(fitted===3)return 'All three fit. '+(arm.recording?'Stop to save your routine.':'Reset to try another order.')
  if(held>=0){
   const target=sockets.indexOf(held)+3
   if(arm.state.slots.includes(target))return 'The mould is full. Set this one on the rack.'
   return 'Set the '+castings[held].toLowerCase()+' in its matching mould.'
  }
  if(arm.recording)return 'Recording. Move a joint or choose a part.'
  if(fitted)return fitted+' of 3 fitted. Pick another part.'
  const wrong=arm.state.slots.some(i=>i>=3)
  if(wrong)return 'That shape doesn’t fit. Lift it and try another mould.'
  if(nearest<0)return 'Move over a part or tap it to line up.'
  return 'Drag the claw or tap a part, then its matching mould.'
 }
 function readings(){
  arm.state.angles.forEach((v,i)=>{
   const value=String(degree(v))
   if(inputs[i].value!==value)inputs[i].value=value
   if(outputs[i].value!==value+'°'){
    outputs[i].value=value+'°'
    inputs[i].setAttribute('aria-valuetext',value+' degrees')
   }
  })
 }
 function refresh(note?:string){
  const {held,nearest,state,playing,recording,locked}=arm
  stage.dataset.moving=String(locked)
  stage.dataset.fitted=String(arm.fitted)
  stage.dataset.holding=held<0?'':castings[held]
  for(const el of [...inputs,...pads,record,grip]){
   el.setAttribute('aria-disabled',String(locked))
  }
  pads.forEach((el,i)=>{
   const id=state.slots.indexOf(i)
   if(held>=0&&id>=0){
    el.setAttribute('aria-label',trayName(i)+' holds the '+castings[id].toLowerCase())
    el.setAttribute('aria-disabled','true')
    return
   }
   const name=id<0?(held<0?'Aim at ':'Place '+castings[held].toLowerCase()+' on '):'Pick up '+castings[id].toLowerCase()+' from '
   el.setAttribute('aria-label',name+trayName(i).toLowerCase())
  })
  change(grip,held>=0?'Place':nearest>=0&&state.slots.includes(nearest)?'Grip':state.gap?'Close':'Open')
  change(record,recording?'Stop'+(arm.length?' ('+arm.length+')':''):'Record')
  record.setAttribute('aria-pressed',String(!!recording))
  change(replay,playing?'Stop replay':'Replay')
  replay.disabled=!arm.tape||!!recording||locked&&!playing
  hint(note??guidance())
 }
 function pose(){
  servo+=bench.frame(arm)
  readings()
 }
 function start(){
  const replay=arm.playing
  if(ctx.reduced())arm.tick(0,true)
  pose()
  refresh(replay&&!arm.locked?'Routine complete.':undefined)
  wasPlaying=arm.playing
 }
 function nudge(i:Axis,v:number){
  if(unavailable()){readings();return}
  arm.move(i,v)
  pose()
  const limit=Math.abs(v-arm.state.angles[i])>.6*rad
  refresh(limit?'Joint limit. Adjust another angle.':undefined)
 }
 inputs.forEach((input,i)=>{
  input.oninput=()=>nudge(i as Axis,input.valueAsNumber*rad)
 })
 function squeeze(){
  if(unavailable())return
  if(!arm.squeeze())return hint('Move over an empty spot or tap a mould.')
  start()
 }
 grip.onclick=squeeze
 const palm=room.getObjectByName('ArmPalm')!
 const handle=document.createElement('button')
 handle.dataset.armHandle=''
 handle.setAttribute('aria-label','Drag the claw to a part or use the gripper')
 pads[0].before(handle)
 view.contact(handle,palm,.115)
 handle.onpointerdown=e=>{
  if(unavailable()||e.button!==0||!e.isPrimary)return
  const y=palm.getWorldPosition(palm.position.clone()).y
  const pointer=bench.project(view,e,y)
  if(!pointer)return
  const {x,z}=claw(arm.state.angles)
  handle.setPointerCapture(e.pointerId)
  drag={id:e.pointerId,start:[...arm.state.angles],u:e.clientX,v:e.clientY,y,x:x-pointer.x,z:z-pointer.z,moved:false}
 }
 handle.onpointermove=e=>{
  if(!drag||drag.id!==e.pointerId||ctx.paused())return
  if(!drag.moved&&Math.hypot(e.clientX-drag.u,e.clientY-drag.v)<5)return
  const pointer=bench.project(view,e,drag.y)
  if(!pointer)return
  drag.moved=true
  // Dragging the pivot and pointing at the face of a casting are on
  // different planes. Honour either gesture, including on a small screen.
  let x=pointer.x+drag.x,z=pointer.z+drag.z,nearest=.53
  for(let i=0;i<marks.length;i++){
   const m=marks[i]
   const d=Math.hypot((m.lastX-e.clientX)/m.lastSize,(m.lastY-e.clientY)/m.lastHeight)
   if(d<nearest){nearest=d;({x,z}=station(i))}
  }
  arm.guide(x,z,claw(drag.start).height)
  pose()
  const place=arm.nearest,id=arm.state.slots.indexOf(place)
  if(place<0)hint(arm.held>=0?'Move over an empty spot.':'Line up over a part.')
  else if(arm.held<0&&id>=0)hint('Release to pick up the '+castings[id].toLowerCase()+'.')
  else if(arm.held>=0&&id<0)hint('Release to place on '+trayName(place).toLowerCase()+'.')
  else hint(arm.held<0?'This spot is empty.':'Choose an empty spot.')
 }
 handle.onpointerup=e=>{
  if(!drag||drag.id!==e.pointerId)return
  const moved=drag.moved
  drag=undefined
  if(!moved){squeeze();return}
  arm.point()
  const spot=arm.nearest
  if(spot>=0&&arm.state.slots.includes(spot)===(arm.held<0))arm.tap(spot)
  start()
 }
 function cancel(){
  if(!drag)return false
  arm.state.angles=drag.start
  drag=undefined
  pose()
  refresh()
  return true
 }
 handle.onpointercancel=handle.onlostpointercapture=e=>{if(drag?.id===e.pointerId)cancel()}
 handle.onclick=e=>{if(!e.detail)squeeze()}
 record.onclick=()=>{
  if(unavailable())return
  const stopping=!!arm.recording,count=arm.length
  if(stopping)arm.save()
  else arm.start()
  ctx.sound('click')
  refresh(stopping?count?'Routine saved. Replay it whenever you like.':'Nothing recorded yet.':undefined)
 }
 replay.onclick=()=>{
  if(!on||ctx.paused()||drag)return
  if(arm.playing){arm.stop();wasPlaying=false;refresh('Stopping after this move.');return}
  arm.replay()
  start()
 }
 reset.onclick=()=>{
  if(!on||ctx.paused()||drag)return
  arm.reset()
  start()
  servo=0
  ctx.sound('turn')
 }
 stage.addEventListener('keydown',e=>{
  if(!on||ctx.paused()||e.altKey||e.metaKey||e.ctrlKey)return
  if(e.code==='KeyG'){
   e.preventDefault()
   if(!e.repeat)squeeze()
  }
  if(e.code==='KeyJ'&&e.target instanceof HTMLInputElement){
   e.preventDefault()
   if(!e.repeat)ctx.journal()
  }
  const c=e.code.replace('Key','')
  const i=keys.findIndex(pair=>pair.includes(c)) as Axis
  if(i>=0&&c){
   e.preventDefault()
   nudge(i,arm.state.angles[i]+(keys[i][0]===c?-1:1)*rad*(e.shiftKey?5:1))
  }
 },{signal})
 return {
  get active(){return on},
  cancel,
  show(active:boolean){
   cancel()
   on=active
   stage.classList.toggle('arm-visit',active)
   stage.setAttribute('aria-label',active?'Sort the mill castings':'Brass star demonstration')
   bench.show(active)
   for(const el of [...pads,demo,panel,title,handle])el.hidden=!active
   actions.hidden=active
   view.paintLens=active?benchLens:undefined
   if(active){
    stage.dataset.arm='workshop'
    start()
    servo=0
    focus(inputs[0])
   }else{
    arm.save()
    arm.stop()
    delete stage.dataset.fitted
    delete stage.dataset.holding
   }
  },
  pause(){cancel();servo=0},
  frame(dt:number){
   if(arm.locked){
    const previous=arm.progress
    arm.tick(dt,ctx.reduced())
    pose()
    if(!arm.locked||previous!==arm.progress)refresh(wasPlaying&&!arm.locked?'Routine complete.':undefined)
    wasPlaying=arm.playing
   }
   if(servo&&dt>0&&!ctx.reduced())ctx.sound('servo',servo/dt)
   servo=0
  }
 }
}
