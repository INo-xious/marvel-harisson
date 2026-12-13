import {type Pair,clamp,ledgePath,distance,fallPortal,inFalls,onLedge,smooth,underLedge} from '../geo'
import {btn} from '../ui/destinations'
import {tap} from '../rooms/fittings'
import {chimes,chimeAt} from './cavern'
import {falls} from './falls'
import type {Living} from './village'

const melody=[1,2,0]
const note=[392,523.25,659.25]
const bank=inFalls(.928,.311,2.61)
const end=inFalls(0,1.48,-2.67)

/** Only the brass wheel is reachable from shore. Both directions use
 * the outdoor pathfinder. The workshop has no connection to this walk. */
export class Sluice{
 private model?:ReturnType<typeof falls>
 private fraction=0
 private opening=false
 private score=0
 private calling=-1
 private count=0
 private ringing=[0,0,0]
 private visited=false
 private get t(){return this.host.t}
 constructor(private host:Living){
  const spindle=inFalls(1.67,1.612,1.185)
  host.prop({floor:'outside',id:'sluice',label:()=>this.opening?'Close the sluice':'Turn the brass wheel',
   center:spindle,size:[.827,.852,.815],pin:false,reach:4.2,
   enabled:()=>this.near&&!this.busy&&!this.crossing,act:()=>this.turn()})
  chimes.forEach((name,i)=>{
   const center=inFalls(...chimeAt(i))
   host.prop({floor:'outside',id:'echo-'+i,label:'Ring '+name.toLowerCase(),pin:false,
    center,size:[.489,1.019,.501],reach:4.1,enabled:()=>this.listening,act:()=>this.play(i)})
  })
 }
 private get local(){
  const [x,,z]=this.t.current.eye
  return underLedge(x,z)
 }
 get near(){
  const t=this.t
  if(t.room||t.rest||t.boat||t.mode!=='walk')return false
  const [x,z]=this.local
  return this.crossing||x>-.4&&z>.26&&Math.hypot(x-1.67,z-1.18)<3.065
 }
 get busy(){return this.fraction>0&&this.fraction<1}
 get crossing(){
  if(!this.opening)return false
  const [x,z]=this.local
  return z<2.32&&onLedge(x,z,-.048)
 }
 get listening(){return this.crossing&&this.local[1]<-1.59&&this.t.paths.fallsOpen}
 get state(){
  if(!this.near)return ''
  if(this.listening)return 'pool'+this.score+'/'+this.calling
  if(this.crossing)return 'path'
  return this.busy?'turning':this.opening?'open':'bank'
 }
 panel():[string,string,string?]{
  if(this.listening){
   const exit=btn('out-grotto','To the bank')
   const names=chimes.map((n,i)=>btn('echo-'+i,n)).join('')
   const learned=this.host.has('rain-chime')
   const playing=this.calling>=0
   const line=playing?'Listen · '+chimes[melody[this.calling]]:learned?
     'Your rain chime is in the satchel.':'Echo the pool · '+melody.map((n,i)=>i<this.score?'✓':chimes[n]).join('  ')
   return ['The echo pool',names+btn('echo-call','Listen')+exit,line]
  }
  if(this.crossing)return ['The stone passage',btn('enter-grotto','Follow the lights')+btn('out-grotto','To the bank')]
  if(this.busy)return ['','']
  if(this.opening)return ['Upper brook',btn('enter-grotto','Walk through')+btn('sluice','Close the sluice')]
  return ['Upper brook',btn('sluice','Turn the brass wheel')]
 }
 private turn(){
  if(this.busy||!this.near||this.crossing)return
  const t=this.t
  t.reset()
  this.opening=!this.opening
  if(this.opening)t.faceObject(inFalls(innerWidth<innerHeight?.02:.354,1.758,-.372),innerWidth<innerHeight?83:66)
  t.paths.fallsOpen=false
  this.host.io.cue('open')
  this.host.io.cue('splash')
  const ctx=this.host.audio()
  for(let i=0;i<(this.host.still?1:8);i++)tap(ctx,157+17*(i%2),.133,.038,.127*i)
  this.tick(.001)
  this.host.redraw()
 }
 act(key:string){
  if(key==='follow-river'&&(this.host.has('paper-crane')||this.host.has('river-post'))&&this.t.canMove){
   this.t.click(bank[0],bank[2])
   return true
  }
  if(key==='enter-grotto'||key==='out-grotto'){
   if(this.t.paths.fallsOpen&&this.near){
    const inward=key==='enter-grotto'
    const [x,,z]=this.t.current.eye
    const path:Pair[]=[]
    let a=x,b=z
    const via=(u:number,v:number)=>{
     if(distance(a,b,u,v)<.06)return
     const segment=this.t.paths.route(a,b,u,v)
     if(!segment.length)return
     path.push(...segment)
     ;[a,b]=segment.at(-1)!
    }
    const order=[2.57,1.83,.97,.149,-1.217]
    for(const v of (inward?order:order.reverse())){
     if(inward?v>=this.local[1]:v<=this.local[1])continue
     const [u,,w]=inFalls(ledgePath(v),0,v)
     via(u,w)
    }
    const narrow=innerWidth<innerHeight*.72
    const dest=inward?narrow?inFalls(0,1.48,-1.877):end:bank
    via(dest[0],dest[2])
    this.t.follow(path,inward?inFalls(0,2.693,-4.61):inFalls(1.191,1.17,5.387),inward?narrow?-.34:-.202:-.16)
   }
   return true
  }
  if(key==='echo-call'){
   if(this.near&&this.listening)this.call()
   return true
  }
  return false
 }
 private call(){
  this.score=0;this.count=0;this.calling=-1
  if(!this.host.still){this.calling=0;this.strike(melody[0])}
  else melody.forEach((i,j)=>tap(this.host.audio(),note[i],.98,.052,j*.47))
  this.host.redraw()
 }
 private strike(i:number){
  this.ringing[i]=1
  const audio=this.host.audio()
  tap(audio,note[i],1.12,.064)
  tap(audio,note[i]*2.01,.75,.023,.009)
  this.host.redraw()
 }
 private play(i:number){
  this.calling=-1
  this.strike(i)
  if(this.host.has('rain-chime'))return
  if(i===melody[this.score])this.score++
  else{
   this.score=i===melody[0]?1:0
   if(!this.score)this.host.notify('Start with the green crystal in the middle.')
  }
  if(this.score===3){
   this.host.collect('rain-chime','Rain chime','A drop of the echo pool, held in brass. Ring it here to call the rain or clear the sky.')
   this.host.redraw()
  }
 }
 tick(dt:number){
  const t=this.t
  if(!this.model&&t.current.eye[0]<-7.5)this.model=falls(this.host.world)
  if(!this.model)return
  const m=this.model
  m.group.visible=!t.room&&t.current.eye[0]<-3.6
  if(!m.group.visible||!this.near&&distance(t.current.eye[0],t.current.eye[2],fallPortal.x,fallPortal.z)>12){
   if(this.opening&&!t.route.length)this.opening=false
  }
  const goal=this.opening?1:0
  if(this.fraction!==goal||m.split.value!==goal||!m.group.userData.ready){
   this.fraction=this.host.still?goal:clamp(this.fraction+dt*(this.opening?.455:-.608))
   const f=smooth(0,1,this.fraction)
   m.set(f)
   m.group.userData.ready=true
   if(this.fraction===goal){
    t.paths.fallsOpen=this.opening
    this.host.redraw()
   }
  }
  if(!this.near||!this.listening){
   if(!this.visited)return
   this.ringing.fill(0)
   for(const f of m.vault.chimes){f.flash.visible=false;f.g.rotation.z=0}
   this.calling=-1;this.visited=false;this.score=0
   return
  }
  if(!this.visited){
   this.visited=true
   if(!this.host.has('rain-chime'))this.call()
  }
  if(this.calling>=0){
   this.count+=dt
   if(this.count>.658||this.host.still){
    this.count=0
    if(++this.calling>=melody.length||this.host.still)this.calling=-1
    else this.strike(melody[this.calling])
    this.host.redraw()
   }
  }
  for(const [i,f] of m.vault.chimes.entries()){
   const q=this.ringing[i]=Math.max(0,this.ringing[i]-dt*1.65)
   f.g.rotation.z=this.host.still?0:.31*q*q*Math.sin(21*(1-q))
   f.flash.visible=q>.32
   f.notch.visible=i<this.score||this.host.has('rain-chime')
  }
 }
}
