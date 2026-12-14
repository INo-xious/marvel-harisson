import * as T from 'three'
import {clamp,mix,smooth} from '../geo'
import {P} from '../world/mesh'
import {tap} from '../rooms/fittings'
import type {Living} from '../living/village'
import type {CavernPaint} from './pigment'
import type {Trail} from './trail'
import type {Glassfin} from './glassfin'
import {button,type Panel} from './line'
import {shore} from './path'
import {Axolotl} from './axolotl'
import {cup,basinSpot} from './offer'
import {Causeway,edge,landing,path,post,stoneTime} from './causeway'
import {bloom,pearls,risingLights} from './rise'
import {Garden} from './garden'
import {Splash} from './splash'

const {sin,cos,PI,abs,min,max}=Math
const seat=P(-2.156,.6,-.587),bend=P(-3.265,.693,-.112)
const companion=P(-2.327,.673,-.504)
const wide=P(-6.1,1.233,7)
const look=P(0,1.19,-2)
const saved='willow.mooncap.keeper.1'
const memory=new WeakMap<Living,number>()
function progress(host:Living){
 let v=memory.get(host)??0
 if(host.has('crystal-cutting'))return 4
 try{
  const n=Number(localStorage.getItem(saved))
  if(Number.isInteger(n)&&n>=1&&n<=4)v=max(v,n)
 }catch{/* The same visitor can still return through the passage. */}
 return v
}
type State='bank'|'watch'|'greet'|'answer'|'steps'|'cross'|'pool'|'dive'|'swim'|'return'|'part'
const slip=2.451
const rippleEnd=11.34
const returnTime=10.336
const lookAt=new T.Matrix4(),up=P(0,1,0)
function face(from:T.Vector3,to:T.Vector3){
 return new T.Quaternion().setFromRotationMatrix(lookAt.lookAt(from,to,up))
}
export class Keeper{
 private stage:number
 private time=0
 private age=0
 private wait=0
 private distance=0
 private destination=0
 private lastStep=0
 private tide=0
 private response='touch'
 private note=0
 private sat=false
 private retreat=0
 private turnTime=1.644
 private previous=new T.Quaternion()
 private leaning=0
 private pose=P()
 private turn=new T.Quaternion()
 private veil:HTMLElement
 private bowl
 private lamps
 private spray
 private collar:Splash
 private wash:Splash
 private rocks:Causeway
 private guardian?:Axolotl
 private young?:Axolotl
 private deep?:Garden
 private cue=''
 private _state:State='bank'
 get state(){return this._state}
 get active(){return this._state!=='bank'}
 get swimming(){return this._state==='swim'}
 get below(){return this.swimming||this._state==='dive'&&this.age>=slip||this._state==='return'&&this.age<slip?this.deep:undefined}
 get stamp(){return this.stage+'-'+this.state+'-'+this.cue+'-'+(this.stage>=2&&this.trail.soaking)+(this.swimming?this.deep!.stamp:'')}
 get canOffer(){return !this.stage}
 get current(){return this.stage}
 get exit(){
  switch(this.state){
   case 'watch':return this.host.still?'Back to the spring':'Skip'
   case 'greet':case 'steps':return 'Step back'
   case 'answer':return 'Skip'
   case 'cross':case 'pool':return 'Back to shore'
   case 'swim':return 'Surface'
   default:return ''
  }
 }
 constructor(private art:CavernPaint,private host:Living,private trail:Trail,private fish:Glassfin,root:HTMLElement){
  this.stage=progress(host)
  this.bowl=cup(art)
  this.lamps=risingLights(art)
  this.spray=pearls(art)
  this.collar=new Splash(art.scene,art.simple)
  this.wash=new Splash(art.scene,art.simple)
  this.rocks=new Causeway(art,host)
  this.veil=root.querySelector('.cave-cut')!
  if(this.stage>=2){this.wake();this.tide=1}
  if(this.stage>=3)this.rocks.rise(stoneTime)
  this.frame(0,0,0,0,0)
 }
 private save(value:number){
  if(value<=this.stage)return
  this.stage=value
  memory.set(this.host,value)
  try{if(Number(localStorage.getItem(saved))<=value||progress(this.host)<=value)localStorage.setItem(saved,String(value))}
  catch{/* Memory is enough for this visit. */}
 }
 private wake(){
  if(!this.guardian)this.guardian=new Axolotl(this.art.scene,this.art.uniforms.mirror)
  if(this.stage>=4&&!this.young)this.young=new Axolotl(this.art.scene,this.art.uniforms.mirror,true,true)
 }
 private go(next:State){
  this._state=next
  this.age=0;this.note=0;this.cue=''
 }
 private veilAt(alpha:number){
  const opacity=this.host.still?'0':alpha.toFixed(3)
  if(this.veil.style.opacity!==opacity)this.veil.style.opacity=opacity
 }
 private capture(){
  this.pose.copy(this.art.camera.position)
  this.turn.copy(this.art.camera.quaternion)
  this.trail.halt()
 }
 private score(frequencies:number[],pause:number,level=.023){
  if(!this.host.sound())return
  const audio=this.host.audio()
  frequencies.forEach((v,i)=>tap(audio,v,1.64,level*(1-i*.082),pause*i))
 }
 private reach(f:number,eye:T.Vector3,target:T.Vector3){
  const cam=this.art.camera
  cam.position.copy(this.pose).lerp(eye,f)
  cam.quaternion.copy(this.turn).slerp(face(eye,target),f)
 }
 private prepare(){
  this.wake()
  this.capture()
  if(this.young)this.young.mesh.visible=false
  this.go('watch')
  this.score([196,293.67,392],.356)
 }
 private finish(){
  this.lamps(0)
  this.save(2)
  this.art.uniforms.ripple.value.z=-1
  this.spray(0,this.guardian!.mesh)
  this.collar.hide();this.wash.hide()
  this.guardian!.gesture()
  this.art.camera.position.copy(this.pose)
  this.art.camera.quaternion.copy(this.turn)
  this.veilAt(0)
  this.go('bank')
  this.tide=this.host.still?1:0
  this.wait=0
  this.sat=true
 }
 private watch(){
  const {art,age,host}=this
  const a=host.still?6.631:age
  const actor=this.guardian!,body=actor.mesh
  if(!host.still&&a>=rippleEnd){this.finish();return}
  // We keep the visitor's body in the spring throughout this cutaway.
  // The first and last shots use the same position and gaze.
  const start=smooth(.014,.68,a)*(1-smooth(.752,1.472,a))
  const end=smooth(9.511,10.237,a)*(1-smooth(10.422,rippleEnd,a))
  this.veilAt(start+end)
  if(a<.697||a>returnTime){
   art.camera.position.copy(this.pose)
   art.camera.quaternion.copy(this.turn)
   return
  }
  this.lamps(0)
  const reveal=smooth(1.662,4.112,a),approach=smooth(2.686,8.398,a)
  const cam=art.camera
  const eye=wide.clone().add(P(-.927*(1-approach),2.719*(1-approach),1.027*(1-approach)))
  const target=look.clone()
  target.y-=.873*(1-smooth(1.509,4.016,a))
  target.y-=.409*smooth(5.,8.866,a)
  target.x+=.936*(1-approach)
  cam.position.copy(eye)
  cam.lookAt(target)
  const size=2.944*this.fit
  body.visible=true
  body.scale.setScalar(size)
  // The back breaks the surface in profile. The tail follows through
  // after the head turns towards the bather, then a forefoot waves.
  const crest=sin(PI*smooth(2.826,5.321,a))
  const sweep=sin(PI*smooth(3.214,6.394,a))
  const wave=smooth(5.615,6.664,a)*(1-smooth(7.732,8.492,a))
  const dip=sin(PI*smooth(7.935,9.366,a))
  const toss=sin(PI*smooth(4.106,5.896,a))
  const wakeAt=smooth(2.01,3.311,a)
  const roll=.123*crest-.091*toss+.078*wave-.054*dip
  body.position.copy(bloom)
  body.position.x+=1.372*(1-smooth(2.259,6.814,a))-.43*wave
  body.position.y=size*(-1.634+1.855*reveal+.142*crest-.079*toss-.096*dip+.043*wave+.018*sin(a*2.64))
  body.position.z+=.63*smooth(5.37,9.78,a)-1.08*(1-reveal)
  body.rotation.set(.131*crest-.084*sweep,-1.821+1.295*smooth(3.076,6.426,a)-.297*wave,roll,'YXZ')
  actor.gesture(0,wave*(.975+.073*sin(7.12*a)),1.109*sweep-.372*toss,crest+toss+wave)
  actor.animate(this.time,.769-.594*reveal+.37*toss,.089*crest-.078*toss-.119*dip,.743*wave+.428*dip,
   1-smooth(3.197,3.86,a)+.949*sin(PI*smooth(7.741,8.352,a)))
  this.spray(host.still?0:a,body)
  if(!host.still){
   // Hold the footprint of each splash still after take-off.
   const k=size/2.944
   if(a<6.71)this.collar.show(a-2.849,.961-1.196*k,.016,-2.06,2.258,1.812,k,-.367)
   else this.collar.show(a-8.109,-.412+1.895*k,.016,-1.447+3.17*k,.507,.784,k)
   if(a<4.512)this.wash.show(a-2.372,.287,.02,-2.132,1.029,1.13,k)
   else this.wash.show(a-4.597,.086+5.462*k,.02,-2.426-2.649*k,1.104,1.564,k)
  }
  const {wake,ripple}=art.uniforms
  wake.value.set(body.position.x,body.position.z,host.still?0:.193*wakeAt+1.49*crest+.879*sweep+.587*wave+.513*dip)
  ripple.value.z=host.still?-1:max(.034,(a-1.219)*2.432)
  if(host.still)return
  if(a>1.311&&this.note<1){this.note++;this.score([110,164.814,220],.221,.036)}
  if(a>2.536&&this.note<2){this.note++;host.io.cue('splash');art.wave(bloom)}
  if(a>3.423&&this.note<3){this.note++;host.io.cue('splash');this.score([293.67,392,493.883,587.33,784],.264)}
  if(a>4.68&&this.note<4){this.note++;host.io.cue('splash');art.wave(P(5.51*this.fit,0,-2.426-2.649*this.fit))}
  if(a>6.652&&this.note<5){this.note++;this.score([587.33,739.989,587.33,392],.158)}
  if(a>8.123&&this.note<6){this.note++;host.io.cue('splash');art.wave(P(-.412+1.895*this.fit,0,-1.447+3.17*this.fit))}
 }
 private get fit(){return clamp(this.art.camera.aspect*1.32,.462,1)}
 private near(){
  const {state,age,host,art}=this
  const f=host.still?1:smooth(0,this.turnTime,age)
  const eye=path[0].clone().add(P(.387,1.177,-.097))
  const goal=bend.clone().add(P(-1.62,.147,.834))
  let lean=f
  if(state==='greet'){
   this.reach(f,eye,goal)
   if(f>=1&&this.cue)this.reply(this.cue)
  }else if(state==='answer'){
   lean=1
   const wave=sin(PI*smooth(.153,2.579,age))
   eye.x+=.211*wave
   goal.y-=.268*wave
   this.reach(1,eye,goal)
   if(age>.757&&!this.note){
    this.note++
    const p=art.uniforms.hook.value
    p.set(-6.237,1.178,0)
    this.score(this.response==='touch'?[392,493.88,587.33]:[784,659.25,587.33,493.88,392],.193)
   }
   if(host.still||age>=2.75)this.reveal()
  }else if(state==='steps'){
   const turn=host.still?1:smooth(0,1.937,age)
   const view=path[0].clone().add(P(.236,1.787,.092))
   const to=P(-5.983,.266,4.719)
   this.reach(turn,view,to)
   lean=1-turn
   this.rocks.rise(host.still?stoneTime:age-.761)
   if(host.still||age>=stoneTime+.761)this.cue='ready'
  }
  this.leaning=lean
 }
 private reveal(){
  if(this.stage>=3){this.capture();this.go('greet');this.age=this.turnTime;return}
  this.save(3)
  this.capture()
  this.go('steps')
  if(this.host.still)this.rocks.rise(stoneTime)
 }
 private reply(kind:string){
  this.response=kind
  this.go('answer')
  if(kind==='chime')this.host.io.cue('chime',2)
  else this.score([294,392],.148,.018)
 }
 private towards(to:number){
  this.capture()
  this.destination=to
  const eye=this.art.camera.position
  const ahead=this.rocks.stride(clamp(this.distance+(to>0?2.91:-2.91),0,landing))
  this.turnTime=max(.793,this.turn.angleTo(face(eye,ahead))*1.071)
  this.lastStep=Math.round(this.distance)
  this.go('cross')
  this.retreat=this.leaning
 }
 private cross(dt:number,forward:number){
  const {age,destination,art,host}=this
  const direction=destination===landing?1:-1
  const i=clamp(Math.floor(this.distance),0,landing-1)
  const speed=min(forward*direction>.106?2.56:1.869,2.437/path[i].distanceTo(path[i+1]))
  const lead=this.distance===0||this.distance===landing
  if(forward<-.35&&direction>0&&!lead){this.towards(0);return}
  const f=host.still?1:smooth(0,this.turnTime,age)
  if(host.still)this.distance=destination
  else if(f>.653)this.distance=clamp(this.distance+speed*dt*f*direction,0,landing)
  const n=direction>0?Math.floor(this.distance):Math.ceil(this.distance)
  if(this.lastStep!==n){
   this.lastStep=n
   if(!host.still)this.rocks.step(n)
  }
  this.leaning=this.retreat*(1-f)
  const eye=this.rocks.stride(this.distance)
  eye.y+=1.491
  const to=this.rocks.stride(clamp(this.distance+direction*2.99,0,landing))
  to.y+=.114
  const target=companion.clone().add(P(-.42,.143,1.768))
  if(direction>0){
   // Bring the nose into view as the feet reach the little pool.
   // Never look straight down when standing on the last stone.
   const beyond=P(-1.764,.413,5.592)
   to.lerp(beyond,smooth(4.89,6.31,this.distance))
   to.lerp(target,smooth(6.11,landing,this.distance))
  }else{
   to.lerp(P(-12.394,1.614,2.684),1-smooth(0,3.53,this.distance))
  }
  const q=art.camera.quaternion
  this.previous.copy(q)
  this.reach(f,eye,to)
  if(!host.still&&q.angleTo(this.previous)>dt*1.55){
   q.copy(this.previous.rotateTowards(q,dt*1.55))
   return
  }
  if(this.distance!==destination||f<1)return
  if(destination===landing)this.go('pool')
  else{
   this.trail.resume(art.camera)
   this.go('bank')
  }
 }
 private depart(){
  this.capture()
  this.retreat=this.leaning
  this.go('part')
 }
 private part(){
  const f=this.host.still?1:smooth(0,.816,this.age)
  this.leaning=this.retreat*(1-f)
  const cam=this.art.camera
  cam.position.copy(this.pose).lerp(path[0].clone().add(P(0,1.554,0)),f)
  cam.quaternion.copy(this.turn)
  if(f>=1){
   this.trail.resume(cam)
   this.go('bank')
  }
 }
 private bank(dt:number){
  const {state,art,age,host}=this
  const actor=this.guardian
  if(!actor)return
  const body=actor.mesh
  const crossing=smooth(.779,landing-.36,this.distance)
  this.tide=host.still?1:min(1,this.tide+dt*.154)
  const tide=smooth(0,1,this.tide),t=this.time
  const reply=state==='answer'?sin(PI*smooth(.153,2.579,age)):0
  const touch=state==='dive'||state==='return'?sin(PI*smooth(0,slip,state==='dive'?age:slip*2-age)):0
  const greeted=state==='pool'||this.stage>=4&&tide===1
  const bendIn=this.leaning*(1-crossing)
  const listen=this.response==='chime'?reply:0
  const sway=host.still?0:sin(t*.829)*sin(t*.34)
  const flick=host.still?0:sin(PI*smooth(.13,2.72,(t+.59)%8.21))
  const quiet=1-.79*bendIn-.21*crossing
  const nod=.087*sin(2.186*t)*reply-.089*touch+.027*cos(t*2.49)+.052*sway-.068*flick*quiet
  const size=2.683*mix(1,.848,crossing)*this.fit
  body.visible=true
  body.scale.setScalar(size)
  body.position.copy(bloom).lerp(seat,tide).lerp(bend,bendIn).lerp(companion,crossing)
  body.position.y=(.246+.031*sin(t*2.381)+.044*reply+.021*sin(t*.814)+.043*flick*quiet)*size
  const yaw=mix(-.52,-1.118,tide)+.069*sin(t*.57)
  body.rotation.set(.018*sway,mix(yaw,-.15,crossing)+.087*sway*quiet+.094*listen,
   -.074*reply+.037*sin(t*.91)+.164*listen+.099*flick,'YXZ')
  body.position.x-=(.455*reply+.096*bendIn+.542*crossing*(this.stage>=4?this.fit:0)+.243*sway*quiet)
  body.position.z+=.121*reply-.289*touch-.179*flick*quiet+.074*sway
  const glow=reply+touch
  const blink=this.response==='touch'&&state==='answer'?smooth(.18,.774,age)*(1-smooth(1.592,2.4,age)):touch
  actor.gesture(.17*flick,.91*listen+.26*flick,.382*flick+.173*sway,glow*.691+.29*flick)
  actor.animate(t,1-tide+.174+.31*glow+.296*flick,nod,glow+(greeted?.192:0),blink)
  const {wake,ripple}=art.uniforms
  wake.value.set(body.position.x,body.position.z,host.still?0:.227+.734*glow+.42*(1-tide))
  ripple.value.z=!host.still&&state==='answer'&&age>.646?(age-.644)*3.312:-1
  if(this.young){
   const baby=this.young.mesh
   baby.visible=true
   const side=(.931+.057*sin(1.381*t))*size
   baby.position.set(body.position.x+side*cos(body.rotation.y)+size*1.16*sin(body.rotation.y),
    .144+.054*sin(t*2.1)+.051*flick,body.position.z-side*sin(body.rotation.y)+size*1.16*cos(body.rotation.y))
   baby.scale.setScalar(.534*this.fit)
   baby.rotation.set(0,body.rotation.y-.598+.191*sin(t*2),-.12*sin(t*1.053)-.22*flick)
   this.young.animate(t+.69,.412,reply*.17,.521,blink)
  }
 }
 private dive(){
  // Build the flooded chamber only when the visitor chooses to go in.
  // No second renderer or second frame loop. The same pool is the exit.
  if(!this.deep)this.deep=new Garden(this.art,this.host,this.stage>=4)
  this.deep.start()
  this.capture()
  this.score([587.33,493.88,392,293.665],.22)
  this.go('dive')
 }
 private plunge(dt=0){
  const {age,state,deep,host,art}=this
  const a=host.still?slip*2:age
  const f=state==='dive'?a:slip*2-a
  const fade=smooth(slip-.654,slip-.073,f)*(1-smooth(slip+.133,slip+1.192,f))
  this.veilAt(fade)
  if(!host.still)deep!.reflection(post,state==='dive'?f*.794:0,this.time)
  if(state==='return'&&f<=slip){
   // Break the surface at eye level. Lift the view with the visitor's
   // head, stepping onto the last stone at full standing height.
   const rise=smooth(.016,slip-.032,a-slip)
   const step=smooth(.423,slip,a-slip)
   const eye=post.clone().add(P(-.193,.084,.247))
   eye.x=mix(eye.x,this.pose.x,step)
   eye.z=mix(eye.z,this.pose.z,step)
   eye.y=mix(eye.y,this.pose.y,rise)+.096*sin(PI*rise)
   art.camera.position.copy(eye)
   art.camera.quaternion.copy(face(eye,edge.clone().add(P(.728,.461,-4.241)))).slerp(this.turn,rise)
   art.uniforms.hook.value.set(post.x,post.z,a-slip)
   if(!host.still)this.collar.show(a-slip,post.x,.019,post.z,.537,1.286,.291)
  }else if(f<=slip){
   const ease=smooth(.046,1.423,f),dip=smooth(1.648,slip,f)
   const eye=post.clone().add(P(-.31*(1-dip),1.193-1.127*dip,.487-.353*dip))
   this.reach(ease,eye,post.clone().add(P(.031,-.143-.43*dip,.008-.207*dip)))
   const ring=art.uniforms.hook.value
   ring.set(post.x,post.z,.152+1.334*ease)
  }else if(state==='dive')deep!.arrive(smooth(slip,slip*2,f),dt)
  else deep!.rise(smooth(0,slip,a),dt)
  if(!this.note&&a>slip-.329){host.io.cue('splash');this.note++}
  if(a>=slip*2){
   this.veilAt(0)
   art.uniforms.threshold.value.z=0
   if(state==='dive'){
    deep!.arrive(1)
    this.go('swim')
   }else{
    this.collar.hide()
    this.reach(0,post,edge)
    if(deep!.reunited){
     this.save(4);this.wake()
     this.host.collect('crystal-cutting','Crystal lily cutting','From the nursery below Mooncap Hollow. Take it to the indoor pots in the Garden Library.')
    }
    this.go('pool')
   }
  }
 }
 get panel():Panel|undefined{
  const {state,trail,stage}=this
  if(this.fish.playing){
   if(this.fish.state==='caught'&&!stage)return ['A glassfin',button('offer','Leave an offering')+button('release','Let it swim free'),'The stone bowl is full of lake water.']
   return
  }
  switch(state){
   case 'watch':return this.host.still?['The lake keeper',button('watched','Back to the spring')]:['','']
   case 'greet':return ['The lake keeper',button('touch','Stroke its nose')+button('chime','Play the rain chime')+(stage>=3?button('cross','Cross the stones'):'')]
   case 'answer':return ['','']
   case 'steps':return this.cue?['',button('cross','Cross the stones')]:['','']
   case 'cross':return ['','']
   case 'pool':return [stage===4?'The little one is home':'The tide pool',button('dive',stage===4?'Swim together':'Touch noses and dive'),
    stage===4&&!this.host.has('crystal-bloom')?'The cutting will grow in the Garden Library.':stage!==4?'A small voice calls from below.':undefined]
   case 'swim':return this.deep!.panel
   case 'bank':break
   default:return ['','']
  }
  if(trail.walking)return
  if(trail.seated){
   if(stage===1)return ['',button('rise','Step out'),'Something stirs beneath the lake.']
   if(this.sat&&stage>=2)return ['',button('join','Walk to the shore')+button('rise','Step out'),'The keeper is waiting for you.']
   if(stage>=2&&trail.soaking)return ['',button('rise','Step out')+button('remember','Watch the keeper rise again')]
   return
  }
  if(trail.place==='spring'&&stage===1)return ['The hot spring',button('sit','Soak and wait')+button('lake','Back to the lake')]
  if(trail.place==='lake'){
   const ring=button('ring','Ring the rain chime'),mist=button('mist','Follow the mist')
   if(stage===1)return ['',button('mist','Walk to the hot spring')+ring,'Wait in the spring while the glassfin sings.']
   if(stage===2)return ['The underground lake',button('meet','Greet the keeper')+ring+mist]
   if(stage>=3)return ['',button('cross','Cross the stones')+button('meet','Greet the keeper')+ring+mist]
  }
 }
 act(action:string){
  const {state,stage,trail}=this
  if(state==='swim'){
   this.deep!.act(action)
   return true
  }
  switch(action){
   case 'offer':
    if(!this.canOffer||this.fish.state!=='caught')return false
    this.save(1)
    this.fish.release(basinSpot)
    this.score([392,523.25,659.25],.277)
    return true
   case 'remember':
    if(stage>=2&&trail.soaking&&!this.active)this.prepare()
    return true
   case 'join':
    this.sat=false
    trail.sit(false)
    trail.follow(shore)
    return true
   case 'meet':
    if(stage>=2&&state==='bank'){
     this.capture()
     this.turnTime=max(1.644,this.turn.angleTo(face(this.pose,bend))*1.07)
     this.go('greet');this.score([293.665,392],.214)
    }
    return true
   case 'touch':case 'chime':
    if(state==='greet'){
     if(!this.host.still&&this.age<this.turnTime)this.cue=action
     else this.reply(action)
    }
    return true
   case 'cross':
    if(stage>=3&&(state==='bank'||state==='steps'||state==='greet')){
     this.rocks.rise(stoneTime)
     this.towards(landing)
    }
    return true
   case 'dive':
    if(state==='pool')this.dive()
    return true
   case 'back':case 'watched':
    if(state==='watch')this.finish()
    else if(state==='answer'){
     this.reveal()
     if(this.state==='steps'){this.rocks.rise(stoneTime);this.cue='ready';this.age=stoneTime+1}
    }
    else if(state==='steps'||state==='greet'){if(stage>=3)this.rocks.rise(stoneTime);this.depart()}
    else if(state==='cross'||state==='pool'){if(this.destination!==0||state==='pool')this.towards(0)}
    else if(!this.active)return false
    return true
   default:return false
  }
 }
 tap(ray:T.Ray){
  const {state,stage,guardian}=this
  if(!guardian)return ''
  const body=guardian.mesh
  const nose=P(0,0,.843).multiplyScalar(body.scale.x).applyQuaternion(body.quaternion).add(body.position)
  const head=ray.intersectsSphere(new T.Sphere(nose,body.scale.x*.877))
  if(state==='greet'&&head)return 'touch'
  if(state==='pool'&&(head||ray.intersectsSphere(new T.Sphere(post,.82))))return 'dive'
  if(state==='bank'&&this.trail.place==='lake'&&!this.trail.seated||state==='steps'&&this.cue){
   if(stage>=3&&path.slice(2).some(p=>ray.intersectsSphere(new T.Sphere(p,.491))))return 'cross'
   if(head&&stage>=2)return 'meet'
  }
  return ''
 }
 look(dx:number,dy:number){if(this.swimming)this.deep!.look(dx,dy)}
 frame(dt:number,side:number,forward:number,turn:number,tilt:number){
  if(!this.host.still)this.time+=dt
  this.age+=dt
  const {state,stage,trail}=this
  this.bowl(this.time,stage===1&&this.fish.state!=='release'&&(state!=='watch'||this.age<1))
  if(!this.fish.playing){
   const ring=this.art.uniforms.hook.value
   if(ring.z>=0)ring.z=ring.z<1.356&&!this.host.still?ring.z+dt:-1
  }
  if(!trail.seated)this.sat=false
  if(state==='bank'&&stage===1){
   this.wait=trail.soaking?this.wait+dt:0
   this.lamps(this.host.still?0:this.wait)
   if(this.wait>=(this.host.still?1.926:3.87))this.prepare()
  }
  switch(this.state){
   case 'watch':this.watch();return
   case 'greet':case 'answer':case 'steps':
    if(this.state==='steps'&&this.cue&&forward>.36)this.act('cross')
    else this.near()
    break
   case 'part':this.part();break
   case 'cross':this.cross(dt,forward);break
   case 'pool':
    if(forward<-.38)this.towards(0)
    break
   case 'dive':case 'return':this.plunge(dt);break
   case 'swim':
    this.deep!.frame(dt,side,forward,turn,tilt)
    if(this.deep!.ashore){this.go('return');this.score([392,493.88,587.33],.199)}
    return
  }
  this.bank(dt)
 }
 dispose(){this.deep?.dispose()}
}
