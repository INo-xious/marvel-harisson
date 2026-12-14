import {type Pair,clamp,ledgePath,distance,fallPortal,inFalls,onLedge,smooth,underLedge} from '../geo'
import {btn} from '../ui/destinations'
import {tap} from '../rooms/fittings'
import {chimes,chimeAt} from './cavern'
import type {Valley} from '../world/valley'
import {MoonPass} from './moonpass'
import type {Living} from './village'

const melody=[1,2,0]
const answer=[2,0,1]
const passage='willow.mooncap.entry.1'
const note=[392,523.25,659.25]
const bank=inFalls(.928,.311,2.61)
const end=inFalls(0,1.48,-2.67)

/** Only the brass wheel is reachable from shore. Both directions use
 * the outdoor pathfinder. The workshop has no connection to this walk. */
export class Sluice{
 private building?:ReturnType<Valley['buildFalls']>
 private model?:ReturnType<Sluice['prepare']>
 private fraction=0
 private opening=false
 private score=0
 private calling=-1
 private count=0
 private ringing=[0,0,0]
 private visited=false
 private challenge=false
 private lifted=false
 private gap=0
 private get tune(){return this.challenge?answer:melody}
 get sealed(){return !this.lifted}
 visit?:MoonPass
 private get t(){return this.host.t}
 constructor(private host:Living){
  try{this.lifted=host.has('rain-chime')&&localStorage.getItem(passage)==='open'}catch{}
  if(this.lifted)this.gap=1
  const spindle=inFalls(1.67,1.612,1.185)
  host.prop({floor:'outside',id:'sluice',label:()=>this.opening?'Close the sluice':'Turn the brass wheel',
   center:spindle,size:[.827,.852,.815],pin:false,reach:4.2,
   enabled:()=>this.near&&!this.busy&&!this.crossing,act:()=>this.turn()})
  chimes.forEach((name,i)=>{
   const center=inFalls(...chimeAt(i))
   host.prop({floor:'outside',id:'echo-'+i,label:'Ring '+name.toLowerCase(),pin:false,
    center,size:[.489,1.019,.501],reach:4.1,enabled:()=>this.listening&&!this.lifted,act:()=>this.play(i)})
  })
  host.prop({floor:'outside',id:'rain-answer',label:'Ring the rain chime',pin:false,center:inFalls(0,2.146,-4.718),size:[.72,.393,.216],reach:4.2,enabled:()=>this.listening&&this.sealed&&host.has('rain-chime'),act:()=>this.challengeWall()})
  host.prop({floor:'outside',id:'into-hollow',label:'Enter Mooncap Hollow',pin:false,center:inFalls(0,2.467,-5.1),size:[1.17,1.986,.238],reach:4.8,enabled:()=>this.listening&&this.gap===1,act:()=>this.enter()})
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
  return z<2.32&&onLedge(x,z,-.048,this.t.paths.hollowOpen)
 }
 get listening(){return this.crossing&&this.local[1]<-1.59&&this.t.paths.fallsOpen}
 get state(){
  if(!this.near)return ''
  if(this.listening)return 'pool'+this.score+'/'+this.calling+'/'+this.challenge+'/'+this.lifted+'/'+(this.gap===1)
  if(this.crossing)return 'path'
  return this.busy?'turning':this.opening?'open':'bank'
 }
 panel():[string,string,string?]{
  if(this.listening){
   const exit=btn('out-grotto','To the bank')
   const names=chimes.map((n,i)=>btn('echo-'+i,n)).join('')
   const learned=this.host.has('rain-chime')
   if(this.lifted)return this.gap<1?['','', 'The roots are moving.']:['The echo pool',btn('into-hollow','Enter Mooncap Hollow')+exit]
   if(learned&&!this.challenge)return ['The echo pool',btn('rain-answer','Ring the rain chime')+exit,'A note comes from behind the roots.']
   const line=this.calling>=0?'Listen · '+chimes[this.tune[this.calling]]:
    (this.challenge?'Answer the chime · ':'Echo the pool · ')+this.tune.map((n,i)=>i<this.score?'✓':chimes[n]).join('  ')
   return ['The echo pool',names+btn('echo-call',this.challenge?'Ring again':'Listen')+exit,line]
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
 private challengeWall(){
  if(this.lifted||!this.listening||!this.host.has('rain-chime'))return
  this.challenge=true
  this.host.io.cue('chime',2)
  this.call()
 }
 private enter(){
  if(this.gap!==1||this.visit||!this.listening)return
  const [,v]=this.local
  const path:Pair[]=[]
  for(const depth of [-2.88,-3.667,-4.58]){
   if(v<depth)continue
   const [x,,z]=inFalls(0,1.48,depth)
   path.push([x,z])
  }
  this.t.follow(path,inFalls(0,2.61,-6.3),-.116)
 }
 private call(){
  this.score=0;this.count=0;this.calling=-1
  if(!this.host.still){this.calling=0;this.strike(this.tune[0])}
  else this.tune.forEach((i,j)=>tap(this.host.audio(),note[i],.98,.052,j*.47))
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
  if(this.lifted||this.host.has('rain-chime')&&!this.challenge)return
  if(i===this.tune[this.score])this.score++
  else{
   this.score=i===this.tune[0]?1:0
   if(!this.score)this.host.notify(this.challenge?'Start with the amber crystal on the right.':'Start with the green crystal in the middle.')
  }
  if(this.score===3){
   if(this.challenge){
    this.lifted=true
    try{localStorage.setItem(passage,'open')}catch{}
    this.t.reset()
    this.t.faceObject(inFalls(0,2.552,-4.76),innerWidth<innerHeight?83:64)
    this.host.io.cue('open')
    const audio=this.host.audio()
    for(let j=0;j<(this.host.still?1:12);j++)tap(audio,72+23*Math.sin(28*j),.248,.042,.157*j)
   }else this.host.collect('rain-chime','Rain chime','A drop of the echo pool, held in brass. Ring it by the roots under the falls. Outside, it can call the rain or clear the sky.')
   this.host.redraw()
  }
 }
 // Prepare on approach, off scene. A direct visit to the river still
 // needs the complete cascade, gates and path on the very first frame.
 private prepare(immediate:boolean){
  const work=this.building??=this.host.world.buildFalls()
  const until=performance.now()+2.35
  do{
   const step=work.next()
   if(step.done){
    this.building=undefined
    return step.value
   }
   if(step.value&&!immediate)this.host.world.primeRiver(step.value)
  }while(immediate||performance.now()<until)
 }
 tick(dt:number){
  const t=this.t,x=t.current.eye[0]
  const approaching=x < -3.6,atRiver=x < -7.5
  if(!this.model&&approaching&&!t.room)this.model=this.prepare(atRiver)
  const m=this.model
  if(!m)return
  if(!m.group.parent){
   if(!atRiver)return
   this.host.world.scene.add(m.group)
  }
  if(this.lifted&&this.gap<1){
   this.gap=this.host.still?1:clamp(this.gap+dt*.38)
   if(this.gap===1){this.host.io.cue('bell',3);this.host.redraw()}
  }
  t.paths.hollowOpen=this.gap===1
  const move=smooth(0,.797,this.gap)
  m.vault.rack.position.y=.679*move
  m.vault.rack.visible=move<1
  m.vault.gate(this.gap,this.challenge||this.lifted)
  for(const [i,{g,x,y}] of m.vault.chimes.entries()){
   g.position.x=x+move*(i-1)*.441
   g.position.y=y+move*(i===1?1.263:.828)
  }
  if(!this.visit&&this.listening&&this.gap===1&&this.local[1]<-4.246){
   this.t.reset()
   this.visit=new MoonPass(this.host)
  }
  m.group.visible=!t.room&&approaching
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
   this.calling=-1;this.visited=false;this.score=0;this.challenge=false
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
    if(++this.calling>=this.tune.length||this.host.still)this.calling=-1
    else this.strike(this.tune[this.calling])
    this.host.redraw()
   }
  }
  for(const [i,f] of m.vault.chimes.entries()){
   const q=this.ringing[i]=Math.max(0,this.ringing[i]-dt*1.65)
   f.g.rotation.z=this.host.still?0:.31*q*q*Math.sin(21*(1-q))
   f.flash.visible=q>.32
   f.notch.visible=this.gap<.45&&(i<this.score||!this.challenge&&this.host.has('rain-chime'))
  }
 }
}
