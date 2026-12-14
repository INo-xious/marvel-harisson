import type {Group} from 'three'
import type {Painter} from '../world/shade'
import {P} from '../world/mesh'
import {glyph} from '../ui/glyphs'
import {fireflyBench} from '../world/firefly-bench'
import {FireflyDrive,arc,reach} from './firefly-drive'
import {hands} from './hud'
import {find,focus,type Session,type PlayContext} from './context'
import './workshop.css'

const scoreKey='willow.wren.best'
const best=()=>{try{const n=Number(localStorage.getItem(scoreKey));if(Number.isSafeInteger(n)&&n>=3)return n}catch{}return Infinity}

// Installed with the room. The handles, bird, joints and current position
// on the track belong to the table and survive standing up to look around.
export function installBench(art:Painter,room:Group,owns?:(id:string)=>boolean){
 const game=new FireflyDrive()
 const item='glassfin-goggles'
 game.fetching=!owns?.(item)
 const bench=fireflyBench(room,art,game)
 let record=best()
 return function play(ctx:PlayContext):Session{
  const view=ctx.views!()!.open(ctx)
  const {stage,signal}=ctx
  const {top,line,actions}=hands(ctx,'The clockwork wren',
   '<button data-slow type="button">Slow flight</button>')
  const slow=find(top,'[data-slow]')
  const touch=matchMedia('(pointer:coarse)').matches
  stage.classList.add('flight-bench')
  actions.innerHTML=`<button data-west type="button" aria-label="Claw left" aria-keyshortcuts="A ArrowLeft">${glyph('right')}</button>
   <button data-arm-play type="button" aria-keyshortcuts="Enter">Catch</button>
   <button data-east type="button" aria-label="Claw right" aria-keyshortcuts="D ArrowRight">${glyph('right')}</button>`
  const left=find(actions,'[data-west]'),right=find(actions,'[data-east]'),play=find(actions,'[data-arm-play]')
  const hit=document.createElement('button')
  hit.type='button';hit.dataset.armPiece='';hit.tabIndex=-1
  hit.setAttribute('aria-label','Catch this brass firefly')
  stage.append(hit)
  view.contact(hit,p=>bench.flies[Math.min(game.count,2)].getWorldPosition(p),.138)
  const keys=new Set<string>()
  let finger=0
  function clear(){keys.clear();finger=0;ctx.sound('servo',0)}
  const moves:Record<string,number>={ArrowLeft:1,KeyA:1,ArrowRight:-1,KeyD:-1}
  if(owns?.(item))game.fetching=false
  let delivered=false
  game.emit=what=>{
   if(what==='grip')ctx.sound('pluck',game.count)
   if(what==='miss')ctx.sound('dab')
   if(what==='land')ctx.sound('star',2+game.count*2)
   if(what==='sing'){
    record=Math.min(record,best(),game.attempts)
    try{localStorage.setItem(scoreKey,String(record))}catch{}
    ctx.collect?.('wren-feather','Clockwork feather','One enamel feather from the miller’s wren. A brass pin lets the barbs fold together in flight.')
    ctx.sound('bell',5)
   }
   if(what==='finish'){
    if(game.fetching){
     game.fetching=false
     delivered=true
     ctx.collect?.(item,'Glassfin goggles','The wren brought these from the workshop. They cut through the glare on the underground lake. Press G or tap the goggles while fishing.')
    }
    if(!game.still)ctx.sound('wing')
   }
  }
  game.motion(ctx.reduced())
  bench.update()
  function prompt(){
   const {phase:p,count,live,attempts}=game
   const end=p==='done'
   const direction=game.angle>game.turned?'left':'right'
   const lineText=({
    hunt:game.still?game.ready?'The claw is lined up. Catch the firefly.':'Move '+direction+' to line up with the light.':
     count===0?attempts===0?'Catch three brass fireflies to wake the wren.':'Line up with the light, then close the claw.':
     count===1?'One lamp lit. Two more to go.':'One more and she’ll fly.',
    aim:'',grab:'',carry:'',miss:'It slipped away.',light:count===3?'All three lamps are lit.':'',
    fly:game.fetching?game.flying<.45?'The wren spots something.':'She’s bringing you the goggles.':'The wren takes flight.',
    done:delivered?'Glassfin goggles for the underground lake.':attempts===3?'Three catches in three tries! A perfect flight.':'Three catches in '+attempts+' tries. Best flight in '+record+'.'
   })[p]
   if(lineText!==line.textContent)line.textContent=lineText
   if(stage.dataset.arm!==p||stage.dataset.armAttempts!==String(attempts)||stage.dataset.caught!==String(count)){
    stage.dataset.arm=p
    stage.dataset.armAttempts=String(attempts)
    stage.dataset.caught=String(count)
    play.textContent=end?'Fly again':'Catch'
    play.setAttribute('aria-disabled',String(!end&&!live))
    left.hidden=right.hidden=end
    left.setAttribute('aria-disabled',String(!live))
    right.setAttribute('aria-disabled',String(!live))
    hit.hidden=!live
   }
   const hint=end&&delivered?(attempts===3?'Three catches in three tries!':'Three catches in '+attempts+' tries.') :game.still?'':touch?'Tap a firefly or steer the claw':'A and D to steer  ·  Enter to catch'
   if(help.textContent!==hint)help.textContent=hint
   help.hidden=end?!delivered:!live||!!attempts||game.still
   slow.hidden=game.still||end
   const state=String(game.slow)
   if(slow.getAttribute('aria-pressed')!==state)slow.setAttribute('aria-pressed',state)
   stage.toggleAttribute('data-lined-up',game.ready)
  }
  const help=document.createElement('span')
  help.className='steer-hint'
  line.after(help)
  function grab(angle?:number){
   if(ctx.paused())return
   if(game.phase==='done')delivered=false
   game.catch(angle)
   bench.update()
   prompt()
  }
  slow.onclick=e=>{if(!ctx.paused()){game.slow=!game.slow;prompt();if(e.detail)focus(stage)}}
  hit.onpointerdown=e=>{
   if(e.button===0){e.preventDefault();grab(game.angle)}
  }
  hit.onclick=e=>{if(!e.detail)grab(game.angle)}
  play.onclick=()=>grab()
  function nudge(direction:number){
   if(ctx.paused())return
   game.steer(game.target+direction*(game.still?.127:.09))
   if(game.still){bench.update();prompt()}
  }
  for(const [button,d] of [[left,1],[right,-1]] as const){
   button.onpointerdown=e=>{
    if(e.button!==0||ctx.paused())return
    button.setPointerCapture(e.pointerId)
    finger=d;nudge(d)
   }
   button.onlostpointercapture=()=>{finger=0}
   button.onclick=e=>{if(!e.detail)nudge(d)}
  }
  document.addEventListener('keydown',e=>{
   if(ctx.paused()||e.altKey||e.ctrlKey||e.metaKey||e.defaultPrevented)return
   const d=moves[e.code]
   if(d){
    e.preventDefault()
    if(!keys.has(e.code)){focus(stage);keys.add(e.code);nudge(d)}
   }
   if(e.key==='Enter'&&!(e.target instanceof HTMLButtonElement)){
    e.preventDefault()
    if(!e.repeat)grab()
   }
  },{signal})
  document.addEventListener('keyup',e=>keys.delete(e.code),{signal})
  window.addEventListener('blur',clear,{signal})
  // Trace drags along the projected rail. This accounts for the bench
  // being seen obliquely and works in a narrow portrait view as well.
  const p=P()
  let drag:number|undefined
  function point(e:PointerEvent){
   const x=e.clientX/innerWidth*2-1,y=1-e.clientY/innerHeight*2
   let at=0,error=Infinity
   for(let i=-36;i<=36;i++){
    const a=i/36*arc
    p.set(reach*Math.cos(a),.294,reach*Math.sin(a)).applyMatrix4(bench.host.matrixWorld).project(view.camera)
    const d=Math.hypot((x-p.x)*innerWidth,(y-p.y)*innerHeight)
    if(d<error){at=a;error=d}
   }
   game.steer(at)
  }
  stage.addEventListener('pointerdown',e=>{
   if(ctx.paused()||!game.live||e.button!==0||(e.target as HTMLElement).closest('button'))return
   drag=e.pointerId;stage.setPointerCapture(drag);point(e)
  },{signal})
  stage.addEventListener('pointermove',e=>{if(drag===e.pointerId&&!ctx.paused())point(e)},{signal})
  stage.addEventListener('pointerup',e=>{if(drag===e.pointerId){drag=undefined;grab()}},{signal})
  stage.addEventListener('pointercancel',()=>drag=undefined,{signal})
  view.tick=dt=>{
   game.motion(ctx.reduced())
   let direction=finger
   for(const code of keys)direction+=moves[code]??0
   if(direction&&!game.still)game.steer(game.target+Math.sign(direction)*dt*(game.slow?.96:1.61))
   game.tick(dt)
   const change=bench.update()
   if(!game.still&&dt>0)ctx.sound('servo',Math.min(5,change/dt))
   prompt()
  }
  view.onExit(()=>{clear();game.emit=()=>{}})
  prompt()
  stage.tabIndex=-1
  focus(stage)
  return {pause:clear}
 }
}
