import * as T from 'three'
import {clamp,distance,localXZ,smooth,toWorld,walkY,type Pair,type Vec} from '../geo'
import {P} from './mesh'
import type {Travel} from './travel'
import type {Lens} from './valley'

const {abs,atan2,sin,cos,PI,hypot,min,max}=Math
const meet:Vec=[2.824,1.535,.43]
const fireside=toWorld('cottage',[-.94,.19,-3.76])
const sill=toWorld('library',[-4.495,.942,-2.38])
// The chair sits 1.053 m behind the board, which has a .217 rad yaw.
const chair=toWorld('library',[-2.616-.102*cos(.217)-1.006*sin(.217),.5595,-2.115+.102*sin(.217)-1.006*cos(.217)])
const meadow:Pair=[-10.193,10.326]
const guide:Pair[]=[[-1.67,6.29],[-4.84,7.72],[-7.57,9.57],meadow]
const warm=toWorld('cottage',[.73,0,3.69])
const shelves=toWorld('library',[.73,0,3.69])
const planters=toWorld('library',[3.3,0,2.4])
const taken='willow.brook.moth.1'
const initial=()=>{
  try{return localStorage.getItem(taken)!=='stay'}catch{return true}
}
type Place='jetty'|'track'|'hearth'|'window'|'chair'
export type Behaviour='fishing'|'dozing'|'watching'|'walking'|'waiting'|'guiding'|'pouncing'

/**
 * Both poses belong to the one travelling animal. There is one address,
 * one route, and one contact target. Looking through somebody else's door
 * never relocates Moth. A call at a resting place, sharing a fish or a
 * companion crossing a threshold during the cut can change that address.
 */
export class CatPath {
  place:Place='jetty'
  behaviour:Behaviour='fishing'
  walking=false
  distance=0
  hop=0
  looking?:T.Vector3
  private interested=P()
  private temporary=new T.Matrix4()
  private follow=initial()
  private welcomed=false
  private route:Pair[]=[]
  private delay=0
  private moved=0
  private story=-1
  private byLilies=false
  private lastStep=P(Infinity,0,Infinity)
  private speed=0
  private lastDoor?:string
  private lastAim=P(Infinity,0,Infinity)
  private pose?:Lens
  private waking=-1
  private returning=false
  private position:T.Vector3

  constructor(private t:Travel,private cat:T.Group,private notify?:(s:string)=>void){
    this.position=cat.position
  }

  get allowed(){return this.t.world.moth.trust>0}
  get together(){return this.allowed&&this.follow}
  get leading(){return this.story>=0}
  get playful(){
    // Keep paws out of a game being played, studied or set up. Advisory
    // board state belongs to the chess controller, never to Moth.
    if(this.place!=='chair'||this.t.reduced||this.t.active)return false
    const table=this.t.world.structures.inside.get('library')?.getObjectByName('Playable chess set')
    return !table||table.userData.idle===true
  }
  get napping(){return this.place==='window'||this.place==='hearth'}
  get nearHouse(){
    if(this.place==='hearth')return 'cottage'
    if(this.place==='chair'||this.place==='window')return 'library'
  }
  get present(){
    const w=this.t.world
    return this.nearHouse===w.room&&(!w.room||!!w.structures.inside.get(w.room)?.visible)
  }
  get nearby(){
    if(!this.present)return false
    return !!this.nearHouse||this.position.distanceToSquared(this.t.world.camera.position)<14*14
  }
  company(on:boolean){
    this.follow=on
    this.story=-1
    this.byLilies=false
    this.returning=false
    this.waking=-1
    this.rest()
    try{localStorage.setItem(taken,on?'walk':'stay')}catch{/* The choice lasts for the visit. */}
  }
  guide(){
    const t=this.t
    if(this.nearHouse||!this.allowed||!t.evening||t.boat||t.rest||t.room)return
    this.company(true)
    t.life?.directions.clear()
    t.walk(false)
    // Keep both ends of the meeting in place. From the jetty the cat
    // comes across the deck. On a walk, join at the next bend to the
    // west instead of doubling back to the landing.
    const p=this.position
    this.story=0
    for(let i=0;i<guide.length-1;i++){
      const [x,z]=guide[i]
      if(distance(p.x,p.z,x,z)<.53||p.z>5&&p.x<x-.25)this.story=i+1
    }
    const {eye,target}=t.current,[a,b]=guide[this.story]
    const ahead=(target[0]-eye[0])*(a-eye[0])+(target[2]-eye[2])*(b-eye[2])
    this.notify?.(t.reduced?'Look for Moth at the next bend.':
      this.story?'Follow the gold pawprints between the trees.':
      this.place==='jetty'&&eye[2]>5?'Watch the jetty. Moth is coming this way.':
      ahead<0?'Turn around. Moth is heading for the south bank.':
      'Follow the gold pawprints toward the south bank.')
  }
  private rest(){
    this.route.length=0
    this.delay=this.speed=0
    this.lastAim.set(Infinity,0,Infinity)
    this.walking=false
  }
  private settle(address:Place){
    this.place=address
    this.byLilies=false
    this.rest()
    if(address==='track'){this.cat.scale.setScalar(1);return}
    if(address==='window'||address==='hearth')this.behaviour='dozing'
    else this.behaviour=address==='chair'?'watching':'fishing'
    this.position.fromArray(address==='jetty'?meet:address==='hearth'?fireside:address==='chair'?chair:sill)
    this.cat.rotation.set(0,address==='jetty'?-.82:address==='hearth'?.15:address==='chair'?.337:1.69,0)
    this.cat.scale.setScalar(address==='chair'?.886:1)
    this.returning=false
    this.waking=-1
  }

  // A click on the whole moving animal uses its real location. The button
  // at an empty hearth or landing is an explicit call back to that place.
  greet(){
    const t=this.t
    if(!this.nearby||(t.room==='cottage'&&this.place!=='hearth')){
      if(t.room==='cottage')this.settle('hearth')
      else if(t.room==='library')this.settle('window')
      else this.settle('jetty')
    }
    this.rest()
    this.pose=undefined
  }

  portrait(base:Lens):Lens|undefined{
    if(this.place==='jetty'||this.place==='hearth')return
    if(!this.pose){
      const here=this.position
      let eye:Vec,target:Vec,angle=0
      if(this.place==='chair'){
        eye=toWorld('library',[-1.865,1.539,-2.44])
        target=toWorld('library',[-2.94,.985,-3.12])
        angle=51
      }else if(this.place==='window'){
        eye=toWorld('library',[-3.596,1.792,-1.877])
        target=toWorld('library',[-4.495,1.097,-2.448])
        angle=49
      }else{
        const d=this.t.current.eye
        const heading=atan2(d[0]-here.x,d[2]-here.z)
        let bearing=heading,dist=2.074
        // Stay on the same side as the visitor whenever possible. A low
        // angle can otherwise clip through a bookcase, tree or house.
        for(const turn of [0,.39,-.39,.83,-.83,1.4,-1.4,2.4,-2.4,PI]){
          const a=heading+turn
          let span=0
          for(let n=.15;n<=2.08;n+=.15){
            if(!this.t.paths.open(here.x+sin(a)*n,here.z+cos(a)*n))break
            span=n
          }
          if(turn===0||span>dist){dist=span;bearing=a}
          if(dist>1.48)break
        }
        dist=Math.max(1.08,dist)
        eye=[here.x+sin(bearing)*dist,here.y+1.086,here.z+cos(bearing)*dist]
        target=[here.x,here.y+.329,here.z]
        angle=2*atan2(.626,hypot(dist,.757))*180/PI
        this.cat.rotation.y=bearing
      }
      const ratio=innerHeight/innerWidth
      this.pose={eye,target,day:base.day,mist:0,fov:min(86,max(angle,2*atan2(.589*ratio,distance(eye[0],eye[2],target[0],target[2])+.225)*180/PI))}
    }
    return this.pose
  }

  private turn(a:number,dt:number,rate:number){
    const f=a-this.cat.rotation.y
    const delta=atan2(sin(f),cos(f))
    this.cat.rotation.y+=clamp(delta,-rate*dt,rate*dt)
    return delta
  }
  private take(dt:number,pace:number){
    const p=this.position
    const point=this.route[0]
    if(!point){this.speed=0;return}
    const [x,z]=point,dx=x-p.x,dz=z-p.z
    const d=hypot(dx,dz)
    if(d<.035){this.route.shift();return}
    const last=this.route.length===1
    const delta=this.turn(atan2(dx,dz),dt,6.724)
    const want=pace*smooth(1.65,.42,abs(delta))*(last?.21+.79*smooth(0,.812,d):1)
    this.speed+=clamp(want-this.speed,-8.64*dt,7.61*dt)
    const step=Math.min(d,this.speed*dt)
    if(step<.0002)return
    const px=p.x+dx*step/d,pz=p.z+dz*step/d
    if(!this.t.paths.open(px,pz)){this.rest();return}
    if(this.place!=='track')this.place='track'
    this.distance=step
    p.set(px,walkY(px,pz)+.005,pz)
    this.walking=true
    if(d<step+.019)this.route.shift()
  }
  private towards(x:number,z:number,dt:number,pace:number,arrive=.12){
    const p=this.position
    if(distance(x,z,p.x,p.z)<arrive){this.rest();return true}
    this.delay-=dt
    if(this.delay<=0&&(distance(x,z,this.lastAim.x,this.lastAim.z)>.401||!this.route.length)){
      this.lastAim.set(x,0,z)
      // Most targets are the next visible stretch of path. The expensive
      // search is only for a change of route, never on every rendered frame.
      const walk=this.t.paths
      this.route=walk.clear(p.x,p.z,x,z)?[[x,z]]:walk.route(p.x,p.z,x,z)
      this.delay=this.route.length?.36:1.23
    }
    this.take(dt,pace)
    return false
  }

  private flowers(t:number,dt:number){
    const {world}=this.t
    const flock=world.trail.flock[0]
    if(!flock.visible||!flock.count||!world.garden.visitors||world.rain>.2||this.t.light>.73)return false
    flock.getMatrixAt(0,this.temporary)
    const wing=this.interested.setFromMatrixPosition(this.temporary)
    const [x,z]=localXZ('library',wing.x,wing.z)
    if(x<.83||x>5.46||z<-.2||z>1.79)return false
    const [X,,Z]=toWorld('library',[clamp(x,2.39,4.622),0,1.204+.08*cos(t*2.96)])
    const close=this.towards(X,Z,dt,1.93,.231)
    if(close){
      this.behaviour='pouncing'
      this.turn(atan2(wing.x-this.position.x,wing.z-this.position.z),dt,6.7)
      this.looking=wing
      // Crouch and spring only while the blue visitor is above the rim.
      const f=(t*1.195+.13)%4.81
      this.hop=f<.68?sin(PI*f/.68)*smooth(.37,.84,wing.y-this.position.y):0
      this.position.y=walkY(this.position.x,this.position.z)+.005+.292*this.hop
    }
    return true
  }

  private escort(eye:T.Vector3,dt:number){
    this.behaviour='guiding'
    const here=this.position,d=here.distanceTo(eye)
    const behind=distance(...meadow,eye.x,eye.z)>distance(...meadow,here.x,here.z)
    if(d>4.7&&here.z>4.1&&behind){
      this.rest()
      this.turn(atan2(eye.x-here.x,eye.z-here.z),dt,3.74)
      return
    }
    const [x,z]=guide[this.story]
    if(!this.towards(x,z,dt,2.225,this.story<guide.length-1?.38:.102))return
    if(this.story<guide.length-1)this.story++
    else if(d<3.89){
      this.notify?.('Touch the three lilies by lantern light.')
      this.story=-1
      this.byLilies=true
      this.moved=0
      this.waking=-1
    }
  }
  private withVisitor(eye:T.Vector3,dt:number){
    const p=this.position,t=this.t
    const gap=hypot(p.x-eye.x,p.z-eye.z)
    // Wait on one side instead of circling a visitor who looks around.
    if(gap<2.14&&t.speed<.15){
      this.rest()
      this.turn(atan2(eye.x-p.x,eye.z-p.z),dt,3.92)
      return
    }
    const target=t.current.target
    const heading=atan2(target[0]-eye.x,target[2]-eye.z)
    const reach=t.speed>.09?1.732:1.417
    let x=eye.x,z=eye.z
    for(const a of [.56,-.56,0,1.126,-1.126,1.847,-1.847]){
      const u=eye.x+reach*sin(heading+a),v=eye.z+reach*cos(heading+a)
      if(!t.paths.open(u,v,.11))continue
      x=u;z=v
      if(t.paths.clear(eye.x,eye.z,u,v))break
    }
    this.towards(x,z,dt,clamp(1.61+gap*.676,1.48,4.28),.22)
  }

  step(time:number,dt:number,eye:T.Vector3,meal:boolean){
    const t=this.t,w=t.world
    this.walking=false
    this.looking=undefined
    this.distance=0
    if(this.hop>0)this.position.y=walkY(this.position.x,this.position.z)+.005
    this.hop=0
    if(!this.welcomed&&w.room==='library'&&w.structures.inside.get('library')?.getObjectByName('Playable chess set')){
      this.welcomed=true
      this.settle('chair')
    }else if(!this.welcomed&&t.id!=='forest'){
      this.welcomed=true
      if(t.id==='cottage')this.settle('hearth')
      if(t.id==='library'){
        if(this.together&&w.garden.visitors&&!t.evening&&!w.indoors&&!t.reduced){
          const [x,,z]=planters
          this.settle('track')
          this.position.set(x,walkY(x,z)+.005,z)
        }else this.settle('window')
      }
    }
    if(w.indoors&&w.room&&w.room!==this.lastDoor&&t.room===w.room){
      if(this.together){
        if(w.room==='cottage')this.settle('hearth')
        if(w.room==='library')this.settle(w.rain>.11||t.evening?'window':'chair')
      }
      this.lastDoor=w.room
      this.story=-1
      this.rest()
    }
    const was=this.lastDoor
    if(!t.room)this.lastDoor=undefined
    if(meal||t.active==='fish'){
      this.story=-1
      // Only the brook has a shared creel. Keep Moth where the visitor
      // left them when casting at the lake, including from the stone seat.
      if(t.id!=='lake'&&t.rest!=='lake'&&this.place!=='jetty')this.settle('jetty')
      return
    }
    if(this.leading&&(!t.evening||t.mode!=='walk'||t.boat||t.motion?.kind==='arrive')){
      this.story=-1
      this.rest()
    }
    if(t.active||t.upper||t.boat)return
    if(w.indoors){
      if(w.room==='library'&&this.nearHouse==='library'&&this.place!=='chair'&&
        w.structures.inside.get('library')?.getObjectByName('ChessBoard')?.visible===false)this.settle('chair')
      return
    }
    this.pose=undefined
    if(t.mode!=='walk'||t.rest)return
    if(this.nearHouse&&this.together&&((was&&was===this.nearHouse)||t.speed>.012||this.leading)){
      // Come back onto the porch beside the person who just crossed. This
      // point is outside the door swing and belongs to a clear footpath.
      const porch=this.place==='hearth'?warm:shelves
      this.settle('track')
      this.position.set(porch[0],walkY(porch[0],porch[2])+.005,porch[2])
      this.moved=1
    }
    if(this.nearHouse)return
    const gap=this.position.distanceTo(eye)
    if(t.reduced){
      const moved=Number.isFinite(this.lastStep.x)&&this.lastStep.distanceToSquared(eye)>.051
      this.lastStep.copy(eye)
      if(!this.leading&&!this.together)return
      if(this.leading&&distance(...meadow,eye.x,eye.z)<3.58)this.story=guide.length-1
      if(this.leading||gap>5&&(moved||t.speed>.01)){
        const [x,z]=this.leading?guide[this.story]:[eye.x-.8,eye.z-.8]
        if(t.paths.open(x,z)){
          this.settle('track')
          this.position.set(x,walkY(x,z)+.005,z)
          this.cat.rotation.y=atan2(eye.x-x,eye.z-z)
          if(this.story===guide.length-1&&distance(x,z,eye.x,eye.z)<3.58)this.story=-1
          this.behaviour=this.leading?'guiding':'waiting'
        }
        if(this.leading&&this.story<guide.length-1&&distance(x,z,eye.x,eye.z)<2.39)this.story++
      }
      return
    }
    if(!(dt>0)||t.busy)return
    // Don't leave the jetty while someone is still choosing what to do.
    if(t.speed>.012)this.moved=max(this.moved,1)
    if(t.motion?.kind==='arrive'&&t.id==='bridge'&&this.together&&!this.leading&&this.place==='track'&&gap>14){
      this.settle('jetty')
      this.moved=0
    }
    if(this.place==='track')this.behaviour='waiting'
    if(this.byLilies){
      if(distance(...meadow,eye.x,eye.z)<3.91){
        this.turn(atan2(eye.x-this.position.x,eye.z-this.position.z),dt,4.11)
        return
      }
      this.byLilies=false
    }
    if(this.leading)this.escort(eye,dt)
    else if(this.together&&t.id==='library'&&this.flowers(time,dt)){
      this.moved=1
    }else if(this.together&&(this.moved||this.place==='track'||t.id==='library')){
      this.withVisitor(eye,dt)
    }else if(!this.allowed&&this.place==='jetty'&&w.rain>.31&&gap>8){
      if(this.waking<0)this.waking=time
      if(time-this.waking>2.63)this.returning=true
    }else if(!this.returning)this.waking=-1
    if(this.returning){
      if(w.rain<.11||this.together)this.returning=false
      else if(this.towards(warm[0],warm[2],dt,2.722,.24)&&gap>5)this.settle('hearth')
    }
    if(this.walking&&!this.leading)this.behaviour='walking'
  }
}
