import * as T from 'three'
import { clamp, mix, smooth, TAU } from '../geo'
import { Painting, parts, type Part } from '../play/paintbox'
import { P } from './mesh'
import { seat, lean } from './easel-frame'
import { Varnish } from './easel-ink'
import { Palette } from './easel-tray'
import { surround } from './easel-carving'
import { banks, brook, distance, tide, willow } from './easel-banks'
import { arch, bird, deck, launch, middle, moth, span, village } from './easel-village'
import type { Painter } from './shade'

const {sin,cos,PI}=Math

type Surface={base:T.Group;at:T.Vector3;objects:T.Mesh[]}
export type Aim={part:Part;tip:T.Vector3;local:T.Vector3}

export class Casement {
  readonly root = new T.Group()
  readonly book = new Painting()
  readonly art:Varnish
  private inverse = new T.Matrix4()
  private plane = new T.Ray()
  private scenery:ReturnType<typeof distance>
  private river:ReturnType<typeof brook>
  private village:ReturnType<typeof village>
  private boat:ReturnType<typeof launch>
  private cat:ReturnType<typeof moth>
  private gulls:ReturnType<typeof bird>[]
  private surfaces:Record<Part,Surface>
  private pieces:T.Mesh[]=[]
  private tray?:Palette
  private active=false
  private pending?:{aim:Aim;remain:number}
  private lastTime=0
  private time=0
  private day=0
  private arc=0
  private destination=0
  private winding=0
  private lamp=0
  private lit=false

  constructor(room:T.Group,paint:Painter){
    const root=this.root
    root.name='The little brook'
    root.position.fromArray(seat)
    root.rotation.x=lean
    room.add(root)
    root.updateWorldMatrix(true,false)
    this.inverse.copy(root.matrixWorld).invert()
    const art=this.art=new Varnish(this.inverse,paint)
    surround(root,art)
    const far=this.scenery=distance(root,art)
    const river=this.river=brook(root,art)
    const shore=banks(root,art)
    const houses=this.village=village(root,art)
    const bridge=arch(root,art)
    const tree=willow(root,art)
    const ship=this.boat=launch(root,art)
    this.cat=moth(root,art)
    this.gulls=[0,1].map(i=>bird(root,art,i))

    const area=(part:Part,at:T.Vector3,objects:T.Mesh[],base=root)=>{
      for(const mesh of objects){
        this.pieces.push(mesh)
        mesh.userData.section=part
      }
      return {base,at,objects}
    }
    this.surfaces={
      sky:area('sky',P(-.016,.166,.031),[far.plane,far.hills]),
      willow:area('willow',P(-.262,.139,.151),[tree.leaves,tree.trunk]),
      roofs:area('roofs',P(.204,.078,.12),[houses.roof,houses.walls]),
      bridge:area('bridge',P(middle,-.012,.155),bridge),
      water:area('water',P(-.055,-.221,tide(-.221)),[river.plane,shore]),
      boat:area('boat',P(-.018,.064,.021),[ship.cloth,ship.hull],ship.boat),
    }
    this.restore()
    this.pose(0,0)
  }

  open(index:number){
    this.restore()
    this.active=true
    const tool=this.tray??=new Palette(this.root,this.art)
    tool.rearrange(innerWidth,innerHeight,index)
    this.root.updateWorldMatrix(true,true)
    return tool
  }
  close(){
    this.restore()
    this.active=false
    this.tray?.hide()
    this.emphasize()
  }

  restore(part?:Part){
    this.pending=undefined
    for(const p of parts)if(!part||p===part)this.art.pieces[p].load(this.book.read(p))
    this.lit=this.book.filled
    this.lamp=Number(this.lit)
    if(!this.lit){
      this.arc=this.destination=this.winding=0
    }
    this.scene(false,0)
  }
  emphasize(part?:Part){
    for(const p of parts)this.art.pieces[p].focus(p===part?1:0)
  }
  position(part:Part,p:T.Vector3){
    const s=this.surfaces[part]
    return s.base.localToWorld(p.copy(s.at))
  }
  target(part:Part):Aim {
    const {base,at}=this.surfaces[part]
    const tip=at.clone()
    if(base!==this.root)tip.applyMatrix4(base.matrix)
    return {part,tip,local:at.clone()}
  }
  pointOnPlane(ray:T.Raycaster,z:number) {
    const {origin,direction}=this.plane.copy(ray.ray).applyMatrix4(this.inverse)
    const t=(z-origin.z)/direction.z
    return origin.clone().addScaledVector(direction,t)
  }
  colour(ray:T.Raycaster) {
    if(!this.tray)return
    const hit=ray.intersectObjects(this.tray.wells,false)[0]
    if(hit)return this.tray.wells.indexOf(hit.object as T.Mesh)
  }
  takesBrush(ray:T.Raycaster){
    return this.tray&&!this.tray.inUse&&ray.intersectObject(this.tray.brush,true).length>0
  }
  aim(ray:T.Raycaster,lock?:Aim): Aim|undefined {
    const {root,surfaces}=this
    const hit=ray.intersectObjects(lock?surfaces[lock.part].objects:this.pieces,false)[0]
    if(!hit&&lock){
      // Continue the stroke in the plank's coordinates while crossing a
      // seam or a tiny open railing. Only this piece can receive the line.
      const tip=this.pointOnPlane(ray,lock.tip.z)
      if(Math.abs(tip.x)>.406||Math.abs(tip.y)>.263)return
      const base=surfaces[lock.part].base
      const local=tip.clone()
      if(base!==root)base.worldToLocal(root.localToWorld(local))
      return {part:lock.part,tip,local}
    }
    if(!hit)return
    const tip=root.worldToLocal(hit.point.clone())
    if(Math.abs(tip.x)>.393||Math.abs(tip.y)>.253)return
    const part=hit.object.userData.section as Part
    return {part,tip,local:surfaces[part].base.worldToLocal(hit.point)}
  }
  trace(part:Part,colour:number,line:number[],start:number){
    this.art.pieces[part].trace(line,colour,start)
  }
  wash(aim:Aim,delay:number){
    this.pending={aim,remain:delay}
    if(!delay)this.impact()
  }
  impact(){
    if(!this.pending)return
    const {aim:{part,local}}=this.pending
    this.pending=undefined
    this.art.pieces[part].load(this.book.read(part),local)
    this.wind()
  }
  wind(){
    this.lit=this.book.filled
    if(this.destination-this.arc<PI*.55)this.destination+=TAU
  }

  private scene(still:boolean,dt:number) {
    const {cat,river,boat,village,scenery,art}=this
    if(still)this.arc=this.destination=0
    const remaining=this.destination-this.arc
    const moving=remaining>.0001
    if(moving){
      this.winding=Math.min(1,this.winding+3.6*dt)
      this.arc+=Math.min(remaining,dt*(.112+.773*smooth(0,.46,remaining))*smooth(0,1,this.winding))
    }else this.winding=0
    const alive=still?0:this.winding*smooth(0,.65,remaining)
    this.time+=dt
    this.day+=dt*alive
    const t=this.time,f=this.arc,k=this.day
    this.lamp=still?Number(this.lit):mix(this.lamp,Number(this.lit),1-Math.exp(-3.1*dt))
    art.lamps.value=this.lamp
    art.clock.value=t
    boat.boat.position.set(-.01+.118*cos(f),-.181+.006*sin(f*2)+.0015*sin(1.88*t),.18)
    boat.boat.rotation.set(0,-.055*sin(f),.017*sin(t*1.87)+.056*alive*cos(5*f))
    boat.mark.rotation.z=.119*sin(t*2.3)+alive*.21*sin(t*6.1)
    boat.mark.rotation.y=.22*sin(t*2.7)+alive*.566*sin(t*8.13)
    boat.wake.scale.x=1+alive*.29+.018*sin(t)
    boat.wake.position.x=.026*alive*sin(f)
    river.glints.position.x=.004*sin(t*1.47)+.002*sin(k*4.5)
    village.smoke.visible=this.lit
    if(this.lit)for(const [i,wisp] of village.smoke.children.entries()){
      const h=(t*.364+.25*i+.04)%1
      wisp.position.set(-.04*h*h+.003*sin(t*1.7+i),.069*h,0)
      wisp.rotation.z=.23*sin(h*TAU+i)+h*.52
      wisp.scale.setScalar(this.lamp*smooth(0,.073,h)*(1-smooth(.65,1,h))*(.77+h))
    }
    scenery.sun.rotation.z=f*.87
    scenery.clouds.position.x=.021*sin(f)
    for(const [i,bird] of this.gulls.entries()){
      const x=-.045+.138*sin(f+i*.28-.32)
      bird.gull.position.set(x,.173+.018*i+.035*sin(f*2+i*.09-.22),.044)
      bird.gull.rotation.z=.1+.25*alive*sin(f*2+i*.76)
      for(let j=0;j<2;j++)bird.wings[j].rotation.z=(2*j-1)*(.171+.44*alive*sin(t*5.3+i*1.55))
    }
    const u=-.53*cos(f+1.166),walk=Math.abs(sin(f+1.166))*alive
    cat.cat.position.set(middle+u*span,deck(u)+.044,.177)
    cat.cat.rotation.y=PI*smooth(-.135,.135,-sin(f+1.166))
    cat.cat.rotation.z=-.66*u
    const bob=.0014*walk*sin(k*19.6)
    cat.body.position.y=.018+bob
    cat.tail.rotation.z=.165*sin(t*1.942)+.09*walk*sin(k*5)
    cat.head.rotation.z=.087*cos(t*.98)
    // A paw travelling backwards stays planted on the rail. Its partner
    // lifts on the forward swing. A small phase offset separates the pairs.
    cat.legs.forEach((leg,i)=>{
      const phase=k*9.8+(i===1||i===2?PI:0)+(i%2?.59:0)
      leg.rotation.z=.63*walk*sin(phase)
      leg.position.y=.0048*walk*Math.max(0,cos(phase))-.016*(1-cos(leg.rotation.z))-bob
    })
    boat.boat.updateMatrix()
  }
  // Idle visits still see the painted wood. Opening the journal leaves this
  // exact frame and the loaded brush where the visitor put them.
  pose(t:number,_opening=0){
    const dt=clamp(t-this.lastTime,0,.065)
    this.lastTime=t
    if(!this.active)this.scene(false,dt)
  }
  step(dt:number,still:boolean,held:boolean) {
    if(this.pending){
      this.pending.remain-=dt
      if(this.pending.remain<=0||still)this.impact()
    }
    for(const part of parts)this.art.pieces[part].tick(still?1:dt)
    this.tray?.tick(dt,still)
    this.scene(still,held||still||this.pending||this.tray?.touching?0:dt)
  }
}
