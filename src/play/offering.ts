import * as T from 'three'
import {mix,smooth} from '../geo'
import {Brush,P} from '../world/mesh'
import {slide,type Companion,type Offering} from '../world/companion'
import {seedPacket} from '../world/tools'
import type {Swimmer} from './swimmers'
import type {SceneView} from './views'

const {sin,PI}=Math

// The woven coil on the landing is part of the permanent Blender model.
// A pair of leaves sit across the top of it when Moth eats there.
function setting(view:SceneView,host:T.Group){
 const leaf=new Brush()
 for(const j of [-1,1]){
  const at=(f:number,d:number)=>{
   const z=.591+f*.224,h=Math.sqrt(Math.max(0,1-f*f))
   return P(-.06+j*(.104*h+.119*d*h)+.021*f,.191+.018*f*f-.014*h+.021*d*d*h,z)
  }
  for(let n=0;n<11;n++){
   const a=n/5.5-1,b=(n+1)/5.5-1
   const x=at(a,0),y=at(b,0)
   for(const s of [-1,1]){
    const tip=at(b,s)
    leaf.face(x,y,tip,at(a,s),j<0?'#498058':'#609243','#acc360',P(0,1,0))
    if(n%2)leaf.bar('#c6c867',x,tip,.0035)
   }
   leaf.bar('#d6b766',x,y,.006)
  }
 }
 leaf.rock('#466039',-.057,.188,.605,.15,.007,.048,undefined,2)
 leaf.end(view.art.ink('HOUSE'),host,'Leaves on the coil',false)
}

// No saved "feeding" timer. Once a catch is shared the gift is already
// in the visitor's journal, even during a reload or an early exit.
export class Supper{
 private group=new T.Group()
 private packet: T.Group
 private mat=new T.Group()
 private hidden:T.Object3D[]=[]
 private origin=P()
 private lift=P()
 private down=P()
 private rotation=new T.Quaternion()
 private startQ=new T.Quaternion()
 private guest?:Swimmer
 private size=1
 private meal?:Offering
 private sounded=false
 private offered=false
 private nextPet=0
 private packetTarget=document.createElement('button')
 private catTarget=document.createElement('button')
 constructor(private view:SceneView,private moth:Companion){
  const {ctx}=view
  const g=this.group
  g.name='Supper on the jetty'
  g.position.copy(moth.cat.position);g.rotation.copy(moth.cat.rotation)
  view.group.add(g)
  g.visible=false
  this.packet=seedPacket(view.art,2)
  this.packet.name='Moonflower packet'
  this.mat.add(this.packet)
  g.add(this.mat)
  this.packet.position.y=-.14
  const b=new Brush()
  b.box('#492621',.005,.002,-.025,.217,.278,.004)
  b.end(view.art.ink('HOUSE'),this.mat,'Paper shadow',false)
  setting(view,g)
  this.rotation.copy(g.quaternion).multiply(new T.Quaternion().setFromEuler(new T.Euler(-.65,.119,.048)))
  for(const [button,label] of [[this.packetTarget,'Take the moonflower seeds to the garden'],[this.catTarget,'Stroke Moth']] as const){
   button.hidden=true;button.type='button';button.tabIndex=-1
   button.title=label;button.setAttribute('aria-label',label)
   ctx.stage.append(button)
  }
  view.contact(this.packetTarget,this.mat,.145,.98)
  view.contact(this.catTarget,p=>p.set(0,.39,.064).applyMatrix4(moth.cat.matrixWorld),.247,1.38)
  this.packetTarget.onclick=()=>{
   if(!ctx.paused()&&this.meal?.first)ctx.takeSeeds?.()
  }
  this.catTarget.onclick=()=>{
   if(ctx.paused()||!this.meal||performance.now()<this.nextPet)return
   this.nextPet=performance.now()+950
   if(!this.meal.still)moth.pet()
   ctx.records.record({type:'pet'})
   ctx.sound('purr')
  }
  this.packetTarget.dataset.seedGift=''
  this.catTarget.tabIndex=0
  this.catTarget.dataset.thanks=''
 }
 begin(fish:Swimmer,first:boolean){
  const {camera,ctx,group,host}=this.view
  const {mesh}=fish
  this.guest=fish
  this.meal=host.offering={first,trout:fish.id===1,age:ctx.reduced()?3.7:0,still:ctx.reduced()}
  this.sounded=this.offered=false
  this.hidden=group.children.filter(o=>o!==mesh&&o!==this.group&&o.visible)
  this.hidden.forEach(o=>o.visible=false)
  this.group.visible=true
  this.mat.visible=first
  this.size=mesh.scale.x
  this.origin.copy(mesh.position).project(camera)
  // Quick taps may arrive while the catch is still rising.
  if(this.origin.y<-.51||!Number.isFinite(this.origin.y))this.origin.set(-.06,.07,0)
  this.startQ.copy(camera.quaternion).invert().multiply(mesh.quaternion)
  this.down.set(-.06,.224,.61).applyQuaternion(this.group.quaternion).add(this.group.position)
  this.catTarget.hidden=false
 }
 finish(){
  if(!this.guest)return
  this.hidden.forEach(o=>o.visible=true)
  this.hidden=[]
  this.guest.mesh.scale.setScalar(this.size)
  this.guest=undefined
  this.group.visible=false
  this.packetTarget.hidden=this.catTarget.hidden=true
  this.meal=this.view.host.offering=undefined
 }
 get active(){return !!this.meal}
 frame(){
  if(!this.meal||!this.guest)return
  const {camera,ctx}=this.view,{age:t,first}=this.meal
  const {mesh}=this.guest
  const f=smooth(0,.681,t),drift=slide(t),settle=t<.69?0:sin((t-.69)*36)*Math.exp(-14*(t-.69))
  // Drop the same animated fish from the visitor's line to the coil.
  const tan=Math.tan(camera.fov*PI/360)
  const d=Math.min(2.03,Math.max(.9,this.size/(Math.min(.64*camera.aspect,.49)*tan*2)))
  this.lift.set(this.origin.x*d*tan*camera.aspect,this.origin.y*d*tan,-d).applyQuaternion(camera.quaternion).add(camera.position)
  mesh.position.lerpVectors(this.lift,this.down,f)
  mesh.position.y+=.104*sin(PI*f)+.026*settle
  mesh.scale.setScalar(mix(this.size,this.size>.63?.389:.337,f))
  mesh.quaternion.copy(camera.quaternion).multiply(this.startQ).slerp(this.rotation,f)
  this.guest.bend(t*13,.49*(1-f)+.136*(1-smooth(.72,1.13,t)),1)
  // The flap stays beneath the white toes until the end of the push.
  this.mat.position.set(-.322-.112*drift,.028,.216+.294*drift)
  this.mat.rotation.set(-PI*.5,0,-.089-.121*drift,'YXZ')
  this.packetTarget.hidden=!first
  if(!this.sounded&&t>.745){
   this.sounded=true;ctx.sound('purr')
  }
  if(first&&!this.offered&&t>1.776){
   this.offered=true;ctx.sound('pluck',4)
  }
 }
}
