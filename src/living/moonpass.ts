import type {Living} from './village'
import {inFalls,smooth} from '../geo'
import './moonpass.css'

export type Journey={
 frame(dt:number):void
 dispose():void
}
export type Admission={
 host:Living
 mount:HTMLElement
 signal:AbortSignal
 progress:(value:number)=>void
 leave:()=>void
}

// Only the threshold lives in the valley bundle. The larger cavern and
// its GPU resources exist between crossing the seam and walking back out.
export class MoonPass{
 private root:HTMLElement
 private control=new AbortController()
 private veil:HTMLElement
 private bar:HTMLElement
 private ui:HTMLElement
 private visit?:Journey
 private start=0
 private end=0
 private progress=0
 private done=false
 private leaving=false
 private loaded=false
 private get still(){return this.host.still}
 constructor(private host:Living){
  const root=this.root=host.io.open('hollow','Mooncap Hollow')
  root.className='under-hill'
  root.dataset.passage='entering'
  root.innerHTML=`<div class="hollow-play" inert></div>
   <div class="blue-hour"><div class="seed-lights" aria-hidden="true"></div>
   <h1>Mooncap Hollow</h1></div>`
  this.ui=root.querySelector<HTMLElement>('.hollow-play')!
  this.veil=root.querySelector<HTMLElement>('.blue-hour')!
  const bar=this.bar=document.querySelector<HTMLElement>('#loading .crossing')!.cloneNode(true) as HTMLElement
  bar.querySelector('#gold-wing')!.id='moon-wing'
  bar.querySelector('use')!.setAttribute('href','#moon-wing')
  bar.setAttribute('aria-label','Entering Mooncap Hollow')
  bar.querySelector('.load-caption')!.remove()
  this.veil.append(bar)
  for(let i=0;i<41;i++){
   const light=document.createElement('i')
   light.style.cssText='left:'+((i*73.143)%101)+'%;top:'+((68+i*13.4)%97)+'%;animation-delay:'+(-i*.79)+'s;scale:'+(.5+.46*Math.sin(i*53.99))
   this.veil.firstElementChild!.append(light)
  }
  this.veil.style.opacity=this.still?'1':'0'
  bar.style.setProperty('--flight','0')
  this.report(.071)
  document.documentElement.classList.add('in-hollow')
  root.addEventListener('keydown',e=>{
   if(!e.defaultPrevented&&e.key==='Escape'&&!e.repeat&&!document.pointerLockElement){
    e.preventDefault()
    this.leave()
   }
  },{signal:this.control.signal})
  host.t.reset();host.gear.lower()
  host.io.cue('chime',3)
 }
 private report=(value:number)=>{
  if(this.control.signal.aborted)return
  this.progress=Math.max(this.progress,Math.round(value*100))
  this.bar.setAttribute('aria-valuenow',String(this.progress))
  this.bar.style.setProperty('--flight',String(this.progress/100))
 }
 private async load(){
  this.loaded=true
  const {signal}=this.control
  try{
   const module=await import('../hollow/index')
   if(signal.aborted)return
   this.report(.24)
   const visit=await module.openHollow({host:this.host,mount:this.ui,signal,
    progress:this.report,leave:this.leave})
   if(signal.aborted){visit.dispose();return}
   this.visit=visit
  }catch(error){
   if(signal.aborted)return
   console.warn('Mooncap Hollow could not open.',error)
   this.host.close()
   this.host.notify('The cave could not load. The passage is still open.')
  }
 }
 private leave=()=>{
  if(this.leaving)return
  if(!this.done||this.still){this.host.close();return}
  this.leaving=true
  this.ui.inert=true
  if(document.pointerLockElement)document.exitPointerLock()
  this.root.dataset.passage='return'
  this.veil.hidden=false
  this.end=0
 }
 private outside(){
  const {t}=this.host
  // Both the map and walk controls still belong to the echo pool.
  t.reset()
  t.current={...t.current,eye:inFalls(0,3.119,-3.31),target:inFalls(.083,2.431,-.514),fov:innerWidth<600?69:62}
  t.stateChanged=true
 }
 frame(dt:number){
  const {world,t}=this.host
  this.start+=dt
  if(this.leaving){
   this.end+=dt
   const q=smooth(0,.58,this.end)*(1-smooth(.68,1.33,this.end))
   this.veil.style.opacity=String(q)
   this.ui.style.opacity=String(1-smooth(0,.29,this.end))
   if(this.end<.617)this.visit?.frame(dt)
   else{
    if(this.visit){this.visit.dispose();this.visit=undefined;this.outside()}
    world.draw(t.current,dt,this.still)
    if(this.end>=1.332)this.host.close()
   }
   return
  }
  if(this.done){this.visit?.frame(dt);return}
  const f=this.still?1:smooth(0,.732,this.start)
  if(f<1){
   this.veil.style.opacity=String(f)
   const lens=t.current
   world.draw({...lens,fov:lens.fov-8*f,eye:inFalls(0,3.08,-4.27-.403*f),target:inFalls(0,2.827,-6.112)},dt)
  }
  if(!this.loaded&&(this.still||this.start>.213))void this.load()
  if(f<1)return
  if(!this.visit){this.veil.style.opacity='1';return}
  this.visit.frame(0)
  if(this.end===0)this.report(1)
  this.end+=dt
  const reveal=this.still?1:smooth(.58,1.985,this.end)
  this.veil.style.opacity=String(1-reveal)
  this.ui.style.opacity=String(smooth(.51,1,reveal))
  if(reveal>=1){
   this.done=true
   this.root.dataset.passage='inside'
   this.ui.inert=false
   this.veil.hidden=true
   this.root.focus({preventScroll:true})
  }
 }
 dispose(){
  this.control.abort()
  this.visit?.dispose()
  this.visit=undefined
  this.outside()
  this.host.world.dirty=true
  this.host.world.finish.clearCut()
  document.documentElement.classList.remove('in-hollow')
  delete this.root.dataset.passage
 }
}
