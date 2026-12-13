import * as T from 'three'
import {random,stream,halfWidth,TAU,mix,smooth,clamp} from '../geo'
import {P,Brush,rgb} from './mesh'
import type {Painter} from './shade'
const {cos,sin,PI}=Math

// The same two waves appear in the river vertex program.
export const surface=(x:number,z:number,t:number)=>.011*(sin(2.6*x-4.1*z-t)+sin(5.9*z+1.1*x+.81*t))
function leafShape(){
 const b=new Brush()
 for(const side of [-1,1]){
  const a=P(-.11,0,0),mid=P(.028,.015,0),c=P(.115,.024,0),d=P(-.02,.01,.045*side)
  b.face(a,mid,c,d,'#b7b5a3','#fffbd4',P(0,1,0))
  b.face(mid,d,P(.082,.013,.034*side),c,'#e4dcaa','#bdae78',P(0,1,0))
 }
 b.face(P(-.158,0,0),P(-.081,.011,.004),P(.051,.019,.003),P(-.082,.01,-.004),'#775431')
 return b
}

function lantern(p:Painter){
 const a=new Brush(),g=new Brush(),o=new T.Group()
 const oak='#612d25',gold='#df9156',coral='#a73829'
 a.pole(oak,0,.041,0,.238,.083,8)
 a.pole(gold,0,.066,0,.236,.015,8)
 a.pole(coral,0,.095,0,.182,.038,6)
 // Six paper faces with a tiny cut-out star and a copper cap.
 for(let j=0;j<6;j++){
  const q=j*PI/3,x=.164*sin(q),z=.164*cos(q),h=q+PI/6
  a.pole(oak,x,.256,z,.009,.334,5)
  a.rock(coral,.138*sin(h),.241,.138*cos(h),.036,.054,.007,[0,h,0])
  a.rock(gold,.144*sin(h),.241,.144*cos(h),.015,.031,.004,[0,h,0])
 }
 g.pole('#ffd681',0,.249,0,.157,.297,6)
 a.pole(coral,0,.402,0,.181,.035,6)
 a.pole(gold,0,.42,0,.18,.012,6)
 a.limb(oak,[P(0,.428,0),P(0,.59,0)],[.076,.01],6)
 a.rock('#f9b349',0,.476,0,.039,.052,.039)
 a.end(p.ink(),o,'Cedar and copper',false)
 g.end(p.ink('GLOW'),o,'Milk paper',false)
 return o
}
export class Drift{
 private foil:T.InstancedMesh
 private paper:T.Group[]
 private stem=new T.Object3D()
 private lights:ReturnType<Painter['lamp']>[]
 private brush=Array.from({length:84},(_,k)=>{
  const r=random(728424+(k+4)*2743),speed=r.range(.358,.775)
  return {a:r.next(),s:r.range(.48,.99),r:r.range(0,TAU),pace:speed,b:r.range(-1,1)}
 })
 constructor(public paint:Painter){
  const leaf=leafShape().end(paint.ink(),new T.Group(),'One leaf',false)!
  this.foil=new T.InstancedMesh(leaf.geometry,leaf.material,this.brush.length)
  this.foil.name='Leaves on the current';this.foil.frustumCulled=false
  this.foil.instanceMatrix.setUsage(T.DynamicDrawUsage)
  const choices=['#ffd166','#c6631e','#c4d456','#dad778','#f09f39','#dedf6f']
  for(let i=0;i<this.brush.length;i++)this.foil.setColorAt(i,rgb(choices[i%choices.length]))
  paint.scene.add(this.foil)
  const first=lantern(paint)
  this.paper=[first,first.clone(),first.clone()]
  this.lights=this.paper.map((g,i)=>{
   paint.scene.add(g)
   g.name='Lantern '+(i+1)
   return paint.lamp([0,0,0],0)
  })
 }
 update(t:number,eye:T.Vector3,indoors:boolean,celebrate:boolean,day:number){
  const S=this.stem,m=this.foil
  m.visible=!indoors&&eye.z>-18
  if(m.visible){
   const count=this.brush.length
   for(let i=0;i<count;i++){
    const {a,s,r,pace,b}=this.brush[i],eddy=i<28
    let x=0,z=0,life=1,twist=r+.27*t+.71*sin(t*.58+r)
    if(eddy){
     // Two little rotating pockets form on the lee side of the slate.
     const f=(a+pace*t*.047)%1,angle=r+4.2*PI*f
     const slow=smooth(0,.58,f),e=i<14?1:-1
     x=mix(-21.26,-20.43+e*.13,slow)+.44*cos(angle)
     z=mix(e*.81,e>0?2.49:-2.27,slow)+.42*sin(angle)
     twist+=angle*.96
     life=smooth(0,.12,f)*smooth(1,.853,f)
    }else{
     const f=(a+pace*t/54)%1
     x=f*54-20
     const across=.166*cos(t*.83+r)+Math.sign(b)*Math.sqrt(Math.abs(b))*(halfWidth(x)-.56)
     z=stream(x)+across
     life=smooth(0,.054,f)*smooth(1,.933,f)
     twist+=sin(x*.36+r)
    }
    S.position.set(x,surface(x,z,t)+.013,z)
    S.rotation.set(.043*sin(r+t),twist,.062*cos(t*.47+r),'YXZ')
    S.scale.setScalar(life*s)
    S.updateMatrix();m.setMatrixAt(i,S.matrix)
   }
   m.instanceMatrix.needsUpdate=true
  }
  for(let i=0;i<3;i++){
   const item=this.paper[i],light=this.lights[i]
   const shine=smooth(.67,.89,day)
   item.visible=celebrate&&shine>0&&!indoors
   const halo=this.paint.uniforms.launches.value[i]
   if(!item.visible){light.power=halo.z=0;continue}
   // They are moored near the bank by the bridge. The launches keep a safe
   // distance from all three fishing lanes and the moving star pattern.
   const x=[4.67,6.1,11.42][i]+.39*sin(.217*t+i*2.91),z=stream(x)+[2.61,-2.57,1.54][i]+.21*cos(.394*t+i)
   item.position.set(x,surface(x,z,t)-.013,z)
   item.rotation.set(.039*cos(t*1.1+i),i+.26*sin(.31*t+2*i),.056*sin(t*1.8-i))
   item.scale.setScalar(shine*(i===1?.79:.93))
   light.p.set(x,.282,z)
   light.power=.48*shine
   halo.set(x,z,light.power)
  }
 }
}
