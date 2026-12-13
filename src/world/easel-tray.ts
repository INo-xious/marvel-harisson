import * as T from 'three'
import { clamp, mix, random, smooth, type Pair } from '../geo'
import { pigments } from '../play/paintbox'
import { brass, group, leaf, light, rim, stud } from './easel-carving'
import { beside } from './easel-frame'
import { Brush, P, rgb, type Paint } from './mesh'
import type { Varnish } from './easel-ink'

const {sin,cos,PI}=Math
const spots:Pair[]=[
  [-.166,.069],[-.032,.079],[.1,.071],[.224,.056],
  [.218,-.081],[.085,-.067],[-.043,-.068],[-.17,-.071],
]
function palette() {
  const b=new Brush(),r=random(519143),outline:T.Vector2[]=[],hole:T.Vector2[]=[]
  const path=new T.SplineCurve([
    [-.307,.018],[-.299,.067],[-.226,.127],[-.087,.167],[.071,.172],[.218,.141],
    [.297,.067],[.316,-.013],[.294,-.101],[.232,-.156],[.134,-.165],[.05,-.143],
    [-.054,-.136],[-.155,-.15],[-.239,-.128],[-.291,-.083],[-.315,-.023],[-.307,.018],
  ].map(([x,y])=>new T.Vector2(x,y)))
  outline.push(...path.getPoints(88).slice(0,-1))
  for(let i=0;i<32;i++){
    const a=2*PI*i/32
    hole.push(new T.Vector2(-.253+.031*cos(a)-.008*sin(a),-.017+.045*sin(a)))
  }
  const xy=outline.concat(hole)
  const p=(i:number,z:number)=>P(xy[i].x,xy[i].y,z)
  for(const [i,j,k] of T.ShapeUtils.triangulateShape(outline,[hole])){
    b.face(p(i,0),p(j,0),p(k,0),null,'#cd8955')
    b.face(p(k,-.021),p(j,-.021),p(i,-.021),null,'#7d4931')
  }
  const slope=(a:T.Vector2,start:number,end:number,inside:boolean)=>{
    const factor=inside?-1:1
    const u=inside?[-.253,-.017]:[0,0]
    const dir=new T.Vector2(a.x-u[0],a.y-u[1]).normalize().multiplyScalar(factor)
    return P(a.x+dir.x*start,a.y+dir.y*start,end)
  }
  for(const edge of [outline,hole]){
    const inner=edge===hole
    for(let i=0;i<edge.length;i++){
      const a=edge[i],d=edge[(i+1)%edge.length]
      const finish=[
        [-.002,.0003,'#f5bf79'],[.002,-.002,'#da8751'],[.006,-.006,'#a25739'],
        [.006,-.015,'#7c3925'],[.005,-.017,'#f1ab5b'],[0,-.021,'#562b23'],
      ] as const
      for(let j=1;j<finish.length;j++){
        const [u,v,c]=finish[j-1],[w,h]=finish[j]
        b.face(slope(a,u,v,inner),slope(d,u,v,inner),slope(d,w,h,inner),slope(a,w,h,inner),c)
      }
      if(inner)b.bar(light,slope(a,-.005,.0008,inner),slope(d,-.005,.0008,inner),.0017)
      else b.bar('#763e2e',slope(a,-.005,.0008,inner),slope(d,-.005,.0008,inner),.0013)
    }
  }
  // Fine streaks in the exposed end grain between the wells.
  for(let j=0;j<130;j++){
    const x=r.range(-.182,.261),y=r.range(-.114,.121)
    const w=r.range(.004,.075),h=r.range(.00045,.002)
    if(Math.abs(x+w)>.25||Math.hypot(x,y*1.8)>.278)continue
    b.face(P(x,y,.0001),P(x+w*.4,y+h,.00015),P(x+w,y-.002,.0001),null,r.pick(['#e19e64','#b66e42','#da8f54']))
  }
  return b
}

// A coiled dab of thick colour with a lifted peak and a translucent stain
// left by the last pull of the bristles. The highlights move with the plate.
function dollop(b:Brush,x:number,y:number,colour:Paint,i:number){
  const r=random(3341+i),n=25
  stud(b,'#884431',x,y,.002,.049,n,.003)
  stud(b,'#ffcf85',x,y,.003,.046,n,.004)
  stud(b,rgb(colour,.64),x,y,.006,.043,n,.003)
  const tip=r.range(-2.7,2.7)
  const vertex=(j:number,f:number)=>{
    const t=j*2*PI/n+f*.3
    const spread=1.68+.13*cos(t*5+i)+.087*sin(t*3-i*.45)
    const radius=.026*(1.02-f)*spread
    const p=f*f*f
    return P(x+radius*cos(t)+.011*p*cos(tip),y+radius*sin(t)+.009*p*sin(tip),
      .007+.021*Math.sqrt(f)+.007*p+.004*sin(14*f+t*2)*f)
  }
  for(let j=0;j<n;j++)for(let k=0;k<7;k++){
    const f=k/7,d=(k+1)/7
    b.face(vertex(j,f),vertex(j+1,f),vertex(j+1,d),vertex(j,d),rgb(colour,1.02+.16*f))
  }
  stud(b,rgb(colour,1.18),x+.011*cos(tip),y+.009*sin(tip),.033,.003)
  for(let k=0;k<9;k++){
    const a=r.range(0,2*PI),w=r.range(.047,.06),z=r.range(.0008,.0036)
    stud(b,rgb(colour,r.range(.68,1.07)),x+w*cos(a),y+w*sin(a),.002,z,6,.002)
  }
  for(let k=0;k<4;k++){
    const a=tip+r.range(-1,1),d=r.range(.012,.024)
    leaf(b,rgb(colour,r.range(.68,.96)),x+.04*cos(a),y+.04*sin(a),.0025,d*cos(a),d*sin(a),.002)
  }
}

// Revolved profile, axis pointing from the wet tip towards the handle.
function spindle(b:Brush,profile:[number,number,Paint][],n=14){
  const p=(j:number,row:number)=>P(profile[row][1]*cos(j*PI*2/n),profile[row][0],profile[row][1]*sin(j*PI*2/n))
  for(let k=1;k<profile.length;k++)for(let j=0;j<n;j++)
    b.face(p(j,k-1),p(j+1,k-1),p(j+1,k),p(j,k),profile[k-1][2],profile[k][2])
}

export class Palette {
  readonly group:T.Group
  readonly wells:T.Mesh[]=[]
  readonly points=spots.map(([x,y])=>P(x,y,.029))
  private marker:T.Group
  private originPose=P()
  private pose=new T.Euler()
  private opening=1
  readonly brush:T.Group
  private hair:T.Group
  private shaft:T.Group
  private ready=-1
  private side=false
  private selected=0
  private pending?:number
  private clock=0
  private duration=0
  private bend=0
  private moving=false
  private returning=false
  private contacting=false
  private origin=P()
  private goal=P()
  private last=P()
  private direction=P()
  private bed=P()
  private prevDir=P()
  private up=P(0,1,0)
  get inUse(){return this.moving}
  get touching(){return this.moving&&this.contacting}
  constructor(private parent:T.Group,private paint:Varnish) {
    const g=this.group=group(parent,'The painter’s palette')
    const b=palette()
    b.end(paint.fixed,g,'Polished maple and thumb hole',false)
    for(const [i,[name,colour]] of pigments.entries()){
      dollop(b,...spots[i],colour,i)
      this.wells.push(b.end(paint.gilt,g,name,false)!)
    }
    const marker=this.marker=group(g,'Chosen paint')
    rim(b,'#4b2218',0,0,.003,.056,.006)
    rim(b,'#fff6c0',0,0,.007,.056,.0046)
    for(const a of [0,PI/2,PI,PI*1.5])stud(b,light,.056*cos(a),.056*sin(a),.008,.004,8,.003)
    b.end(paint.gilt,marker,'Illuminated ring',false)
    const brush=this.brush=group(parent,'Sable brush')
    const hair=this.hair=group(brush,'Flexible bristles')
    spindle(b,[[0,.00015,'#cecebe'],[.006,.006,'#f4efce'],[.014,.009,'#fff9e7'],[.02,.011,'#d4b6a1'],[.026,.0116,'#a7794a']])
    b.end(paint.dip,hair,'Loaded tip',false)
    spindle(b,[[.0259,.01162,'#84533e'],[.035,.0114,'#c2824a'],[.053,.0105,'#744132'],[.058,.01,'#422722']])
    for(let i=0;i<11;i++){
      const a=i*2*PI/11
      b.bar('#e3ab64',P(.009*cos(a),.052,.009*sin(a)),P(.0118*cos(a),.033,.0118*sin(a)),.0007)
      b.bar('#804225',P(.0101*cos(a),.044,.0101*sin(a)),P(.0118*cos(a),.02,.0118*sin(a)),.00058)
    }
    b.end(paint.fur,hair,'Fine hairs',false)
    const shaft=this.shaft=group(brush,'Handle')
    spindle(b,[[0,.0112,brass],[.002,.0118,light],[.009,.0117,'#bc7540'],[.012,.0119,'#5b3121'],
      [.014,.0125,light],[.016,.0125,brass],[.019,.0114,'#a35d2e'],[.051,.0128,'#efbb64'],[.055,.0139,light],[.058,.0139,'#b67335'],
      [.059,.0129,'#213d46'],[.068,.0129,'#156067'],[.091,.0151,'#05847e'],[.095,.0154,brass],[.098,.0157,brass],[.099,.0154,'#026761'],
      [.103,.0155,brass],[.104,.0155,light],[.106,.0155,'#116a63'],[.142,.0148,'#154c52'],
      [.27,.009,'#103440'],[.287,.008,'#276867'],[.288,.0084,light],[.305,.0072,brass],[.309,.002,light]])
    for(let i=0;i<3;i++){
      const a=i*PI*2/3
      b.bar('#5aac93',P(.015*cos(a),.116,.015*sin(a)),P(.0116*cos(a),.214,.0116*sin(a)),.0018)
    }
    b.end(paint.fur,shaft,'Copper ferrule and green lacquer',false)
    g.visible=brush.visible=false
  }

  rearrange(width:number,height:number,index=this.selected) {
    this.side=beside(width,height)
    const g=this.group
    if(this.side){
      g.position.set(.551,-.004,.317)
      g.rotation.set(-.024,-.16,-1.54)
      g.scale.setScalar(.829)
    }else{
      g.position.set(-.01,-.414,.421)
      g.rotation.set(-.155,-.022,-.057)
      g.scale.setScalar(.84)
    }
    g.visible=this.brush.visible=true
    this.originPose.copy(g.position)
    this.pose.copy(g.rotation)
    this.opening=1
    g.updateWorldMatrix(true,true)
    this.select(index,true)
  }
  present(progress:number) {
    if(this.opening===progress)return
    this.opening=progress
    const g=this.group,t=1-smooth(0,1,progress)
    g.position.copy(this.originPose)
    g.position.y-=t*(this.side?.141:.058)
    g.position.x-=t*.028
    g.rotation.copy(this.pose)
    g.rotation.x-=t*.234
    g.rotation.z+=t*(this.side?-.206:.092)
    g.updateWorldMatrix(true,true)
    this.select(this.selected,true)
  }
  hide(){
    this.group.visible=this.brush.visible=false
    this.paint.tip.value.set(0,0,3)
    this.paint.handle.value.set(0,0,3)
    this.ready=-1
  }
  well(i:number){return this.points[i].clone().applyMatrix4(this.group.matrix)}
  private rest(){
    // The narrow strip of clean maple between the pigments. This keeps the
    // handle within reach after a dip, even at the foot of a phone screen.
    this.bed.set(1,-.032,.008).transformDirection(this.group.matrix)
    return P(-.206,.006,.032).applyMatrix4(this.group.matrix)
  }
  private trajectory(to:T.Vector3,time:number,dip=false,back=false){
    this.origin.copy(this.brush.position)
    this.prevDir.copy(this.direction)
    this.goal.copy(to)
    this.clock=0
    this.duration=time
    this.moving=true
    this.returning=back
    this.contacting=dip
  }
  private load(index:number) {
    this.ready=index
    this.paint.dip.uniforms.colour.value.set(pigments[index][1])
  }
  select(index:number,still=false){
    this.selected=index
    const spot=this.points[index]
    this.marker.position.set(spot.x,spot.y,0)
    if(this.ready<0||still){
      this.load(index)
      this.moving=false
      this.pending=undefined
      this.position(this.rest(),0,1,false,true)
      this.brush.updateWorldMatrix(true,true)
      return
    }
    this.pending=index
    this.trajectory(this.well(index),.243,true)
  }
  carry(p:T.Vector3,pressed:boolean) {
    if(this.pending!==undefined)this.load(this.pending)
    this.pending=undefined
    this.moving=false
    this.position(p,pressed?.97:.09,1,false)
  }
  touch(p:T.Vector3,time:number) {
    if(this.pending!==undefined)this.load(this.pending)
    this.pending=undefined
    this.trajectory(p,time,true)
  }
  lift(still:boolean) {
    if(still){this.select(this.selected,true);return}
    this.trajectory(this.rest(),.47,false,true)
  }
  private position(p:T.Vector3,compression:number,progress:number,transition:boolean,park=false) {
    const rest=this.side?smooth(.29,.366,p.z):0
    const x=this.side?mix(.99,-.267,rest):.751
    const y=this.side?mix(-.62,-1.391,rest):-1.14
    this.direction.set(x-.42*this.bend,y+.29*this.bend,.85+compression*.37).normalize()
    if(park)this.direction.lerp(this.bed,smooth(.2,1,progress)).normalize()
    if(transition)this.direction.lerp(this.prevDir,1-progress).normalize()
    const brush=this.brush
    brush.position.copy(p)
    brush.quaternion.setFromUnitVectors(this.up,this.direction)
    const squeeze=1-.193*compression
    this.hair.scale.set(1+compression*.196,squeeze,1+compression*.196)
    this.shaft.position.y=.056*squeeze
    this.paint.tip.value.copy(p)
    this.paint.handle.value.copy(p).addScaledVector(this.direction,.335)
  }
  tick(dt:number,still:boolean) {
    if(!this.moving)return
    this.clock+=dt
    if(still){this.select(this.selected,true);return}
    const s=clamp(this.clock/this.duration),u=smooth(0,1,s)
    this.last.lerpVectors(this.origin,this.goal,u)
    this.last.z+=sin(s*PI)*(this.returning?.158:.097)
    this.bend=sin(PI*s)*.87
    const pressure=this.contacting?smooth(.76,1,s):1-smooth(0,.17,s)
    this.position(this.last,pressure,u,true,this.returning)
    if(s===1&&this.contacting&&this.pending!==undefined){
      this.load(this.pending)
      this.pending=undefined
    }
    if(this.clock>this.duration+(this.contacting?.138:0)){
      if(this.returning)this.moving=false
      else this.lift(false)
    }
  }
}
