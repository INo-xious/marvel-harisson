import * as T from 'three'
import {clamp,mix,smooth,walkY} from '../geo'
import {Brush,P,rgb} from './mesh'
import type {Painter} from './shade'

const {sin,cos,PI,max}=Math
const dark='#282435',soft='#312738'

/** A short four-beat walk blends into a diagonal trot. The phase advances by
 * metres travelled so the paws can take shorter
 * steps into a turn and the cat does not run on the spot when waiting. */
export class Paws {
  private upright:T.Object3D[]
  private forward=new T.Group()
  private chest=new T.Group()
  private tail=new T.Group()
  private head:T.Object3D
  private collar:T.Object3D
  private flower:T.Object3D
  private legs:T.InstancedMesh
  private bone=new T.Object3D()
  private a=P()
  private b=P()
  private c=P()
  private up=P(0,1,0)
  private gait=0
  private blend=0
  private q=P()
  constructor(private cat:T.Group,p:Painter){
    const find=(name:string)=>cat.getObjectByName(name)!
    this.head=find('Moth · watch')
    this.collar=find('Saffron bell')
    this.flower=find('A petal in the collar')
    this.upright=cat.children.filter(o=>o!==this.head&&o!==this.collar&&o!==this.flower)
    const g=this.forward
    g.name='On four paws'
    g.visible=false
    cat.add(g)
    this.chest.name='A little stretch'
    g.add(this.chest)
    const body=new Brush()
    body.rock(dark,0,.34,-.112,.173,.169,.256,[.09,0,0],2)
    body.rock(soft,0,.372,.092,.161,.168,.23,[-.14,0,0],2)
    body.rock('#373046',0,.358,.205,.14,.15,.105,[-.023,0,0],1)
    body.rock('#d3beb1',0,.388,.29,.069,.079,.021,[-.026,0,0],1)
    body.end(p.ink('VELVET'),this.chest,'Winter coat',false)
    const joints=new T.IcosahedronGeometry(1,1)
    const values=new Float32Array(joints.getAttribute('position').count*3).fill(1)
    joints.setAttribute('color',new T.BufferAttribute(values,3))
    // Twelve moving bones and pads share one draw call.
    this.legs=new T.InstancedMesh(joints,p.ink('VELVET'),12)
    this.legs.name='Knees and toes'
    this.legs.boundingSphere=new T.Sphere(P(0,.24,0),.92)
    this.legs.instanceMatrix.setUsage(T.DynamicDrawUsage)
    g.add(this.legs)
    for(let n=0;n<4;n++){
      this.legs.setColorAt(n*3,rgb(n<2?soft:dark))
      this.legs.setColorAt(n*3+1,rgb(dark))
      this.legs.setColorAt(n*3+2,rgb(n===0?'#ffe3b1':'#252135'))
    }
    const plume=new Brush()
    this.tail.name='Tail in the air'
    this.tail.position.set(0,.35,-.284)
    this.chest.add(this.tail)
    plume.limb(dark,[P(),P(.036,.04,-.124),P(.067,.172,-.237),P(.077,.346,-.263),P(.121,.456,-.254),P(.196,.469,-.208),P(.219,.432,-.159)],[.076,.067,.06,.053,.050,.041,.023],9)
    plume.end(p.ink('VELVET'),this.tail,'Velvet curl',false)
    const contact=new Brush()
    contact.rock('#302536',0,.005,0,.164,.0055,.302,undefined,1)
    contact.end(p.ink('PLAIN'),g,'In the grass',false)
  }

  private link(i:number,a:T.Vector3,b:T.Vector3,w:number){
    const bone=this.bone,v=this.q.subVectors(b,a)
    bone.position.lerpVectors(a,b,.5)
    bone.scale.set(w,v.length()*.59,w)
    bone.quaternion.setFromUnitVectors(this.up,v.normalize())
    bone.updateMatrix()
    this.legs.setMatrixAt(i,bone.matrix)
  }

  // The paw is planted on the stance half of a cycle. Solve the intervening
  // knee in its sagittal plane, lifting both front feet on the last pounce.
  private foot(index:number,phase:number,run:number,bob:number,hop:number,k:number){
    const right=index%2===1?1:-1,fore=index<2
    const stride=phase*.5/PI+(fore?0:mix(.32,.5,run))+(right<0?.5:0)
    const u=stride-Math.floor(stride)
    const swing=sin(PI*clamp(2*u-1))
    const sweep=(u<.5?1-u*4:-cos(PI*(u*2-1)))*(.144+.083*run)*k
    const x=right*(fore?.085:.121)
    const a=this.a.set(x,(fore?.358:.345)+bob,fore?.195:-.164)
    const z=(fore?.219:-.184)+sweep+(fore?.094:-.067)*hop
    const yaw=this.cat.rotation.y,p=this.cat.position
    const terrain=walkY(p.x+cos(yaw)*x+sin(yaw)*z,p.z+cos(yaw)*z-sin(yaw)*x)
    const lift=clamp(terrain-p.y,-.079,.121)
    const c=this.c.set(x,.05+swing*(.059+.048*run)*k+lift+hop*(fore?.164:.061),z)
    const r=a.distanceTo(c)
    const elbow=Math.sqrt(max(.0001,(fore?.193:.21)**2-.25*r*r))*(fore?-1:1)
    const b=this.b.lerpVectors(a,c,.52)
    b.z+=elbow*(a.y-c.y)/r
    b.y+=elbow*(c.z-a.z)/r
    this.link(index*3,a,b,fore?.069:.096)
    this.link(index*3+1,b,c,fore?.052:.061)
    const foot=this.bone
    foot.position.copy(c);foot.position.z+=.021
    foot.scale.set(.062,.05,.084)
    foot.rotation.set(swing*.31-hop*.35,0,0)
    foot.updateMatrix()
    this.legs.setMatrixAt(index*3+2,foot.matrix)
  }

  pose(t:number,dt:number,moved:number,walking:boolean,hop:number){
    this.gait=(this.gait+moved*PI*2/.868)%(PI*2)
    const g=this.forward
    this.blend=dt?clamp(this.blend+dt*(walking||hop>0?6.8:-4.2)):0
    const k=smooth(0,1,this.blend),on=k>.036
    if(g.visible!==on){
      for(const o of this.upright)o.visible=!on
      g.visible=on
    }
    if(!on)return
    const phase=this.gait,run=smooth(.48,2.12,moved/max(.001,dt))
    const bob=(.012+.018*run)*sin(2*phase-.51)*k-.029*hop
    const body=this.chest
    body.position.y=bob-.034*(1-k)
    body.rotation.x=.022*sin(phase*2)+.105*hop
    body.rotation.y=.06*cos(phase)*k
    this.tail.rotation.y=.28*sin(4.9*t+.48*sin(phase))+.076*sin(phase)
    this.tail.rotation.x=-.312+.11*cos(phase)+.23*(1-run)
    this.tail.rotation.z=.118*sin(t*5.19)+.32*hop
    for(let i=0;i<4;i++)this.foot(i,phase,run,bob,hop,k)
    this.legs.instanceMatrix.needsUpdate=true
    this.head.position.y+=k*(-.094+bob*.52)
    this.head.position.z+=k*.179
    this.head.rotation.x+=k*(.056+.036*cos(phase*2)-.365*hop)
    this.head.rotation.z+=k*.048*sin(phase)
    this.collar.position.y+=k*(-.069+bob+.016*sin(phase))
    this.collar.position.z+=k*.165
    this.flower.position.copy(this.collar.position)
  }
}
