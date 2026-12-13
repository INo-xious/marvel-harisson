import * as T from 'three'
import {toWorld,smooth,type Vec} from '../geo'
import {P,Brush} from '../world/mesh'
import type {Living} from './village'
import {btn} from '../ui/destinations'
import {poolFloor,shop} from './cavern'
import {Machines} from './machines'
import type {UpperFloor,Pose} from './contracts'

const underWheel:Pose={eye:[2.144,1.548,-5.065],target:[-.714,1.219,-6.377],fov:66}
const hatchPoint:Vec=[1.794,.051,-2.044]
const {PI}=Math
export class Undercroft{
 private hatch?:T.Group
 private plan?:UpperFloor
 private machines?:Machines
 private mechanism?:number
 private lamps:{v:ReturnType<Living['world']['art']['lamp']>,power:number}[]=[]
 private get t(){return this.host.t}
 constructor(private host:Living){}
 private create(){
  if(this.plan)return
  const h=this.host,w=h.world,room=new T.Group()
  room.name='Workshop under the mill'
  const plan=this.plan={
   house:'mill',title:'Under the mill',height:poolFloor,group:room,rainCover:'all',
   areas:[[-2.932,-7.021,3.01,-2.168]],
   spawn:underWheel,exit:{eye:underWheel.eye,target:[2.787,1.519,-5.128]}
  } satisfies UpperFloor
  h.floor('cellar',plan)
  h.block('cellar',[-2.437,-7.83,1.327,-6.413])
  h.block('cellar',[-3.425,-4.169,-1.904,-2.527])
  h.block('cellar',[2.64,-5.67,3.566,-4.594])
  shop(room,w)
  const lamp=(x:number,y:number,z:number,power:number)=>{
   const v=w.art.lamp(toWorld('mill',[x,y+poolFloor,z]),0,true)
   this.lamps.push({v,power})
  }
  lamp(-.11,2.682,-2.18,1.34)
  lamp(-1.69,2.46,-6.214,1.34);lamp(2.57,2.048,-4.27,1.36)
  this.machines=new Machines(h,room)
  h.prop({floor:'cellar',id:'up-mill',label:'Climb up to the mill',center:[2.932,1.519,-5.094],size:[.684,3.094,1.13],pin:[2.726,1.431,-5.162],reach:5.31,act:()=>this.up()})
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
  this.create()
  this.host.io.cue('open')
  if(t.reduced){this.host.go('cellar');return}
  this.mechanism=0
 }
 up(){
  if(this.t.upper==='cellar')this.host.go('down')
 }
 panel():[string,string]{
  return ['Under the mill',btn('flying-machine','Glider')+btn('clockwork','Orrery')+btn('up-mill','Climb out')]
 }
 tick(dt:number){
  const t=this.t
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
 }
}
