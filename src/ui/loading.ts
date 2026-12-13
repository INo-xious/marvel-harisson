import {el} from './dom'

// The two opening models report actual bytes. Count ground, controls and
// the first painted frame separately, without waiting for optional rooms.
export type Scenery='bridge'|'cottage'|'terrain'|'brook'|'trees'|'meadow'
type Stage=Scenery|'script'|'renderer'|'controls'|'frame'
const weights:Record<Stage,number>={script:6,renderer:10,bridge:20,cottage:36,terrain:4,brook:4,trees:5,meadow:5,controls:4,frame:6}
const completed=new Map<Stage,number>()
let cancel:(()=>void)|undefined
let counting=0
export let dawn=0

// Let the compositor carry the moth and silk on the same curve even during
// model parsing. The printed number follows the silk, including on a warm hit.
function count(bar:HTMLElement){
 const silk=bar.querySelector<HTMLElement>('.silk')!
 const text=bar.querySelector('.load-caption span:last-child')!
 const tick=()=>{
  counting=0
  if(!bar.isConnected||bar.parentElement?.hidden)return
  const target=Number(bar.getAttribute('aria-valuenow'))
  const transform=getComputedStyle(silk).transform
  const fraction=transform==='none'?target/100:new DOMMatrixReadOnly(transform).a
  const value=Math.min(target,Math.round(fraction*100))
  if(text.textContent!==value+'%')text.textContent=value+'%'
  if(value===100)bar.querySelector('.load-caption span')!.textContent='Ready'
  else if(value<target)counting=requestAnimationFrame(tick)
 }
 counting=requestAnimationFrame(tick)
}

export function progress(stage:Stage,fraction=1){
 const root=el('loading')
 const bar=root.querySelector<HTMLElement>('.crossing')
 if(!bar||root.hidden||fraction<=(completed.get(stage)??0))return
 completed.set(stage,fraction)
 let value=0
 for(const [task,amount] of completed)value+=weights[task]*amount
 const percent=Math.floor(value)
 const finished=(name:Stage)=>completed.get(name)===1
 let message='Loading the village'
 if(['renderer','terrain','trees','meadow','brook'].every(k=>finished(k as Stage))){
  if(!finished('bridge'))message='Loading Lantern Bridge'
  else if(!finished('cottage'))message='Loading the cottage'
  else message='Opening the village'
 }
 if(bar.getAttribute('aria-valuenow')!==String(percent))bar.setAttribute('aria-valuenow',String(percent))
 root.style.setProperty('--flight',String(value/100))
 const caption=bar.querySelector('.load-caption span')!
 if(caption.textContent!==message)caption.textContent=message
 if(!counting)count(bar)
}

// Both the lettering and the guide are already present on the path. Use
// the real title for the whole move, with the old position as its first frame.
// Follow the projected centre of the flying mesh as the two views dissolve.
type Guide=()=>{x:number,y:number}
export function reveal(immediate:boolean,project?:Guide){
 const root=el('loading')
 if(root.hidden)return
 progress('frame')
 const welcome=el('welcome'),world=el('world')
 const done=()=>{
  const counter=root.querySelector('.load-caption span:last-child')
  if(counter){counter.textContent='100%';counter.previousElementSibling!.textContent='Ready'}
  root.hidden=true
  root.removeAttribute('aria-hidden')
  root.className=''
  cancelReveal()
 }
 if(immediate||root.classList.contains('unavailable')||world.inert||!root.animate){
  done()
  return
 }
 root.setAttribute('aria-hidden','true')
 const enter=!!project&&!welcome.hidden
 const length=enter?1940:900
 const moving:Animation[]=[]
 const events=new AbortController()
 let frame=0
 const moth=root.querySelector<HTMLElement>('.silkmoth')!
 const dissolve=root.animate([
  {opacity:1,offset:0},
  {opacity:1,offset:enter?.255:.35,easing:'cubic-bezier(.42,0,.34,1)'},
  {opacity:0,offset:enter?.91:1},
  {opacity:0,offset:1}
 ],{duration:length,fill:'both'})
 moving.push(dissolve)
 if(enter){
  const source=root.querySelector('.village-mark')!.getBoundingClientRect()
  const title=welcome.querySelector('h1')!
  const target=title.getBoundingClientRect()
  const dx=source.left-target.left+(source.width-target.width)/2
  const dy=source.top-target.top+(source.height-target.height)/2
  const from='translate3d('+dx+'px,'+dy+'px,0) scale('+source.width/target.width+')'
  world.dataset.dawn=''
  moving.push(title.animate([
   {transform:from,offset:0},
   {transform:from,offset:.255,easing:'cubic-bezier(.44,0,.19,1)'},
   {transform:'none',offset:.89}
  ],{duration:length,fill:'both'}))
  const choices=welcome.querySelector('.title-list')!
  moving.push(choices.animate([{opacity:0},{opacity:0,offset:.58},{opacity:1}],
    {duration:length,fill:'both',easing:'ease-in-out'}))
  const line=root.querySelector('.thread')!.getBoundingClientRect()
  const fade={duration:435,delay:420,easing:'ease-in-out',fill:'both' as const}
  for(const selector of ['.silk','.load-caption']){
   moving.push(root.querySelector(selector)!.animate([{opacity:1},{opacity:0}],fade))
  }
  root.className='leaving'
  const smooth=(x:number)=>{
   const u=Math.min(1,Math.max(0,x))
   return u*u*(3-2*u)
  }
  const follow=()=>{
   const t=Number(dissolve.currentTime||0)/length
   const wing=project()
   const lift=smooth((t-.26)/.39)
   const arc=Math.sin(lift*Math.PI)
   const x=lift*(wing.x-line.right)+arc*Math.min(54,line.width*.15)
   const y=lift*(wing.y-line.top+12)-arc*line.top*.106
   moth.style.translate=x+'px '+y+'px'
   moth.style.rotate=(-24*arc)+'deg'
   moth.style.scale=String(1+lift*.38)
   // Warm the actual trees, lamps, mist and water together. The visitor's
   // saved time and weather never change during the opening.
   dawn=.89*(1-smooth((t-.33)/.645))
   frame=requestAnimationFrame(follow)
  }
  follow()
 }
 cancel=()=>{
  cancelAnimationFrame(frame)
  events.abort()
  dawn=0
  delete world.dataset.dawn
  for(const motion of moving)motion.cancel()
  moth.style.removeProperty('translate')
  moth.style.removeProperty('rotate')
  moth.style.removeProperty('scale')
 }
 // An early visitor can start walking straight away. Settle the title
 // before the gold leaf picks up its real position on the first gesture.
 for(const event of ['pointerdown','keydown','wheel','resize','pagehide']){
  window.addEventListener(event,done,{signal:events.signal,capture:true,passive:true})
 }
 document.addEventListener('visibilitychange',done,{signal:events.signal})
 dissolve.onfinish=done
}
export function cancelReveal(){
 cancelAnimationFrame(counting)
 counting=0
 cancel?.()
 cancel=undefined
 el('loading').removeAttribute('aria-hidden')
}
