import {returnSpace} from './ui/return-key'
import {fallback as showFallback,motionChoice,firstActivity,firstDoor} from './entry'
import {dawn,progress,reveal} from './ui/loading'
import {reading} from './ui/reading'
import {validPlace,plans,places,type Place,type House,isHouse,type Vec,clamp} from './geo'
import {glyph} from './ui/glyphs'
import {el,HUD} from './ui/hud'
import {focus} from './ui/overlay'
import {createAudio} from './audio'
import {createPlay,type Activity,type Progress} from './play'
import {controls} from './ui/inputs'
import {maximum,angles,stops,type Rest} from './world/lenses'
import {Travel} from './world/travel'
import {Living} from './living/village'
import {Binding} from './world/binding'
import { study } from './world/reading-place'
import type {Preference} from './world/quality'
import type {Valley} from './world/valley'
const canvas=el<HTMLCanvasElement>('landscape')
const overlay=reading.overlay,sound=createAudio()
let leaveChess:(()=>void)|undefined
let world:Valley,t:Travel,hud:HUD,binding:Binding|undefined,ready=false,release=()=>{},messageTimer=0,last=0,redraw=true
const media=matchMedia('(prefers-reduced-motion: reduce)')
const read=(key:string)=>{try{return localStorage.getItem(key)}catch{return null}}
const write=(key:string,v:string)=>{try{localStorage.setItem(key,v)}catch{/* Settings last for this visit only. */}}
let reduced=motionChoice()
const query=new URLSearchParams(location.search)
let followReflection=false,carryingSeeds=false
const player=createPlay({
 root:overlay.root,
 views:()=>world?.views,garden:()=>world?.garden,moth:()=>world?.moth,
 audioOn:on=>t.life?.sound(on)??sound.enabled,
 workbench:ctx=>world.structures.workbench?.(ctx)??{},
 collect:(id,name,detail)=>t.life?.collect(id,name,detail),
 casement:()=>world?.structures.casement,
 change:s=>{if(world)world.apply(s);syncPacket(s);redraw=true},
 pauseChanged:()=>{suspend();redraw=true},
 aimAtMoonfish:()=>followReflection,
 nightfall:()=>t.nightfall(),
 carryingSeeds:()=>carryingSeeds,
 takeSeeds(){
  syncPacket(player.state)
  carryingSeeds=true
  close()
  t.life?.act('inspect-seeds')
 },
 close:()=>reading.playing?reading.close():close(),
 go:guide,
 sound:(name,n)=>sound.cue(name,n),
 place:()=>t?.id==='cottage'&&!t.room?'bridge':t?.id||'bridge',
 reduced:()=>reduced,night:()=>!!t&&t.light>.64,setNight:night=>{if(t)t.day=night?1:0;redraw=true},
 switchActivity:(next:Activity)=>openPlay(next)
})
// Moth's packet belongs to the same save as the fish, even if a visitor
// leaves the jetty before the cat has finished untying the ribbon.
function syncPacket(s:Progress){
 if(!t?.life)return
 const {items}=t.life.pocket
 // A single use item belongs to the fishing save, never to the permanent finds.
 if(s.supper){
  const name=s.supper.id?'Brook trout':'Copper dace'
  items.set('creel',{id:'creel',label:name,detail:'A catch from Hidden Lake, wrapped in a leaf. Offer it to Moth the next time you meet.'})
 }else items.delete('creel')
 if(!s.fed)return
 t.life.pocket.find('moon-seeds','Moonflower seeds','Moth left these after supper. Plant them in the Garden Library greenhouse or in the three pots outside. The flowers open after dusk.')
}
function notify(s:string){
 const e=el('notice');clearTimeout(messageTimer)
 e.textContent=s;e.hidden=false
 messageTimer=window.setTimeout(()=>e.hidden=true,3700)
}
function soundUI(){
 const b=el('sound')
 b.setAttribute('aria-pressed',String(sound.enabled));b.title=sound.enabled?'Mute sound':'Turn on sound'
 b.innerHTML=glyph(sound.enabled?'on':'off')
}
let roomWait=0
function suspend(){
 const hidden=document.hidden
 const quiet=overlay.open&&!['play','chess','furnishing','satchel','hollow'].includes(overlay.kind)&&!binding?.shot
 player.pause(hidden)
 const paused=!ready||hidden||player.suspended
 // Releasing a desk to borrow the next one can take a few frames. Let the
 // previous room ring out across the change. A slow or missing room still
 // falls quiet, and leaving the tab always starts the fade immediately.
 clearTimeout(roomWait)
 if(!paused&&quiet&&overlay.kind==='reading'&&sound.enabled)
  roomWait=window.setTimeout(()=>sound.suspend(true),350)
 else sound.suspend(paused||quiet)
 last=0
}
reading.runtime={
 here:()=>ready?{place:t.id,room:t.room,upstairs:!!t.upper}:undefined,
 guide,
 before(){
  if(player.active||leaveChess||overlay.kind==='hollow'||overlay.kind==='furnishing'||overlay.kind==='satchel'||overlay.kind==='nearby')close()
  if(ready){
   t.cancelWait()
   t.life?.gear.lower()
   t.clearTable()
   t.body.cancel()
   release()
   t.goal=t.pos
  }
 },
 async prepare(page){
  const chess=page==='chess'
  const room=chess?'library':'mill'
  const [model,table]=await Promise.all([world.structures.load(room,true),chess?import('./chess'):undefined])
  const prop=model.getObjectByName(chess?'ChessBoard':'Clockwork wren')
  if(!ready||!prop)throw Error('The model could not open')
  return leave=>{
   const dispose=()=>{
    if(leaveChess){leaveChess();leaveChess=undefined;world.dirty=true}
    player.close()
    t.togglePlay()
    redraw=true
   }
   try{
    t.togglePlay(chess?undefined:'arm',room)
    if(table){
     overlay.show('chess','Library chess table')
     leaveChess=table.mountChess(overlay.root,{
      scene:world.scene,camera:world.camera,board:prop,art:world.art,onPuzzleSolved:solvedGazette,
      close:leave,sound:(key,pan)=>sound.cue(key,pan),reduced
     })
    }else{
     overlay.show('play','Clockwork wren')
     player.open('arm')
    }
    suspend()
    redraw=true
    return dispose
   }catch(error){
    dispose()
    overlay.show('reading','3D model')
    throw error
   }
  }
 },
 change(turn){
  binding?.end(turn)
  suspend()
  if(!reading.open&&sound.enabled)void sound.unlock()
  redraw=true
 },
 display(page,view,prop){
  if(!ready)return
  binding?.display(page,view,prop,reading.spot)
  suspend()
 },
 touch(e){return binding?.touch(e)},
 point(){binding?.point()}
}
async function chess(){
 const board=world.structures.inside.get('library')?.getObjectByName('ChessBoard')
 if(t.room!=='library'||!board||overlay.open)return
 release()
 t.approachTable()
 overlay.show('chess','Library chess table')
 suspend();redraw=true
 try{
  const {mountChess}=await import('./chess')
  if(overlay.kind!=='chess'||leaveChess)return
  leaveChess=mountChess(overlay.root,{
   scene:world.scene,camera:world.camera,board,art:world.art,onPuzzleSolved:solvedGazette,
   departing:release=>t.departing(release),
   close:()=>close(),sound:(key,pan)=>sound.cue(key,pan),reduced
  })
  world.dirty=true
 }catch(e){
  close();notify('The chess set could not load. Try the board again.');console.error(e)
 }
}
function close(restore=true){
 if(overlay.kind==='hollow'&&t?.life){
  t.life.sluice.visit?.dispose()
  t.life.sluice.visit=undefined
 }
 if(['furnishing','satchel','nearby'].includes(overlay.kind))t?.life?.dismiss()
 if(leaveChess){leaveChess();leaveChess=undefined;world.dirty=true}
 if(player.active){player.close();t.togglePlay()}
 overlay.close(restore)
 suspend();if(sound.enabled)void sound.unlock();redraw=true
}
async function openPlay(activity:Activity,entry?:'reflection'|'close'){
 if(!ready||t.busy)return
 if(activity==='garden'&&t.room){
  if(t.room==='library'&&!t.upper)t.life?.act('nursery')
  else guide('library')
  return
 }
 release()
 const room=activity==='mill'?'mill':activity==='sky'?'observatory':activity==='paint'?'cottage':undefined
 if(activity==='wheel'&&(t.room||!world.structures.outside.has('mill')&&!await t.prepare('mill',false)))return
 if(activity==='shrine'&&!world.structures.outside.has('tree'))void world.exterior('tree')
 if((activity==='shrine'||activity==='tea')&&!world.structures.outside.has(activity)){
  if(!await t.prepare(activity,false))return
 }
 if(room&&t.room!==room){
  if(!await t.prepare(room))return
  hud.update()
 }
 if(player.active)player.close()
 t.togglePlay(activity)
 const title:Record<Activity,string>={fish:'Fishing',cat:'Moth',journal:'Field journal',garden:'Garden',sky:'Telescope',tree:'The ancient tree',tea:'Tea House',mill:'Waterworks',wheel:'The mill bells',shrine:'Forest shrine',arm:'Clockwork wren',paint:'Paint the brook'}
 overlay.show('play',title[activity])
 followReflection=entry==='reflection'
 try{player.open(activity,entry==='close'?'close':undefined)}finally{followReflection=false;if(activity==='garden')carryingSeeds=false}
 suspend();redraw=true
}
function walkingTip(){
 notify(matchMedia('(pointer:coarse)').matches?'Move with the left thumb pad. Drag on the right to look.':typeof canvas.requestPointerLock==='function'?'W A S D to walk. Drag to look, or press V to lock the mouse.':'W A S D to walk. Drag to look.')
}
// Gallery links can offer an action already present at a map stop.
// They cannot open a locked door, grant a discovery or start a timed cast.
async function visitActivity(place:Place){
 const options:Activity[]=['garden','fish','cat','mill','wheel','tea','shrine','sky','paint']
 const key=options.find(k=>k===firstActivity)
 if(!key||overlay.open||!ready)return
 // Older direct pipe links explicitly request the board. The visible
 // wheel and every in-world target now stay out on the bank.
 const anchor=key==='mill'?'wheel':key
 const button=()=>el('stop').querySelector<HTMLButtonElement>('[data-do="'+anchor+'"]')
 if(!button())return
 if(isHouse(place)&&!world.structures.outside.has(place)&&!await t.prepare(place,false))return
 const trigger=button()
 if(!trigger||overlay.open||!ready||t.id!==place||t.room||t.rest)return
 if(document.activeElement!==document.body&&document.activeElement!==canvas)return
 if(t.motion?.kind==='arrive')t.motion=undefined
 focus(trigger)
 await openPlay(key,key==='garden'&&query.get('view')==='close'?'close':undefined)
}
// A suggestion from a book, a sign or another activity is a direction.
// Only an explicit pin on the village map moves a visitor between places.
function guide(id:Place){
 if(!ready)return
 if(overlay.open)close(false)
 el('notice').hidden=true
 release()
 if(!t.room&&!t.rest&&!t.boat)t.walk(false)
 t.life?.directions.set(id)
 if(t.rest||t.boat)notify((t.boat?'Return to shore':'Stand up')+' to follow the trail to '+places[id].title+'.')
 canvas.focus({preventScroll:true})
 redraw=true
}
function warp(id:Place){
 if(!ready)return
 if(overlay.open)close(false)
 el('notice').hidden=true
 release();t.warp(id);sound.cue('arrive')
 canvas.focus({preventScroll:true})
 if(id==='forest')walkingTip()
 redraw=true
}
function settings(){
 const selected=(on:boolean)=>'aria-pressed="'+String(on)+'"'
 const choice=(id:string,label:string,on:boolean)=>`<button data-do="${id}" ${selected(on)}>${label}</button>`
 const set=(name:string,options:string)=>`<div class="setting" role="group" aria-label="${name}"><h3>${name}</h3><div class="choices">${options}</div></div>`
 const guide=overlay.root.querySelector('details')?.open
 overlay.paper('settings','Visit settings',`
  <h2>Visit settings</h2>
  ${set('Time of day',choice('auto','Tour',t.day===undefined)+choice('day','Day',t.day===0)+choice('sunset','Dusk',t.day===.5)+choice('night','Night',t.day===1))}
  ${set('Weather',choice('weather-auto','Changing',world.weather.mode==='auto')+choice('weather-clear','Clear',world.weather.mode==='clear')+choice('weather-rain','Rain',world.weather.mode==='rain'))}
  ${set('Motion',choice('flow','Full',!reduced)+choice('still','Reduced',reduced))}
  ${set('Graphics',choice('gfx-auto','Auto',world.quality.mode==='auto')+choice('gfx-high','High',world.quality.mode==='high')+choice('gfx-balanced','Medium',world.quality.mode==='balanced')+choice('gfx-low','Low',world.quality.mode==='low'))}
  ${set('Sound',choice('sound',glyph(sound.enabled?'on':'off')+(sound.enabled?'On':'Off'),sound.enabled))}
  <details${guide?' open':''}><summary>Getting around</summary>
   <p>One scroll or swipe takes you to the next stop. Reverse the gesture to go back. The arrow keys work too. Reduced motion changes views instantly.</p>
   <p>In free roam, drag to look around. Tap the ground to walk. On touchscreens, use the left thumb pad to move and drag on the right to look. A white diamond marks an object you can touch.</p>
   <p>On the forest path or bridge, touch a lantern or press L to watch night fall. Repeat to bring back the morning.</p>
   <p>Walk with W A S D, turn with the arrows, and look up or down with E or Q.</p>
   <p>Space gets you up from a seat or takes you back one step. Use Enter to choose an action. Underwater, hold Space to swim up.</p>
   ${typeof canvas.requestPointerLock==='function'?'<p>Press V or choose Lock mouse to look without dragging. When the crosshair turns gold, click or press Space or Enter to use the object. Escape releases the mouse.</p>':''}
   <p>Inside, tap the floor or walk with W A S D. Turn to the door. Tap the wood or the path beyond it, or press W to walk out. Escape returns you to your earlier view.</p>
   <p>R lists the things you can use in a room. I opens your satchel. B lights or stows your hand lantern.</p>
   <p>At Hidden Lake, tap the skiff to row. Around Lantern Bridge, look for the sail you painted at the cottage. On the water, steer with W A S D or tap where you want to go.</p>
   <p>Auto lowers graphics detail if the walk starts to stutter. Low keeps the same controls and activities.</p>
   <p>M opens the map, J the journal and H these settings. Press F to switch between free roam and the tour. Escape takes you back.</p>
   <p>Discoveries stay in this browser. If you clear site data, your journal will start over.</p>
  </details>
  <div class="return"><button data-do="close">${glyph('return')}Back to the valley</button><a href="#about">View portfolio</a></div>`)
}
function setMotion(still:boolean){
 reduced=t.reduced=still
 document.documentElement.dataset.motion=still?'reduced':'full'
 redraw=true
}
function applySetting(id:string){
 if(id.startsWith('weather-'))world.weather.set(id.slice(8))
 else if(id.startsWith('gfx-')){
  const mode=id.slice(4) as Preference
  world.setQuality(mode);write('willow.graphics',mode)
 }else if(id==='still'||id==='flow'){
  write('willow.motion',id)
  setMotion(id==='still')
 }else t.day=({day:0,sunset:.5,night:1} as Record<string,number|undefined>)[id]
 redraw=true
 settings();focus(overlay.root.querySelector<HTMLElement>('[data-do="'+id+'"]'))
}
async function enter(id:House){
 if(t.busy||t.room||t.rest)return
 if(id==='tree'&&!player.state.shrine){openPlay('tree');return}
 el('notice').hidden=true
 release();sound.cue('open')
 if(await t.enter(id)){
  redraw=true;hud.update();focus(el('travelMode').querySelector('button'))
 }
}
function action(key:string){
 el('notice').hidden=true
 if(key==='close'){close();return}
 if(!ready)return
 if(t.life?.act(key))return
 if(key==='lantern'){
  if(t.id==='forest')key=t.world.wheels?.pick(t.world.camera,true,t.world.trees)??'chime-5'
  else if(t.id==='bridge')key='chime-0'
  else return
 }
 if(key.startsWith('chime-')){
  const i=Number(key.slice(6))
  if(Number.isInteger(i)&&i>=0&&i<7&&!overlay.open&&t.ring(i)){
   sound.cue('chime',i)
   el('report').textContent=t.evening?'The bells ring. Night falls on the brook.':'The bells ring. Daylight returns.'
   redraw=true
  }
  return
 }
 if(key.startsWith('read-')){reading.navigate(key.slice(5),true);return}
 if(key.startsWith('rest-')){
  release();t.sit(key.slice(5) as Rest);hud.update()
  const next=t.rest==='lake'?el('stop').querySelector<HTMLElement>('[data-do=skip]'):null
  focus(next||el('travelMode').querySelector('button'));return
 }
 if(key.startsWith('goto-')){
  const part=key.substring(5)
  if(validPlace(part)){
   if(overlay.kind==='atlas')warp(part)
   else guide(part)
  }
  return
 }
 if(key.startsWith('step-')){t.jump(+key.split('-')[1]);return}
 if(key.startsWith('door-')){const id=key.slice(5);if(validPlace(id)&&isHouse(id))void enter(id);return}
 if(key.startsWith('weather-')||key.startsWith('gfx-')||['day','sunset','night','auto','still','flow'].includes(key)){applySetting(key);return}
 if(key==='arm'&&!world.structures.workbench){
  reading.navigate('lab');return
 }
 if(['fish','cat','journal','garden','mill','wheel','sky','tea','shrine','tree','arm','paint'].includes(key)){openPlay(key as Activity);return}
 switch(key){
  case 'bellows':{
   if(t.room==='cottage'&&world.magic.hearth?.puff(world.time,reduced)){
    sound.cue('bellows')
    el('report').textContent=reduced?'The bellows move.':'The bellows send a few sparks up the chimney.'
   }
   break
  }
  case 'skip':
  case 'skip-here':{
   if(t.rest!=='lake'||overlay.open)break
   const count=world.stones.throw(world.time,reduced,key==='skip'?angles(t.current):undefined)
   if(count){
    el('report').textContent=count===1?'One splash. The stone sinks.':count+' skips across the lake.'
    if(!reduced)sound.cue('cast')
   }
   break
  }
  case 'fish-reflection':
   // The physical wake leads directly to the pool under it. Choosing
   // Fish here still leaves the visitor free to start at the middle pool.
   void openPlay('fish','reflection')
   break
  case 'retry-house':
   if(isHouse(t.id))void t.prepare(t.id,false).then(ok=>{
    if(!ok||!ready||overlay.open)return
    hud.update()
    focus(el('stop').querySelector<HTMLElement>('button,a'))
   })
   break
  case 'whistle':
   t.followWhistle()
   redraw=true
   if(world.bird.whistle(world.time,reduced)){
    sound.cue('whistle',world.bird.flight)
    el('report').textContent='A blue kingfisher answers the whistle and lands on the branch beside you.'
   }
   break
  case 'map': t.cancelWait();release();void overlay.map(t);suspend();break
  case 'settings':t.cancelWait();release();settings();suspend();break
  case 'sound':case 'music':
   void sound.toggle().then(()=>{soundUI();if(overlay.kind==='settings'){settings();focus(overlay.root.querySelector<HTMLButtonElement>('[data-do=sound]'))}
     if(key==='music')notify(sound.enabled?'The gramophone plays a familiar tune.':'The record falls quiet.')});break
  case 'restart':release();t.restart();focus(canvas);break
  case 'east':t.alongRail(-1);break
  case 'center':t.alongRail(0);break
  case 'west':t.alongRail(1);break
  case 'forward':if(!t.motion&&t.targetStop(1)>maximum){t.restart()}else t.advance(1);break
  case 'back':t.advance(-1);break
  case 'free':release();t.walk();walkingTip();focus(canvas);break
  case 'resume':release();t.resume();focus(canvas);break
  case 'enter':if(isHouse(t.id))void enter(t.id);break
  case 'through':
   release()
   if(t.walkThrough()){hud.update();focus(canvas)}
   break
  case 'exit':{
   const action=t.rest?'rest-'+t.rest:'enter'
   release();t.leave();sound.cue('close');hud.update()
   focus(el('stop').querySelector<HTMLElement>('[data-do="'+action+'"]')||el('stop').querySelector<HTMLElement>('button'))
   break
  }
  case 'left':case 'right':
   t.lookAt(t.roomView===key?'middle':key);break
  case 'look-exit':t.lookAt(t.roomView==='exit'?'middle':'exit');break
  case 'chess':void chess();break
 }
 redraw=true
}
let nearPost=false,lastPose=''
function solvedGazette(){
 t?.life?.collect('brass-knight','Brass knight','From the chess column of The Brook Gazette. Your first checkmate in the daily column.')
}
let opening=true
function render(now:number){
 requestAnimationFrame(render)
 if(!ready||document.hidden)return
 frame(now)
 // A background tab must paint once when it comes back to the front.
 // A chapter supplies its own view and never waits for the walk.
 if(opening&&ready){
  opening=false
  const wing=world.magic.guide.m.position.clone()
  reveal(reduced||reading.open,()=>{
   wing.copy(world.magic.guide.m.position).project(world.camera)
   return {x:(wing.x+1)*innerWidth*.5,y:(1-wing.y)*innerHeight*.5}
  })
 }
}
function frame(now:number){
 const dt=last?Math.min(.067,(now-last)/1000):1/60
 last=now
 if(overlay.kind==='hollow'&&t.life?.sluice.visit){
  t.life.sluice.visit.frame(dt)
  if(sound.enabled)sound.step(dt,{x:-27,z:-3,day:1,rain:0,moving:0,place:'river',indoors:true,mill:false,playing:''})
  return
 }
 t.life?.directions.frame(dt,overlay.open||!!t.boat||!!t.rest||t.crossing)
 if(reading.open&&!reading.playing){
  binding?.frame(dt)
  if(binding?.shot&&sound.enabled){
   const here=reading.spot?{light:t.light,house:t.room}:study(binding.page)
   const {x,z}=world.camera.position
   sound.step(dt,{x,z,day:t.day??here.light,rain:world.rain,moving:0,place:here.house??reading.spot?.place??'river',indoors:!!here.house,mill:player.state.mill,playing:'reading'})
  }
  return
 }
 if(world.views.study){
  // Keep the angling or garden clock stopped while a journal entry is open.
  // Paint the paused scene once after this separate camera is put away.
  world.views.study.draw(world.render,world.finish,dt,reduced)
  redraw=true
  return
 }
 const menu=overlay.open&&!['play','chess','furnishing'].includes(overlay.kind)
 // Freeze the walk while browsing the bag, but keep scheduling the score
 // and ambient details even on frames that need no new canvas drawing.
 if(menu&&!redraw&&!world.map.moving&&!t.life?.gear.moving){
  if(overlay.kind==='satchel'&&sound.enabled)listen(dt,world.camera.position.x,world.camera.position.z,t.light,0)
  return
 }
 if(player.suspended&&!redraw)return
 if(!menu&&!player.suspended)t.update(dt,overlay.kind==='chess'||overlay.kind==='furnishing')
 t.life?.tick(menu||player.suspended?0:dt)
 const liveDt=menu||player.suspended?0:dt
 const cam=t.life?.camera(liveDt)??t.body.view(t.cameraView(liveDt,overlay.kind==='chess'),liveDt,reduced)
 t.life?.gear.frame(dt,!overlay.open)
 if(!overlay.open&&!t.room){
  const d=Math.hypot(cam.eye[0]-15.6,cam.eye[2]+10.3)
  if(!nearPost&&d<7.6&&cam.eye[2]>-9.55){
   nearPost=true;world.structures.arrive(world.time);sound.cue('bell')
  }else if(d>11)nearPost=false
 }
 world.structures.recordOn=sound.enabled
 world.atPier=t.id==='bridge'&&!t.room&&!t.rest&&(!player.active||player.active==='journal')&&
  (t.mode==='walk'||Math.abs(t.pos-1)<.23)
 // Static reduced-motion views need no new frame. Continue stepping sound,
 // movement, input and loading. All games still draw their actionable cues.
 const idle=reduced&&!overlay.open&&!t.motion
 hud.title(reduced)
 const pose=idle?[...cam.eye,...cam.target,cam.fov,cam.day,cam.mist,world.room,world.restored].join('/'):''
 if(!idle||redraw||world.dirty||pose!==lastPose){
  const view=dawn&&!reduced?{...cam,day:cam.day+(1-cam.day)*dawn}:cam
  world.draw(view,menu||player.suspended?0:dt,reduced)
 }
 lastPose=pose
 if(world.map.moving)world.map.draw(world.render,dt)
 hud.update()
 t.aimUpdate?.()
 listen(dt,cam.eye[0],cam.eye[2],cam.day,menu?0:t.speed)
 redraw=false
}
function listen(dt:number,x:number,z:number,day:number,moving:number){
 sound.step(dt,{x,z,day,rain:world.rain,moving,place:t.id,indoors:world.indoors,mill:player.state.mill,playing:player.active||''})
}
function fallback(){
 ready=false
 binding?.end()
 t?.cancelWait()
 release()
 if(reading.playing)reading.close()
 if(overlay.open&&!reading.open)close(false)
 t?.clearTable()
 sound.suspend(true)
 delete document.documentElement.dataset.ready
 showFallback()
}
soundUI()
document.addEventListener('click',ev=>{
 const target=ev.target as Element
 if(ev.defaultPrevented||reading.open)return
 if(target===overlay.root&&overlay.kind!=='play'&&overlay.kind!=='furnishing'&&overlay.kind!=='hollow'){close();return}
 const a=target.closest<HTMLElement>('[data-do]')
 if(a&&a.getAttribute('aria-disabled')!=='true'){
  // WebKit can leave the body focused after a pointer click. Save the
  // actual opener before an overlay makes the valley inert.
  if(a.closest('#world')&&a instanceof HTMLButtonElement&&document.activeElement!==a)focus(a)
  ev.preventDefault();action(a.dataset.do!)
 }
})
document.addEventListener('keydown',e=>{
 if(!overlay.open||reading.open||e.defaultPrevented||player.active||e.metaKey||e.altKey||e.ctrlKey)return
 if(!e.repeat&&((overlay.kind==='atlas'&&e.code==='KeyM')||(overlay.kind==='settings'&&e.code==='KeyH')||(overlay.kind==='satchel'&&e.code==='KeyI')||(overlay.kind==='nearby'&&e.code==='KeyR'))){e.preventDefault();close();return}
 if(overlay.kind==='atlas'&&!overlay.root.classList.contains('expanded')&&['ArrowDown','ArrowUp','ArrowRight','ArrowLeft'].includes(e.key)){
  e.preventDefault()
  const nodes=Array.from(overlay.root.querySelectorAll<HTMLElement>('.map-index [data-link]'))
  const i=nodes.indexOf(document.activeElement as HTMLElement)
  const d=e.key==='ArrowDown'||e.key==='ArrowRight'?1:-1
  const next=i===-1?nodes.find(b=>b.hasAttribute('aria-current')):nodes[(i+nodes.length+d)%nodes.length]
  next?.focus();return
 }
 if(returnSpace(e)&&overlay.kind!=='hollow'||e.key==='Escape'){
  e.preventDefault()
  if(!e.repeat)close()
 }
})
document.addEventListener('visibilitychange',suspend)
async function init(){
 try{
  progress('script')
  const {Valley}=await import('./world/valley')
  world=new Valley(canvas)
  progress('renderer')
  world.stones.onStrike=i=>sound.cue('skip',i)
  world.rise.onStrike=landing=>sound.cue('rise',landing?1:0)
  world.bird.onReply=delay=>{if(t.rest==='river'||binding?.page==='timeline')sound.cue('answer',delay)}
  let initialized=false,lost=false
  const resume=()=>{
   if(!initialized||lost)return
   const loading=el('loading')
   const wasFocused=loading.contains(document.activeElement)
   if(loading.classList.contains('unavailable'))reveal(true)
   if(!reading.open&&!overlay.open)el('world').inert=false
   el('world').dataset.status='ready';document.documentElement.dataset.ready='true'
   ready=true;redraw=true;last=0
   if(reading.open&&!reading.playing)reading.display()
   if(wasFocused&&!overlay.open)focus(canvas)
   suspend()
  }
  canvas.addEventListener('webglcontextlost',e=>{
   e.preventDefault();lost=true;fallback()
   world.releaseTargets()
  })
  canvas.addEventListener('webglcontextrestored',()=>{
   lost=false
   world.render.info.autoReset=false
   world.quality.inspect(world.render)
   world.setQuality(world.quality.mode)
   resume()
  })
  const initial=query.get('place'),chapter=query.get('tour'),page=reading.chapter
  const doorway=firstDoor&&!page&&validPlace(initial)&&isHouse(initial)&&plans[initial].inside&&
    (initial!=='tree'||player.state.shrine)?initial:undefined
  await world.start(page==='workbench'?'mill':page?study(page).house:doorway,progress)
  t=new Travel(world,notify,()=>{
   sound.cue('close')
   el('report').textContent='Outside '+places[t.id].title+'. Turn around to see the door again.'
  })
  t.reduced=reduced
  binding=new Binding(t,(name,amount)=>sound.cue(name,amount),suspend)
  hud=new HUD(t);world.apply(player.state)
  t.life=new Living(t,hud,overlay,{
   guide,plant(){carryingSeeds=true;void openPlay('garden')},greet(){void openPlay('cat')},
   open(kind,label){
    t.cancelWait();release()
    overlay.show(kind,label)
    suspend();redraw=true
    return overlay.root
   },
   close:()=>close(),notify,release:()=>release(),
   sound(value){
    if(value!==undefined&&sound.enabled!==value){
     void sound.toggle().then(soundUI);soundUI()
    }
    return sound.enabled
   },
   audio:()=>sound.context,cue:(key,n)=>sound.cue(key,n),timing:player.timing,
   redraw(){redraw=true}
  })
  syncPacket(player.state)
  world.resize()
  release=controls(t,action,()=>!ready||overlay.open,()=>{if(ready&&sound.enabled)void sound.unlock()},notify,hud)
  if(validPlace(initial))t.warp(initial)
  else if(validPlace(chapter)&&stops.includes(chapter)){
   t.pos=stops.indexOf(chapter)
   t.resume()
  }
  // A visitor following the film can start on the inside of the sill.
  // Use the same arrival and cancellation as an ordinary visit. A delayed
  // interior leaves the approach visible and can be cancelled with Escape.
  if(doorway&&!overlay.open&&!lost){
   if(world.structures.inside.has(doorway))await t.enter(doorway,'door')
   else{
    t.motion=undefined
    void t.enter(doorway,'door')
   }
  }
  progress('controls')
  initialized=true
  resume()
  render(performance.now())
  if(firstActivity&&validPlace(initial))void visitActivity(initial)
  if(import.meta.env.DEV||query.has('review')){
   Object.assign(window,{brook:{get travel(){return t},world,hud,player,sound,overlay,binding}})
  }
  addEventListener('resize',()=>{world.resize();redraw=true;t.reframe()})
  media.addEventListener('change',()=>{if(!read('willow.motion'))setMotion(media.matches)})
 }catch(e){console.warn('The valley renderer is unavailable.',e);fallback()}
}
export const started=init()
