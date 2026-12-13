import * as T from 'three'
import {distance,fallPortal,localXZ,walkY,toWorld,smooth,type Vec} from '../geo'
import {P,Brush} from '../world/mesh'
import type {Living} from './village'
import type {Lens} from '../world/valley'
import {btn} from '../ui/destinations'
import {falls} from './falls'
import {poolFloor,grotto,shop} from './cavern'
import {Machines} from './machines'
import type {UpperFloor,Pose} from './contracts'

const underWheel:Pose={eye:[2.144,1.548,-5.065],target:[-.714,1.219,-6.377],fov:66}
const landing:Pose={eye:[0,1.524,2.291],target:[-.013,1.266,-2.742],fov:66}
const hatchPoint:Vec=[1.794,.051,-2.044]
const {PI}=Math
export class Undercroft{
 private house?:T.Group
 private surface?:T.Group
 private hatch?:T.Group
 private plan?:UpperFloor
 private machines?:Machines
 private from?:Lens
 private mechanism?:number
 private lamps:{v:ReturnType<Living['world']['art']['lamp']>,power:number}[]=[]
 private get t(){return this.host.t}
 private get bankDistance(){
  const {eye:[x,,z]}=this.t.current
  return distance(x,z,fallPortal.x,fallPortal.z)
 }
 get riverside(){
  const t=this.t
  return !t.room&&!t.boat&&!t.rest&&this.bankDistance<4.9
 }
 get cave(){
  const t=this.t,{eye:[x,,z]}=t.current
  return t.upper==='cellar'&&localXZ('mill',x,z)[1]>-1.81
 }
 get title(){return this.cave?'Behind the falls':'Under the mill'}
 get entrance(){return this.t.upper==='cellar'&&!!this.from}
 constructor(private host:Living){
  const {x,z,y}=fallPortal
  host.prop({floor:'outside',id:'behind-falls',label:'Pass through the water',
    center:[x+.437,y+1.842,z-.197],size:[1.73,2.76,2.28],pin:[x+.64,y+1.701,z-.295],reach:11.13,
    enabled:()=>this.bankDistance<(this.t.id==='river'?11.39:7.42),act:()=>void this.enterFalls()})
 }
 private bank():Lens{
  const x=-23.871,z=-5.23
  return {eye:[x,walkY(x,z)+1.59,z],target:[fallPortal.x+.47,fallPortal.y+1.721,fallPortal.z-.24],fov:innerWidth<620?76:64,day:this.t.light,mist:0}
 }
 private create(){
  if(this.plan)return
  const h=this.host,w=h.world,room=new T.Group()
  this.house=room
  room.name='Cave and workshop under the mill'
  const plan=this.plan={
   house:'mill',title:'Under the mill',height:poolFloor,group:room,rainCover:'all',
   areas:[[-.587,-2.412,.587,2.523],[-2.932,-7.021,3.01,-2.168]],
   spawn:underWheel,exit:landing
  } satisfies UpperFloor
  h.floor('cellar',plan)
  h.block('cellar',[-2.437,-7.83,1.327,-6.413])
  h.block('cellar',[-3.425,-4.169,-1.904,-2.527])
  h.block('cellar',[2.64,-5.67,3.566,-4.594])
  grotto(room,w);shop(room,w)
  const lamp=(x:number,y:number,z:number,power:number)=>{
   const v=w.art.lamp(toWorld('mill',[x,y+poolFloor,z]),0,true)
   this.lamps.push({v,power})
  }
  lamp(-.84,1.16,1.98,.52);lamp(.84,1.17,-.79,.52);lamp(-.11,2.682,-2.18,1.34)
  lamp(-1.69,2.46,-6.214,1.34);lamp(2.57,2.048,-4.27,1.36)
  this.machines=new Machines(h,room)
  h.prop({floor:'cellar',id:'up-mill',label:'Climb up to the mill',center:[2.932,1.519,-5.094],size:[.684,3.094,1.13],pin:[2.726,1.431,-5.162],reach:5.31,act:()=>this.up()})
  h.prop({floor:'cellar',id:'out-falls',label:'Step through the falls',center:[0,1.577,3.197],size:[2.85,3.921,.681],reach:6.29,pin:[0,1.594,2.996],act:()=>this.out()})
  h.prop({floor:'cellar',id:'walk-in',label:'Along the footbridge',center:[0,1.53,-1.86],size:[1.85,2.52,.473],pin:false,enabled:()=>this.cave,act:()=>this.cross(false)})
  room.updateMatrixWorld()
 }
 mill(){
  const h=this.host,w=h.world
  if(this.hatch)return
  const mill=w.structures.inside.get('mill')
  if(!mill)return
  const rim=new T.Group(),door=new T.Group()
  rim.position.set(...hatchPoint);rim.name='Service hatch';mill.add(rim)
  const b=new Brush()
  b.box('#191826',0,-.028,0,1.129,.04,1.017)
  for(const k of [-1,1]){
   b.box('#644131',k*.561,-.009,0,.042,.084,1.117)
   b.box('#965637',0,-.009,k*.53,1.137,.084,.053)
   b.box('#cd913f',.212*k,.036,-.493,.081,.061,.077)
  }
  b.end(w.art.ink('HOUSE INSIDE'),rim,'Recessed steps',false)
  for(let j=0;j<7;j++)b.box(j%2?'#914b31':'#814531',.15*(j-3),.014,.494,.142,.047,.975)
  for(const k of [-1,1]){
   b.box('#2d4646',.402*k,.046,.494,.071,.016,.97)
   for(let i=0;i<5;i++)b.rock('#f9cc76',.402*k,.062,.128+i*.186,.019)
  }
  b.box('#173c40',0,.049,.659,.235,.016,.235,[0,PI/4,0])
  b.ring('#e6ad50',0,.081,.716,.106,[PI/2,0,0],18)
  b.box('#ffbf4a',0,.091,.621,.139,.038,.061)
  b.end(w.art.ink('HOUSE INSIDE'),door,'Flush-fitting door',false)
  door.position.z=-.487;rim.add(door)
  this.hatch=door
  h.prop({floor:'mill',id:'mill-hatch',center:[hatchPoint[0],.098,hatchPoint[2]],size:[1.117,.203,1.028],
    pin:[hatchPoint[0],.195,hatchPoint[2]],label:'Lift the floor hatch',act:()=>this.down()})
 }
 private down(){
  const t=this.t
  if(t.room!=='mill'||t.upper||this.mechanism!==undefined)return
  this.create();this.from=undefined
  this.plan!.spawn=underWheel
  this.plan!.exit={eye:underWheel.eye,target:[2.787,1.519,-5.128]}
  this.host.io.cue('open')
  if(t.reduced){this.host.go('cellar');return}
  this.mechanism=0
 }
 async enterFalls(){
  const t=this.t
  if(t.busy||t.room||t.boat||t.crossing)return
  const spot=!t.rest&&t.mode==='walk'&&this.bankDistance<5.6?t.current:this.bank()
  this.host.io.release()
  if(t.rest)t.leave()
  if(!await t.enter('mill','cellar'))return
  this.create()
  this.from=spot
  this.plan!.spawn=landing
  this.plan!.exit={eye:landing.eye,target:[0,1.147,3.26]}
  this.host.io.cue('splash')
  this.host.go('cellar')
 }
 up(){
  if(this.t.upper!=='cellar')return
  this.from=undefined
  this.host.go('down')
 }
 out(){
  const t=this.t
  if(t.upper!=='cellar'&&!this.host.has('paper-crane'))return
  this.host.io.release()
  t.stepOutside('river',this.from??this.bank())
  this.from=undefined
  this.host.io.cue('splash')
  this.host.redraw()
 }
 private cross(towardsRiver:boolean){
  if(this.t.upper!=='cellar')return
  const t=this.t
  const now=t.current.eye,ground=t.inside.ground
  const p=localXZ('mill',now[0],now[2])
  const goal=towardsRiver?.567:-4.04
  const path=ground.route('cellar',...p,0,goal)
  if(!path.length)return
  // Offer a plain route for touch and keyboard users. First face the arch
  // during a cut, then let the same floor controller walk to the other end.
  const pose:Pose={eye:[p[0],1.53,p[1]],target:[towardsRiver?0:-.391,1.294,towardsRiver?3.436:-6.578],fov:innerWidth<innerHeight?75:66}
  if(t.reduced)pose.eye=[0,1.53,goal]
  t.setRoomPose(t.inside.pose(pose),'middle',true)
  if(!t.reduced)t.route=path
 }
 act(key:string){
  if(key==='follow-river'&&this.host.has('paper-crane')&&!this.t.room){this.out();return true}
  if(this.t.upper!=='cellar')return false
  if(key==='exit'){if(this.from)this.out();else this.up();return true}
  if(key==='walk-out'){this.cross(true);return true}
  return false
 }
 panel():[string,string,string?]{
  return this.cave?[this.title,btn('walk-in','To the workshop')+btn('out-falls','Step outside')]:
    [this.title,btn('flying-machine','Glider')+btn('clockwork','Orrery')+btn('walk-out','To the falls')]
 }
 tick(dt:number){
  const t=this.t
  if(!this.surface&&t.current.eye[0]<-7.5)this.surface=falls(this.host.world)
  if(this.surface)this.surface.visible=!t.room&&t.current.eye[0]<-3.6
  if(this.mechanism!==undefined){
   if(t.room!=='mill'||t.upper||t.active){
    this.mechanism=undefined;this.hatch!.rotation.x=0
   }else{
    this.mechanism+=dt
    this.hatch!.rotation.x=-1.56*smooth(0,.516,this.mechanism)
    if(t.reduced||this.mechanism>=.576){
     this.hatch!.rotation.x=0;this.mechanism=undefined;this.host.go('cellar')
    }
   }
  }
  if(!this.plan)return
  const on=t.upper==='cellar'
  for(const s of this.lamps)s.v.power=on?s.power:0
  if(!on)return
  this.machines!.tick(dt)
  const eye=t.current.eye,[,z]=localXZ('mill',eye[0],eye[2])
  const forward=t.keys.has('KeyW')||t.keys.has('ArrowUp')||t.thumb[1]<-.42
  if(dt&&!t.motion&&forward&&z>2.482){
   const aim=t.current.target
   if(localXZ('mill',aim[0],aim[2])[1]>z+.36)this.out()
  }
 }
}
