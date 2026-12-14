import * as T from 'three'
import {clamp,smooth} from '../geo'
import {P} from '../world/mesh'
import {waterline} from './channels'
import {Splash} from './splash'

// Hold Up for a strong stroke. Once clear of the lake, momentum and
// gravity carry the swimmer through the whole arc, even if Up is released.
const skim=waterline-.827
const takeoff=waterline-.568
const gravity=9.68
export class Breach{
 private flight=false
 private ready=true
 private cooldown=0
 private elapsed=0
 private sprays:Splash[]
 private yaw=[0,0]
 private marks=[P(0,0,6),P(0,0,6)]
 readonly wake={value:this.marks}
 get jumping(){return this.flight||this.cooldown>0}
 get flying(){return this.flight}
 get arch(){return this.flight?Math.sin(Math.PI*clamp(this.elapsed/1.391)):0}
 constructor(scene:T.Scene,simple:boolean,private splash:()=>void){
  this.sprays=[new Splash(scene,simple),new Splash(scene,simple)]
 }
 reset(){
  this.ready=true
  this.flight=false
  this.elapsed=this.cooldown=0
  this.marks.forEach((p,i)=>{p.z=6;this.sprays[i].hide()})
 }
 private spray(i:number,p:T.Vector3,yaw:number,still:boolean){
  if(still)return
  this.marks[i].set(p.x,p.z,0)
  this.yaw[i]=-yaw
  this.splash()
 }
 tick(dt:number,still:boolean){
  for(let i=0;i<2;i++){
   const p=this.marks[i]
   if(still){p.z=6;this.sprays[i].hide();continue}
   if(p.z>3)continue
   p.z+=dt
   this.sprays[i].show(p.z,p.x,waterline+.004,p.y,.77,i===1?1.712:1.242,i===1?.394:.332,this.yaw[i])
  }
 }
 // Substeps keep the launch, height and landing alike on 15 and 120 Hz
 // devices. Only a deliberate upward stroke can break the surface.
 advance(dt:number,p:T.Vector3,v:T.Vector3,target:number,up:boolean,heading:number,still:boolean){
  for(let left=dt;left>1e-8;){
   const h=Math.min(1/120,left)
   left-=h
   if(!up&&p.y<skim+.074)this.ready=true
   if(this.flight){
    this.elapsed+=h
    const before=p.y
    p.y+=v.y*h-.5*gravity*h*h
    v.y-=gravity*h
    if(p.y>=waterline&&before<waterline&&v.y>0)this.spray(0,p,heading,still)
    if(v.y<0&&p.y<=waterline){
     this.spray(1,p,heading,still)
     this.flight=false
     this.cooldown=.557
    }
    continue
   }
   if(this.cooldown>0){
    this.cooldown=Math.max(0,this.cooldown-h)
    v.y+=(Math.min(0,target)-v.y)*(-Math.expm1(-4.218*h))
   }else{
    const ascend=up&&this.ready
    const goal=ascend?4.82+1.37*smooth(5.14,takeoff,p.y):target
    const response=up?6.11:target?5.57:7.311
    v.y+=(goal-v.y)*(still?1:-Math.expm1(-response*h))
    if(ascend&&p.y>=takeoff-.001){
     this.ready=false
     this.flight=true
     this.elapsed=0
     v.y=6.611
    }else if(!ascend&&v.y>0){
     v.y=Math.min(v.y,Math.max(0,(skim-p.y)*6.41))
    }
   }
   p.y+=v.y*h
  }
 }
}
