import {Group,Vector3} from 'three'
import {distance,mix,smooth,riverPost,type Pair} from '../geo'
import {P} from '../world/mesh'
import {brass,cedar,cream,dark,gilt,green,maple,teal,Timber,walnut} from '../rooms/timber'
import {btn} from '../ui/destinations'
import type {Living} from './village'

const {abs,sin,cos,PI}=Math
const red='#bd3825'
const {letter,post}=riverPost
const boatY=.257

function buoy(b:Timber,x:number,z:number,signal=false){
 b.pole(walnut,x,.049,z,.221,.124,10)
 b.pole(signal?red:teal,x,.134,z,.196,.069,10)
 b.pole(cream,x,.169,z,.198,.026,10)
 b.pole(brass,x,.198,z,.136,.049,10)
 b.pole(green,x,.337,z,.072,.318,8)
 b.pole(brass,x,.477,z,.107,.073,8)
 if(signal){
  b.pole(cedar,x,.961,z,.024,.993,8)
  b.rock(gilt,x,1.485,z,.056,.078,.056)
  b.face(P(x,1.427,z),P(x,1.206,z),P(x-.253,1.275,z+.211),null,red,'#ff9f33')
 }
}

function mailbox(b:Timber){
 b.at(post[0],0,post[1],PI/2,()=>{
  for(let j=0;j<4;j++){
   const x=(j-1.5)*.236
   b.box(j%2?maple:cedar,x,.132,0,.231,.094,.846)
   for(const s of [-1,1])b.pole(brass,x,.18,.329*s,.014,.009,6)
  }
  for(const s of [-1,1]){
   b.pole(walnut,.418*s,.006,0,.098,.866,8)
   b.pole(brass,.418*s,.344,0,.106,.044,8)
  }
  b.pole(green,0,.44,0,.093,.63,8)
  for(const y of [.24,.673])b.pole(brass,0,y,0,.143,.056)
  b.box(red,0,.958,0,.583,.51,.424)
  for(const y of [.731,1.172])b.box('#843528',0,y,0,.624,.069,.497)
  b.box(brass,0,1.067,.218,.421,.093,.023)
  b.box(dark,0,1.059,.235,.343,.052,.023)
  b.box(cream,0,.906,.218,.25,.132,.027)
  for(const s of [-1,1]){
   b.bar(red,P(0,.879,.234),P(s*.115,.964,.234),.012)
   b.box(green,s*.174,1.274,0,.439,.096,.603,[0,0,-s*.433])
   b.box(gilt,s*.174,1.274,.299,.439,.025,.021,[0,0,-s*.433])
  }
  b.pole(brass,0,1.389,0,.054,.119,8)
  b.rock(gilt,0,1.476,0,.074,.102,.074)
 })
}

// Mail travels on deck. In the last metre, carry the same letter from
// the boat into the slot in the riverside postbox.
export class RiverPost{
 readonly root=new Group()
 private envelope=new Group()
 private start=0
 private from=P()
 private to=P()
 private raised=new Group()
 private buoy=new Group()
 private shine=new Group()
 private paired=new Group()
 private get hostBoat(){return this.host.world.sail.boat}
 stage:'collect'|'arch'|'deliver'|'delivered'='collect'
 constructor(private host:Living){
  const w=host.world
  this.root.name='River post'
  this.root.add(this.envelope,this.raised,this.buoy,this.shine,this.paired)
  this.root.visible=false
  w.scene.add(this.root)
  const b=new Timber(),lights=new Timber()
  mailbox(b)
  for(const [x,z] of [[5.68,.078],[-3.81,-.182],[-9.746,-.484],[-14.283,-.179]]){
   for(const s of [-1,1]){
    const v=z+1.283*s
    buoy(b,x,v)
    lights.rock('#ffe5a1',x,.592,v,.106,.145,.106)
    b.pole(green,x,.73,v,.129,.062,8)
    b.rock(brass,x,.773,v,.098,.074,.099)
   }
  }
  b.done(host,this.paired,'Channel lights and the postbox','PLAIN',false)
  lights.done(host,this.paired,'Buoy lamps','GLOW',false)
  const flag=new Timber()
  flag.bar(brass,P(0,0,0),P(0,.452,0),.026)
  flag.box(red,.119,.387,0,.242,.147,.039)
  flag.done(host,this.raised,'Delivery flag','PLAIN',false)
  this.raised.position.set(post[0]+.08,1.027,post[1]+.312)
  const pickup=new Timber()
  buoy(pickup,0,0,true)
  pickup.done(host,this.buoy,'Letter buoy','PLAIN',false)
  this.buoy.position.set(letter[0],0,letter[1])
  const envelope=new Timber()
  envelope.box('#eac583',0,0,0,.594,.381,.047)
  for(const s of [-1,1]){
   const z=.03*s
   envelope.box(cream,0,0,.019*s,.568,.344,.016)
   for(const k of [-1,1]){
    envelope.bar('#bd8741',P(0,-.053,z),P(k*.272,.154,z),.011)
    envelope.bar('#cc9553',P(.075*k,.006,z),P(k*.266,-.165,z),.009)
   }
   envelope.stud(red,0,-.053,z,.071,.025,11)
   envelope.stud(gilt,0,-.053,z,.039,.033,8)
  }
  envelope.done(host,this.envelope,'Bound for Riverside','PLAIN',false)
  const halo=new Timber()
  for(let i=0;i<16;i++){
   const a=i*PI/8
   halo.rock('#ffc574',cos(a)*.86,0,sin(a)*.86,.028,.029,.029)
  }
  halo.done(host,this.shine,'Mooring lights','GLOW',false)
 }
 begin(){
  this.stage='collect';this.root.visible=true
  this.start=-10;this.tick()
 }
 close(){this.root.visible=false}
 panel(piloting:boolean):[string,string,string]{
  const [goal,action]=this.stage==='collect'?['Pick up the letter at the red flag.','Sail to flag']:
   this.stage==='arch'?['Take the letter under the bridge.','Follow buoys']:
   this.stage==='deliver'?['Find the red postbox upstream.','Sail to box']:
   ['The postmark is in your satchel.','Sail back']
  const next=piloting?'Take over':action
  return [this.stage==='delivered'?'Letter delivered':'River post',btn('sail-route',next)+btn('boat-turn','Turn around'),goal]
 }
 // A pilot follows waypoints using the very same helm and collision
 // checks as the keyboard. Any steer, drag or touch takes over immediately.
 route(x:number,z:number){
  const east=this.stage==='collect'||this.stage==='delivered'
  const path:Pair[]=[]
  const target:Pair=this.stage==='collect'?letter:this.stage==='delivered'?[5.974,.078]:[post[0]+.3,-.328]
  const side=Math.sign(z)
  if((east&&x<4.4)||(!east&&x>1.562)){
   // Boats already alongside a jetty post finish passing it on that
   // side before turning towards the centre of the channel.
   if(abs(z)>1.036&&(east?x>-.036&&x<4.51:x>1.51&&x<4.65)){
    path.push([east?5.156:1.584,side*1.869])
   }else{
    if(east&&x<1.86)path.push([1.912,-.013])
    if(x>4.65&&!east)path.push([4.695,.068])
    path.push([east?4.878:1.12,0])
   }
  }
  if(!east&&x> -4.35)path.push([-4.502,-.397])
  if(east&&x< -6.12)path.unshift([-4.504,-.397])
  path.push(target)
  return path
 }
 private onDeck(){
  const boat=this.hostBoat,a=boat.rotation.y
  return this.to.set(boat.position.x-.29*cos(a),boatY,boat.position.z+.29*sin(a))
 }
 tick(){
  const {host:h,stage}=this,w=h.world,b=this.hostBoat,p=b.position
  const free=!h.still,age=w.time-this.start
  const rise=free?.024*sin(1.22*w.time):0
  const pick=stage==='collect',done=stage==='delivered'
  const f=free?smooth(0,.78,age):1
  this.raised.rotation.x=-1.442*(done?1-f:1)
  this.buoy.visible=pick
  this.buoy.position.y=rise
  this.buoy.rotation.x=free?.056*cos(1.32*w.time):0
  this.shine.visible=pick||stage==='deliver'
  this.shine.position.set(pick?letter[0]:post[0],.076+rise,pick?letter[1]:post[1])
  this.shine.rotation.y=free?.337*w.time:0
  this.envelope.visible=!done||f<1
  if(pick){
   this.envelope.position.set(letter[0]-.036,.893+rise,letter[1])
   this.envelope.scale.setScalar(1)
   this.envelope.rotation.set(.051,-1.384,.077)
  }else{
   const target=done?this.to.set(post[0]+.231,1.062,post[1]):this.onDeck()
   const env=this.envelope
   env.position.lerpVectors(this.from,target,f)
   env.position.y+=sin(PI*f)*.496
   env.scale.setScalar(done?.385*(1-f**5):mix(1,.385,f))
   env.rotation.set(-1.323*(done?1-f:f),b.rotation.y,0)
  }
  if(pick&&distance(p.x,p.z,...letter)<1.078){
   this.stage='arch';this.start=w.time
   this.from.copy(this.envelope.position)
   h.io.cue('bell')
   h.redraw()
   return true
  }
  if(stage==='arch'&&p.x< -1.678){
   this.stage='deliver'
   h.io.cue('chime',2)
   h.redraw()
  }
  if(stage==='deliver'&&distance(p.x,p.z,...post)<1.659){
   this.start=w.time;this.stage='delivered'
   this.from.copy(this.onDeck())
   h.collect('river-post','River postmark','A letter delivered under Lantern Bridge. Follow the bank from Riverside Walk and turn the brass wheel by the falls.')
   h.io.cue('bell')
   h.redraw()
   return true
  }
  return false
 }
 hit(point:Vector3){
  const goal=this.stage==='collect'?letter:post
  return distance(point.x,point.z,...goal)<1.43
 }
}
