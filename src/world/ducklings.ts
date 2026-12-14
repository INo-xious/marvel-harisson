import * as T from 'three'
import {smooth,clamp,type Pair} from '../geo'
import {P} from './mesh'
import {Animal} from './animal'
import {surface} from './drift'
import type {Painter} from './shade'

const {sin,cos,atan2,hypot,PI}=Math
const cream='#fff0be',burnt='#974521',coal='#24182a',plum='#46243a'
const marks:Pair[]=[
 [9.37,2.051],[6.63,2.241],[4.73,2.322],[3.217,2.187],[1.402,1.363],[-.63,.858],
 [-3.523,.523],[-6.084,.178],[-8.263,.076],[-10.781,.489],[-12.963,.075],
 [-13.48,-.907],[-12.625,-1.834],[-10.007,-2.338],[-6.11,-2.263],[-2.241,-1.439],
 [.799,-.584],[2.45,-.149],[3.529,-.022],[5.99,-.268],[9.571,-.68],[12.841,-.124],
 [14.678,.832],[14.388,2.106],[12.338,2.491]
]
const loop=new T.CatmullRomCurve3(marks.map(([x,z])=>P(x,0,z)),true)
loop.arcLengthDivisions=390
const metres=loop.getLength()
const look=P()
const spreads=[0,.162,-.104,.041],delays=[0,.76,1.311,1.887]
export const duckLap=metres
export function channel(distance:number,index:number,out:T.Vector3,t:number){
 const f=(distance-delays[index])/metres+1
 const sample=f-Math.floor(f)
 loop.getPointAt(sample,out)
 loop.getPointAt((sample+.002)%1,look)
 const a=atan2(look.z-out.z,look.x-out.x)
 const narrow=1-smooth(.5,1.7,Math.abs(out.x-3.4))
 const wobble=sin(t*1.93-2.47*index)*.043
 const lateral=(spreads[index]+wobble)*(1-.47*narrow)
 out.x-=sin(a)*lateral
 out.z+=cos(a)*lateral
 return a
}

// The parent and the brood share the same centreline. Each duckling gets
// the earlier heading at its own place on the turn under the bridge.
function duck(art:Painter,index:number){
 const adult=index===0
 const rig=new Animal()
 const down=adult?'#ac592a':index===2?'#f9ad3e':'#ffd862'
 const bill=adult?'#ef5427':'#fa8931'
 const body=rig.part(rig.root,0,.053,0,b=>{
  b.rock(cream,-.019,-.021,0,.326,.144,.162,undefined,1)
  b.rock(down,-.031,.031,0,.329,.146,.174,[0,0,-.024],1)
  b.rock(adult?plum:cream,.149,.044,0,.153,.154,.152,undefined,1)
  b.rock(adult?'#226258':burnt,-.096,.096,0,.242,.102,.145,[0,0,-.203],1)
  for(const s of [-1,1]){
   const z=.126*s
   b.rock(adult?'#3d2842':burnt,-.093,.061,z,.236,.102,.061,[0,-.173*s,-.064],1)
   b.rock(adult?'#367e75':down,-.143,.093,z,.192,.067,.06,[0,-.168*s,-.185],1)
   b.rock(cream,-.167,.061,.18*s,.124,.018,.012,[0,-.17*s,-.209],0)
   if(adult){
    // Two swept, folded sails and the pair of fine white wing bars.
    b.rock(burnt,-.216,.159,z,.086,.164,.03,[.21*s,0,.564],1)
    b.rock('#ee8632',-.21,.159,z*1.15,.081,.149,.028,[.21*s,0,.564],1)
    for(let j=0;j<3;j++)b.bar('#ffc55a',P(-.131,.076,.148*s),P(-.236-j*.032,.277-.03*j,.172*s),.006,.004,4)
    for(let j=0;j<2;j++)b.rock(cream,.027+.04*j,.053,.182*s,.013,.073,.014,[0,0,-.393])
   }
  }
 })
 const tail=rig.part(body,-.241,.067,0,b=>{
  for(let i=-1;i<=1;i++)
   b.rock(adult?plum:down,-.051,.04,.047*i,.129,.046,.043,[0,.23*i,-.23],1)
 })
 const head=rig.part(body,.174,.124,0,b=>{
  b.rock(cream,0,.072,0,.113,.133,.11,undefined,1)
  b.rock(down,.013,.129,0,.133,.123,.124,undefined,2)
  b.rock(cream,.057,.103,0,.112,.089,.107,undefined,1)
  b.rock(adult?'#245f5c':'#713926',-.038,.188,0,.155,.071,.112,[0,0,.225],1)
  b.rock(adult?'#243044':burnt,-.098,.145,0,.127,.071,.085,[0,0,.38],1)
  if(adult)b.rock('#d67b27',-.072,.029,0,.142,.09,.118,[0,0,.421],1)
  for(const s of [-1,1]){
   b.rock(cream,.008,.174,.094*s,.141,.039,.023,[0,0,-.249],1)
   b.rock(adult?burnt:'#8f5124',.015,.123,.109*s,.106,.025,.024,[0,0,.222])
   b.rock(coal,.073,.142,.113*s,.027,.029,.022,undefined,1)
   b.rock('#fffbea',.081,.154,.129*s,.008)
   if(adult)for(let j=0;j<3;j++){
    b.rock(j===0?'#ed9b44':'#c06828',-.063-.036*j,.068-.008*j,.103*s,.032,.095,.026,[0,0,-.651],1)
   }
  }
  b.rock(bill,.178,.097,0,.087,.031,.064,[0,0,-.084],1)
  b.rock('#ffb23e',.214,.086,0,.052,.017,.061,[0,0,-.042],1)
  b.rock(burnt,.194,.117,.031,.009)
  b.rock(burnt,.194,.117,-.031,.009)
 })
 const feet=[-1,1].map(s=>rig.part(body,0,-.058,s*.088,b=>{
  b.bar(bill,P(),P(-.066,-.098,0),.023,.016)
  b.rock(bill,-.041,-.117,0,.087,.021,.048,[0,0,.39])
 }))
 const mesh=rig.mount(art,adult?'River mandarin':'Duckling '+index,.662)
 const size=adult?1.09:.567+index*.024
 mesh.scale.setScalar(size)
 return {mesh,size,step:(t:number,a:number,dive:number,pace:number)=>{
  const f=t*8.7+index*2.9
  const feed=(.5+.5*cos(t*.637+1.4*index+2.07))**38*(1-dive)
  const turn=.473*sin(t*1.28+.84*index)*(.5+.5*sin(.83*t+index))
  mesh.rotation.y=-a-.05*sin(f*.5)
  body.rotation.set(.062*sin(f),0,.023*sin(f*.5)-.47*feed-.71*sin(PI*dive))
  head.rotation.set(.093*sin(f*.5),turn,-.126+.097*sin(t*3.51+index)-.973*feed,'YXZ')
  head.position.y=.124-.067*feed
  tail.rotation.z=-.07-.21*feed+.117*sin(t*5.09+index)
  for(let i=0;i<2;i++)feet[i].rotation.z=(i?1:-1)*sin(f)*pace*.683
  rig.pose()
 }}
}

// A narrow, broken V on the same two waves as the water. One buffer
// holds every wake. It is never drawn into the reflection itself.
function wakes(art:Painter){
 const n=24,count=2*(n+1)*8
 const sheet=new T.BufferGeometry()
 const xyz=new T.BufferAttribute(new Float32Array(3*count),3).setUsage(T.DynamicDrawUsage)
 const rgb=new T.BufferAttribute(new Float32Array(4*count),4).setUsage(T.DynamicDrawUsage)
 const faces:number[]=[]
 for(let strip=0;strip<8;strip++)for(let j=0;j<n;j++){
  const k=2*(strip*(n+1)+j)
  faces.push(k,k+1,k+2,k+2,k+1,k+3)
 }
 sheet.setAttribute('position',xyz);sheet.setAttribute('color',rgb);sheet.setIndex(faces)
 const ink=new T.MeshBasicMaterial({vertexColors:true,depthWrite:false,transparent:true,side:T.DoubleSide})
 ink.forceSinglePass=true
 const mesh=new T.Mesh(sheet,ink)
 mesh.name='Wakes of the passing family'
 mesh.renderOrder=3
 sheet.boundingSphere=new T.Sphere(P(),5)
 art.scene.add(mesh)
 return {mesh,draw(i:number,p:T.Vector3,a:number,size:number,t:number,strength:number){
  const dx=cos(a),dz=sin(a)
  for(let k=0;k<2;k++)for(let j=0;j<=n;j++){
   const r=j/n,u=r*1.462
   const v=.097+.364*Math.sqrt(r)+.118*r
   const phase=13.52*r-2.47*t+1.65*i+k
   const width=.013+.012*cos(phase+.39)+.008*sin(PI*r)
   const alpha=strength*(1-r)**1.73*smooth(0,.14,r)*(.67+.231*cos(phase))
   for(let lane=0;lane<2;lane++){
    const m=((i*2+k)*(n+1)+j)*2+lane
    const side=(v+.011*sin(phase)+width*lane)*(k?1:-1)
    const x=p.x+size*((.153-u)*dx-side*dz),z=p.z+size*((.153-u)*dz+side*dx)
    xyz.setXYZ(m,x,surface(x,z,t)+.008,z)
    rgb.setXYZW(m,.51,.94,.895,alpha*(lane?.28:1))
   }
  }
 },flush(){
  xyz.needsUpdate=rgb.needsUpdate=true
 }}
}

export class Ducklings{
 private flock:ReturnType<typeof duck>[]
 private wakes:ReturnType<typeof wakes>
 private diving=[0,0,0,0]
 private last=-1
 private p=P()
 private leader=P()
 constructor(art:Painter){
  this.wakes=wakes(art)
  this.flock=delays.map((_,index)=>duck(art,index))
 }
 step(time:number,eye:T.Vector3,inside:boolean,still:boolean,night:number,sail?:T.Vector3){
  // An arc-length clock keeps the last chick from overtaking on bends.
  const dt=this.last<0?0:clamp(time-this.last,0,.12)
  this.last=time
  const metres=(2.561+.741*time+.41*sin(.496*time))%duckLap
  channel(metres,0,this.leader,time)
  const distance=eye.distanceTo(this.leader)
  const visible=!inside&&distance<28
  const wake=this.wakes.mesh
  wake.visible=visible
  if(!visible){
   for(const f of this.flock)f.mesh.visible=false
   return
  }
  wake.geometry.boundingSphere!.center.copy(this.leader)
  const pace=still?0:.745+.203*cos(.496*time)
  const strength=(1-smooth(13,25,distance))*(1-.73*smooth(.44,.91,night))
  const shrink=1-smooth(20,28,distance)
  wake.visible=strength>.003
  for(let i=0;i<this.flock.length;i++){
   const f=this.flock[i],p=this.p
   const a=channel(metres,i,p,time)
   const depth=sail?1-smooth(.992,2.693,hypot(sail.x-p.x,sail.z-p.z)):0
   this.diving[i]+= (depth-this.diving[i])*(still?1:1-Math.exp(-dt*(depth>this.diving[i]?19:4)))
   const dive=this.diving[i]
   f.mesh.visible=true
   f.mesh.position.set(p.x,surface(p.x,p.z,time)+f.size*(.005*sin(time*4.381+i)-dive*.85),p.z)
   f.mesh.scale.setScalar(f.size*shrink)
   f.step(time,a,dive,pace)
   if(wake.visible)this.wakes.draw(i,p,a,f.size,time,strength*(1-dive)*(.56+.44*pace))
  }
  if(wake.visible)this.wakes.flush()
 }
}
