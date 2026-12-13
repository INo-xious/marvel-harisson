import {find,type PlayContext,type Session} from './context'
import {hands} from './hud'
import {singleSteps} from './craft'

export function cat(ctx:PlayContext):Session{
 const {stage,records}=ctx
 const moth=ctx.moth?.()
 moth?.greet()
 const where=moth?.at??(ctx.place()==='cottage'?'hearth':'jetty')
 const sleeping=where==='hearth'||where==='window'
 const {top,line,actions}=hands(ctx,{
  hearth:'Moth by the fire',jetty:'Moth on the jetty',track:'Moth on the path',
  window:'Moth on the sill',chair:'Moth at the chess table',
 }[where])
 singleSteps(ctx)
 const view=ctx.views?.()?.open(ctx)
 const same=where==='jetty'&&ctx.switchActivity
 actions.innerHTML=`<button data-pet>${sleeping?'Pet gently':'Pet the cat'}</button>
  <button data-meadow hidden>Find fireflies</button>
  <button data-bridge>${same?'Go fishing':'Find the bridge'}</button>`
 const company=document.createElement('button')
 company.dataset.follow=''
 top.insertBefore(company,top.lastElementChild)
 const meadow=find(actions,'[data-meadow]')
 const bridge=find(actions,'[data-bridge]')
 let present=false
 function controls(){
  const known=!!moth&&records.state.trust>0
  const supper=records.state.supper
  bridge.textContent=present?'Keep the seeds':supper?(supper.id?'Offer trout':'Offer dace'):same?'Go fishing':'Find the bridge'
  bridge.toggleAttribute('data-supper',!!supper)
  company.hidden=!known
  company.textContent=moth?.together?'Stay here':'Walk with me'
  meadow.textContent=moth?.leading?'End the walk':'Find fireflies'
  meadow.hidden=!known||!ctx.night()||where!=='jetty'&&where!=='track'
 }
 company.onclick=()=>{
  if(ctx.paused()||!moth)return
  moth.company(!moth.together)
  line.textContent=moth.together?'Moth will come along when you walk.':'Moth will wait for you here.'
  controls()
 }
 meadow.onclick=()=>{
  if(ctx.paused()||!moth)return
  if(moth.leading){
   moth.company(true)
   controls()
   line.textContent='Moth will walk beside you.'
  }else{
   ctx.sound('bell',1)
   ctx.close()
   moth.guide()
  }
 }
 controls()
 const target=document.createElement('button')
 target.className='wbp-stroke'
 target.tabIndex=-1
 target.style.touchAction='none'
 target.title='Stroke Moth'
 target.setAttribute('aria-label',target.title)
 stage.append(target)
 if(view&&moth){
  if(!sleeping)ctx.sound('mew')
  view.contact(target,p=>p.set(0,sleeping?.239:.548,.077).applyMatrix4((sleeping?moth.sleep:moth.cat).matrixWorld),sleeping?.402:.376)
 }
 const stroke=find(actions,'[data-pet]')
 bridge.onclick=()=>{
  if(ctx.paused())return
  if(present){ctx.takeSeeds?.();return}
  if(records.state.supper){
   const {id}=records.state.supper
   const fed=records.state.fed
   if(records.record({type:'offer'}).fed===fed){controls();return}
   present=!fed&&!!ctx.takeSeeds
   if(view&&moth)view.host.byHand(view,moth,id,present)
   else ctx.sound('purr')
   line.textContent=view&&moth&&!ctx.reduced()?'Moth takes the fish from your hand.':present?'Moth left moonflower seeds for you.':'Moth purrs and settles in beside you.'
   controls()
   return
  }
  if(same)ctx.switchActivity!('fish')
  else ctx.go('bridge')
 }
 const known=records.state.fed>0
 const hello=where==='window'?'A nap on the window seat.':where==='chair'?'Moth has an eye on the knights.':
  sleeping?'Moth is asleep by the fire.':moth?.leading?'Moth is waiting for you.':
  known?'Moth recognizes you.':records.state.trust?'Moth leans closer.':'Moth is watching the fish.'
 line.textContent=hello
 let lock=0,taps=0,dragId:number|undefined
 const captions=sleeping?['A little purr.','One ear twitches.','Still fast asleep.']:known?
 ['Moth gives you a slow blink.','A white petal is caught in the collar.','The little brass bell rings.']:
 ['Moth likes copper dace and trout.','Try the pool beside the bridge.','Moth settles in for a long wait.']
 const pet=()=>{
  if(ctx.paused()||lock)return
  const first=!records.state.trust
  records.record({type:'pet'})
  controls()
  if(!ctx.reduced())moth?.pet()
  ctx.sound('purr')
  line.textContent=first&&moth?.together?'A purr. Moth will follow you on foot.':
   taps===1&&moth?.together&&!ctx.night()?'Come back after dark to follow Moth to the fireflies.':captions[taps%captions.length]
  taps++
  lock=window.setTimeout(()=>lock=0,950)
 }
 target.onpointerdown=e=>{
  if(dragId!==undefined||e.button!==0)return
  dragId=e.pointerId;target.setPointerCapture(dragId)
  pet()
 }
 target.onpointermove=e=>{
  if(dragId!==e.pointerId||ctx.paused()||ctx.reduced())return
  const rect=target.getBoundingClientRect()
  moth?.stroke((e.clientX-rect.x)/rect.width-.5,(e.clientY-rect.y)/rect.height-.5)
 }
 const end=()=>{dragId=undefined;moth?.stroke(0,0)}
 target.onlostpointercapture=end;target.onpointercancel=end
 target.onclick=e=>{if(!e.detail)pet()}
 stroke.onclick=pet
 ctx.signal.addEventListener('abort',()=>{clearTimeout(lock);end()},{once:true})
 return {pause:on=>{if(on)end()},refresh:controls}
}
