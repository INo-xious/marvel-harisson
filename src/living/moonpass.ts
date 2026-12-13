import type {Living} from './village'
import {inFalls,mix,smooth,type Vec} from '../geo'
import './moonpass.css'

export type Journey={
 frame(dt:number,walk?:{arrival:boolean,progress:number}):void
 dispose():void
}
const between=(a:Vec,b:Vec,q:number):Vec=>[mix(a[0],b[0],q),mix(a[1],b[1],q),mix(a[2],b[2],q)]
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
   // The two scenes meet in the unlit part of the tunnel. Keep the
   // direction of travel and focal length continuous across that cut.
   const shade=smooth(.55,1.231,this.end)*(1-smooth(1.297,2.033,this.end))
   this.veil.style.opacity=String(shade)
   this.ui.style.opacity=String(1-smooth(0,.27,this.end))
   if(this.end<1.26)this.visit?.frame(dt,{arrival:false,progress:smooth(0,1.34,this.end)})
   else{
    if(this.visit){this.visit.dispose();this.visit=undefined;this.outside()}
    const p=smooth(1.26,2.894,this.end)
    const eye=between(inFalls(0,3.029,-5.436),t.current.eye,p)
    const target=between(inFalls(0,2.843,-2.379),t.current.target,p)
    eye[1]+=.017*Math.sin(p*13)*Math.sin(p*Math.PI)
    world.draw({...t.current,eye,target},dt,this.still)
    if(p>=1)this.host.close()
   }
   return
  }
  if(this.done){this.visit?.frame(dt);return}
  const f=this.still?1:smooth(.55,1.23,this.start)
  if(f<1){
   this.veil.style.opacity=String(f)
   const lens=t.current,p=smooth(0,1.372,this.start)
   const eye=between(lens.eye,inFalls(0,2.973,-5.43),p)
   eye[1]+=.016*Math.sin(p*9.42)*Math.sin(p*Math.PI)
   const target=between(lens.target,inFalls(0,2.722,-7.416),smooth(0,.86,this.start))
   world.draw({...lens,eye,target},dt)
  }
  if(!this.loaded&&(this.still||this.start>.417))void this.load()
  if(f<1)return
  if(!this.visit){this.veil.style.opacity='1';return}
  if(this.end===0)this.report(1)
  this.end+=dt
  const reveal=this.still?1:smooth(.373,1.309,this.end)
  const arrival=this.still?1:smooth(.896,3.382,this.end)
  this.visit.frame(0,{arrival:true,progress:arrival})
  this.veil.style.opacity=String(1-reveal)
  this.ui.style.opacity=String(smooth(.74,1,arrival))
  if(arrival>=1){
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
