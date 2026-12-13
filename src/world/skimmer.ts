import * as T from 'three'
import {smooth,clamp} from '../geo'
import {Brush,P} from './mesh'
import type {Painter} from './shade'

const {sin,cos,atan2,PI}=Math
const onyx='#201c31',scarlet='#bc3720',fire='#fc763c'
const head=P(0,.027,.086)
const reed=P(23.66,.72,-10.81)
const up=P(0,1,0)

// A scarlet skimmer returns to the same patch of lilies between throws.
// The two pairs of wings turn on separate roots at the thorax.
export class Skimmer{
 private fly=new T.Group()
 private body=new T.Group()
 private wings:{g:T.Group;side:number;offset:number}[]=[]
 private goal=reed.clone()
 private from=reed.clone()
 private at=-20
 private facing=1.34
 private last=0
 private target=P()
 private delta=P()
 constructor(p:Painter){
  const b=new Brush()
  this.fly.name='Scarlet skimmer'
  p.scene.add(this.fly);this.fly.add(this.body)
  this.fly.visible=false;this.fly.position.copy(reed)
  b.rock(scarlet,0,.013,.021,.028,.031,.06,undefined,1)
  b.rock(fire,0,.033,.023,.022,.013,.045)
  b.rock(onyx,head.x,head.y,head.z,.033,.031,.029)
  for(let i=0;i<9;i++){
   const z=-.017-.025*i,w=.0148-.00057*i
   b.rock(onyx,0,0,z,w,.011,.013)
   b.rock(i%3?scarlet:fire,0,.004,z-.009,w,.011,.016)
  }
  for(const s of [-1,1]){
   b.rock('#366564',s*.028,.031,.089,.021,.023,.019,undefined,1)
   b.rock('#ffcf62',s*.033,.046,.091,.011,.008,.011)
   for(let i=0;i<3;i++){
    const z=.056-i*.027
    b.limb(onyx,[P(.016*s,0,z),P(.035*s,-.017,z+.011),P(.031*s,-.044,z-.013)],[.004,.003,.001],4)
   }
  }
  b.end(p.ink('FEATHER'),this.body,'Striped abdomen and amber eyes',false)
  const gauze=new T.MeshBasicMaterial({side:T.DoubleSide,transparent:true,opacity:.47,depthWrite:false,vertexColors:true})
  const film=new Brush()
  for(const s of [-1,1])for(const rear of [true,false]){
   const joint=new T.Group()
   this.body.add(joint)
   joint.position.set(s*.017,.03,rear?.01:.04)
   this.wings.push({g:joint,side:s,offset:rear?.83:0})
   const edge:number[][]=rear?[[.0,.0],[.097,-.009],[.193,-.028],[.21,-.048],[.166,-.074],[.095,-.065],[.038,-.044],[0,0]]:
     [[.0,.0],[.081,.042],[.193,.064],[.234,.053],[.205,.025],[.108,.009],[0,0]]
   const centre=P(s*.102,.011,rear?-.043:.024)
   const Q=(i:number)=>P(s*edge[i][0],.015*sin(i*.37),edge[i][1])
   for(let j=0;j<edge.length-1;j++){
    const a=Q(j),d=Q(j+1)
    film.face(a,d,centre,null,'#c3ebfb','#ffe4ab',up)
    b.bar(j===2?'#541f28':'#fdd285',a,d,j===2?.005:.002)
    b.bar('#c88c50',centre,a,.00165)
   }
   b.face(Q(0),Q(1).multiplyScalar(.48),Q(4).multiplyScalar(.23),null,scarlet,'#ffbb54',up)
   b.end(p.ink('WINGS'),joint,'Stigma and veins',false)
   const wing=film.end(gauze,joint,'Transparent membrane',false)!
   wing.renderOrder=3
  }
 }
 follow(goal:T.Vector3,t:number){
  this.from.copy(this.fly.position)
  this.goal.copy(goal)
  this.at=t
 }
 hide(){
  this.at=-20;this.last=0
  this.fly.position.copy(reed);this.fly.visible=false
 }
 step(t:number,still:boolean,day:number){
  const age=t-this.at
  const dt=clamp(t-this.last,0,.08)
  this.last=t
  const flight=smooth(.33,1.76,age),back=smooth(2.6,5.23,age)
  const glide=flight*(1-back)
  const pos=this.fly.position,v=this.target
  this.fly.visible=day<.81
  if(!this.fly.visible)return
  if(still){
   pos.copy(reed);this.facing=1.34
  }else{
   v.copy(this.from).lerp(this.goal,flight).lerp(reed,back)
   // The previous position already includes the hover on a second throw.
   const drift=smooth(0,.46,age)
   v.x+=drift*.19*sin(t*1.38)+.96*sin(PI*glide)
   v.y+=glide*.265+drift*.046*sin(t*4.96)+.26*sin(PI*glide)
   v.z+=drift*.092*cos(t*2.38)
   this.delta.subVectors(v,pos)
   const desired=glide>.014?atan2(this.delta.x,this.delta.z):1.34+.42*sin(t*1.47)
   this.facing+=clamp(atan2(sin(desired-this.facing),cos(desired-this.facing)),-8*dt,8*dt)
   pos.copy(v)
  }
  this.fly.rotation.y=this.facing
  this.body.rotation.x=still?.19:.13+.078*sin(t*3.9)
  this.body.rotation.z=still?0:.09*sin(t*3.14)+.24*sin(PI*glide)
  for(const {g,side,offset} of this.wings){
   g.rotation.z=side*(still?.23:.16+.61*sin(t*76+offset))
   g.rotation.x=still?0:.33*cos(t*76+offset)
  }
 }
}
