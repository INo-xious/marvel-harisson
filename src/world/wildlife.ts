import * as T from 'three'
import {underGlass} from './sill-light'
import {type Vec,random,height,seat,toWorld,clamp,smooth,TAU,mix} from '../geo'
import type {Painter} from './shade'
import {P,Brush,rgb} from './mesh'
import type {Garden} from './garden'
import {perch,landingYaw} from './perch'
import {Swimmer} from '../play/swimmers'
const {cos,sin,atan2,sqrt,max,min,PI}=Math

// A blue swallowtail with four scalloped wings. All six legs and the antennae
// stay on the thorax. The two wing roots oscillate independently of its body.
function swallowtail(){
 const ink='#182541',body=new Brush()
 body.limb(ink,[P(0,-.002,-.071),P(0,-.002,-.05),P(0,-.001,-.018),P(0,0,.026)],[.004,.01,.013,.014],7)
 for(let i=0;i<4;i++){
  const r=.009+.0012*i
  body.pole('#526b83',0,-.002,-.053+.011*i,r,.0022,8,[PI/2,0,0])
 }
 body.rock('#405461',0,.003,.013,.018,.019,.032,undefined,1)
 body.rock(ink,0,.003,.052,.014,.014,.014,undefined,1)
 body.limb('#332635',[P(0,0,.057),P(0,-.005,.067),P(0,-.009,.073),P(0,-.021,.075)],[.002,.0014,.0012,.0011],5)
 for(const s of [-1,1]){
  body.rock('#1c2432',s*.012,.004,.057,.0069,.0084,.007)
  body.rock('#bce2d9',s*.016,.008,.062,.0022)
  const tip=P(s*.035,.031,.092)
  body.limb(ink,[P(0,.003,.05),P(s*.016,.016,.078),tip],[.0019,.0013,.0012],4)
  body.rock('#fff0af',tip.x,tip.y,tip.z,.003,.004,.005)
  for(let j=0;j<3;j++){
   const z=.027-j*.024
   body.limb(ink,[P(s*.008,0,z*.4),P(s*.019,-.009,z*.95),P(s*.024,-perch.legs,z*1.77)],[.0021,.0017,.001],4)
  }
 }
 const wing=(side:number)=>{
  const b=new Brush(),up=P(0,1,0)
  // Veins divide the blue cells. Both colors fade into a black margin.
  const section=(rim:number[][],shade:string,light:string,y:number)=>{
   const root=P(side*.006,y,.011)
   const along=(k:number,t:number)=>P(side*rim[k][0],y,rim[k][1]).lerp(root,1-t)
   for(let i=0;i<rim.length-1;i++){
    const a=along(i,1),d=along(i+1,1)
    b.face(root,a,d,null,ink,'#283358',up)
    const c=rgb(shade,.86+.18*cos(i*7))
    const t=.82-.043*sin(i)
    for(const sign of [-1,1]){
     const pt=(v:number,u:number)=>along(i,v).lerp(along(i+1,v),u).add(P(0,.0015*sign,0))
     b.face(pt(.131,.07),pt(t,.052),pt(t+.02,.62),pt(t,.93),c,rgb(light,1.38+.3*sin(i*5)),up)
     if(i===0||i===rim.length-2)continue
     b.face(pt(.87,.15),pt(.934,.22),pt(.955,.74),pt(.895,.81),'#ffe786','#fff4ca',up)
    }
   }
  }
  section([[.017,-.035],[.041,-.087],[.075,-.118],[.1,-.114],[.121,-.155],[.127,-.095],[.16,-.08],[.171,-.046],[.149,-.003],[.078,.02]],'#244769','#98f3f5',-.004)
  section([[.016,.048],[.081,.087],[.146,.119],[.21,.133],[.214,.073],[.202,.038],[.189,.004],[.164,-.028],[.131,-.046],[.102,-.039],[.052,-.021]],'#365690','#64e3f4',.002)
  for(const [x,z] of [[.129,-.075],[.16,.072]]){
   b.rock('#18223e',side*x,.005,z,.021,.003,.019)
   b.rock('#f5bb45',side*x,.006,z,.014,.003,.014)
   b.rock(ink,side*x,.008,z,.007,.002,.007)
  }
  return b
 }
 return [body,wing(-1),wing(1)]
}
const visibleAt=(pos:T.Vector3,x:number,z:number,r=17)=>(x-pos.x)**2+(z-pos.z)**2<r*r
export class Trail{
 private parts:T.InstancedMesh[]
 // Instance zero belongs to the visitor at the sill when the garden is
 // active. The other instances can be many metres up the forest path.
 get flock():readonly T.InstancedMesh[]{return this.parts}
 private route:T.CatmullRomCurve3
 private body=new T.Object3D()
 private wing=new T.Object3D()
 private mat=new T.Matrix4()
 private pos=P()
 private next=P()
 private count=0
 private clock=0
 private arrived=false
 constructor(public p:Painter){
  const hidden=new T.Group(),layer=new T.Group()
  layer.name='The blue trail';p.scene.add(layer)
  this.parts=swallowtail().map((b,i)=>{
   const mesh=b.end(p.ink('PEARL WINGS'),hidden,'Butterfly',false)!
   const obj=new T.InstancedMesh(mesh.geometry,mesh.material,24)
   obj.name=['Body and antennae','Left wings','Right wings'][i]
   obj.frustumCulled=false;obj.count=0
   obj.instanceMatrix.setUsage(T.DynamicDrawUsage)
   underGlass(obj)
   layer.add(obj)
   return obj
  })
  this.route=new T.CatmullRomCurve3([
    [-6.64,-10.61],[-8.98,-9.3],[-9.38,-7.29],[-13.5,-6.77],[-16.93,-6.28],
    [-19.69,-6.18],[-23.5,-6.84],[-25.06,-8.19],[-27.12,-12.4],[-26.77,-18.1],
    [-27.14,-21.82],[-27.63,-24.39],[-28.09,-26.2]
  ].map(([x,z])=>P(x,height(x,z)+1.06,z)))
 }
 private place(x:number,y:number,z:number,angle:number,size:number,f:number,rest=0,pitch=-.19){
  const o=this.body,wing=this.wing,i=this.count++
  o.position.set(x,y,z)
  o.rotation.set((pitch-.18*cos(f*3.1))*(1-rest),angle,.34*sin(f*3.63)*(1-rest),'YXZ')
  o.scale.setScalar(size)
  o.updateMatrix()
  this.parts[0].setMatrixAt(i,o.matrix)
  const beat=mix(.33+.943*sin(f*23+.91*sin(f*2.36)),.81+.37*cos(f*3.33),rest)
  for(let j=1;j<=2;j++){
   wing.rotation.z=(j===1?-1:1)*beat
   wing.updateMatrix()
   this.parts[j].setMatrixAt(i,this.mat.multiplyMatrices(o.matrix,wing.matrix))
  }
  return beat
 }
 step(t:number,eye:T.Vector3,inRoom:boolean,flowers:boolean,garden:Garden,still:boolean){
  if(!flowers||inRoom){
   for(const m of this.parts)m.visible=false
   return
  }
  this.count=0
  if(!this.arrived){this.clock=t;this.arrived=true}
  const sec=t-this.clock
  const guide=garden.guide
  if(guide.active){
   // In close-up, give the pots and open flowers a clear silhouette. Come
   // to rest on the upper copper rib of the glasshouse, just above its panes.
   const v=guide.elapsed,a=v%9.6
   const rest=smooth(2.93,4.27,a)*(1-smooth(6.34,7.88,a))
   const x=mix(2.87-.426*cos(v*1.09)+.16*sin(v*1.66),perch.x,rest)
   const y=mix(1.633+.017*sin(v*3.59),perch.y+perch.legs*perch.scale,rest)+.139*sin(PI*rest)
   const z=mix(-.045+.09*cos(v*1.81),perch.z,rest)
   const at=guide.position.set(...toWorld('library',[x,y,z]))
   // Pull up on approach so the blue wing cells read against the glass.
   // The wings keep beating while the body waits for a pointing visitor.
   const age=garden.lastCut(t)
   const vis=still||age<0||v>.41?1:smooth(0,.38,age)
   // Once the feet touch, only the wings move. Keep the tongue at the dew.
   const angle=mix(.31+.47*sin(v*1.53),landingYaw,rest)
   guide.stroke=this.place(at.x,at.y,at.z,angle,perch.scale*vis,still?0:t,rest,-.73)
   guide.landed=rest===1
  }else if(visibleAt(eye,-6,-11.5,14)){
   // The first visitor arrives once the shears close. Float down to the lip
   // of a pot. Stay grounded for part of a beat, then take off again.
   const age=garden.lastCut(t),v=age<0?8+t:age
   const a=(v+.65)%9.6,rest=smooth(2.46,3.53,a)*(1-smooth(5.3,6.4,a))
   const flying=1-rest
   const x=garden.perch+(.46*cos(v*1.36)-.039)*flying
   const y=.507+(.643+.124*sin(v*4.42)+.102*cos(v*.84))*flying
   const z=.633+(.124*cos(1.47*v)-.118)*flying
   const [X,Y,Z]=toWorld('library',[x,y,z])
   const vis=still||age<0?1:smooth(.077,.548,age)
   this.place(X,Y,Z,.81+flying*1.14*cos(1.57*v),.84*vis,v,rest)
  }
  // Arc length spacing lets the flock lead along the actual switchback.
  for(let i=0;i<14;i++){
   const v=t+i*5.76
   const u=(1+i/14+sec*.035+.02*sin(i*11)+.009*sin(.73*v))%1
   const a=this.route.getPointAt(u,this.pos)
   if(!visibleAt(eye,a.x,a.z,14))continue
   const f=smooth(.0,.045,u)*smooth(1,.954,u)
   const b=this.route.getTangentAt(u,this.next)
   const offset=.369*cos(v*2.01)+.13*sin(.64*v)
   const x=a.x+offset*b.z,z=a.z-offset*b.x
   const h=a.y+.2*sin(v*3.27)+.148*sin(.73*v)+.072*cos(v*7.28)
   this.place(x,h,z,atan2(b.x,b.z)+.5*cos(v*.98),(.72+.158*sin(i*47.21))*f,v)
  }
  for(let i=0;i<3;i++){
   const f=t*.66+2.4*i,x=3.61+1.62*sin(f),z=-5.36+1.03*cos(f)
   if(visibleAt(eye,x,z,12))this.place(x,1.71+.28*sin(f*3.64),z,f+PI*.5,.66,f*1.6)
  }
  for(const m of this.parts){m.visible=!!this.count;m.count=this.count;m.instanceMatrix.needsUpdate=m.visible}
 }
}

// A visitor can spot the same fin shape from the bank before ever casting.
// The casting simulation takes over once the rod comes into view.
export class MoonPool{
 private root=new T.Group()
 private koi:Swimmer
 private glints?:T.InstancedMesh
 private bead=new T.Object3D()
 private ripple:T.Mesh<T.RingGeometry,T.MeshBasicMaterial>
 constructor(private art:Painter){
  const group=this.root
  art.scene.add(group)
  group.name='Silver pool'
  this.koi=new Swimmer(3,{art,group,own:g=>g})
  this.koi.mesh.scale.setScalar(.975)
  this.ripple=new T.Mesh(new T.RingGeometry(.72,.75,34),
    new T.MeshBasicMaterial({color:'#d6efff',transparent:true,opacity:.29,depthWrite:false}))
  this.ripple.rotation.x=-PI/2;this.ripple.renderOrder=4
  group.add(this.ripple)
 }
 // A match cut brings us down to the actual water. The leap slows to
 // two thirds speed. Velocity and tangent meet at both surface contacts.
 private breach({age,pond,still}:import('../play/moonlight').Reflection,marks:T.Vector3[]){
  const fish=this.koi,m=fish.mesh
  const t=(age-1.633)*.686,duration=.694,gravity=9.81,v=2.32
  const wet=t<0?-t:t>duration?t-duration:0
  const dir=pond?-1:1
  const along=dir*v*(clamp(t,0,duration)-duration*.5+(t<0?-1:1)*(.17*wet+.83*(1-Math.exp(-3.59*wet))/3.59))
  const up=.5*gravity*duration
  const y=wet?-.66*(1-Math.exp(-wet*up/.66)):t*(up-.5*gravity*t)
  const vy=wet?(t<0?up:-up)*Math.exp(-wet*up/.66):up-gravity*t
  const vx=v*(.17+.83*Math.exp(-3.59*wet))
  m.position.set(pond?24.62+along:8.31+.069*sin(t*7),y,pond?-12.94+.101*sin(t*7):.53+along)
  m.rotation.set(.269*sin(t*9),pond?PI:-PI*.5,atan2(vy,vx),'YZX')
  m.scale.setScalar(1.192)
  fish.bend(t*10.74,.52+.32*sin(t*8),clamp(y*9+.41))
  this.ripple.visible=false
  const splash=this.glints??=this.spray()
  let j=0
  for(let k=0;k<2;k++){
   const local=dir*v*(k-.5)*duration,delta=t-k*duration+.08
   const h=marks[k].set(pond?24.62+local:8.31,pond?-12.94:.53+local,delta*1.28)
   if(delta<0||delta>.691||still)continue
   for(let i=0;i<29;i++){
    const a=i*2.39997,u=delta-.032*(1+sin(a*7))
    if(u<0)continue
    const rising=(k?2.39:1.89)+.792*sin(i*.753)
    const top=u*(rising-.5*gravity*u)
    if(top<0)continue
    const r=u*(.369+.931*(1+sin(i*2.773))*.5)
    const b=this.bead
    b.position.set(h.x+r*cos(a),top,h.y+r*sin(a))
    b.scale.set(.012,.018+.013*Math.abs(rising-gravity*u),.012)
    b.rotation.set(.518*sin(a),0,-.554*cos(a))
    b.updateMatrix()
    splash.setMatrixAt(j++,b.matrix)
   }
  }
  splash.visible=!!j;splash.count=j;splash.instanceMatrix.needsUpdate=true
 }
 private spray(){
  const drops=new T.InstancedMesh(new T.IcosahedronGeometry(1),this.art.ink('WET'),58)
  drops.name='Moonlit spray'
  drops.frustumCulled=false
  for(let i=0;i<58;i++)drops.setColorAt(i,rgb(i%3?'#9defff':'#fff5bb',1.71))
  this.root.add(drops)
  return drops
 }
 step(t:number,eye:T.Vector3,active:boolean,scene:import('../play/moonlight').Reflection|undefined,marks:T.Vector3[]){
  for(const point of marks)point.z=-1
  if(this.glints)this.glints.visible=false
  const pond=visibleAt(eye,24.62,-12.94,10)
  this.root.visible=active&&(pond||visibleAt(eye,8.31,.53,15))
  if(!this.root.visible)return
  if(scene)return this.breach(scene,marks)
  const m=this.koi.mesh,u=t*.426
  m.scale.setScalar(.975)
  const x=1.37*sin(u)+.32*cos(u*2),z=1.54*cos(u)+.15*sin(u*3)
  const a=1.37*cos(u)-.64*sin(u*2),b=-1.54*sin(u)+.45*cos(u*3)
  const breath=(1+sin(t*1.38))*.5
  m.position.set(pond?24.62+x:8.31-z,-.264+.169*breath,pond?-12.94+z:.53+x)
  m.rotation.set(0,pond?-atan2(b,a):-atan2(a,-b),.083*cos(t*1.38),'YXZ')
  this.koi.bend(6.84*t+.73*sin(t*1.28),.664+.196*sin(t))
  const f=t*1.38/TAU+.76
  const age=f-Math.floor(f)
  if(age<.39){
   const U=u-age*TAU*.426/1.38
   const dx=1.37*sin(U)+.32*cos(2*U),dz=1.54*cos(U)+.15*sin(3*U)
   this.ripple.position.set(pond?24.62+dx:8.31-dz,.036,pond?-12.94+dz:.53+dx)
  }
  this.ripple.visible=age<.39
  this.ripple.scale.setScalar(.127+age*1.63)
  this.ripple.material.opacity=.43*(1-smooth(.02,.38,age))
 }
}
