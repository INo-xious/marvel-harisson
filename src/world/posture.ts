import {clamp,mix,smooth,type Vec} from '../geo'
import {angles,between,point,spin} from './lenses'
import type {Lens} from './valley'
import type {Finish} from './finish'

export type Posture='seat'|'bed'|'rod'|'lean'
type Move={
 kind:Posture,from:Lens,enter:boolean,time:number,duration:number,remote?:boolean,
 captured?:boolean,blending?:boolean,standing?:Lens,subject?:Lens,rewind?:boolean
}
type Fade=Pick<Finish,'hold'|'reveal'|'clearCut'>
const {sin,cos,abs,hypot,PI}=Math
const reach={seat:2.34,bed:1.83,rod:2.18,lean:1.86}
const height={seat:.447,bed:.659,rod:.238,lean:.147}
const duration={seat:.891,bed:1.189,rod:.863,lean:.654}

// Moving the upper body is independent of the saved walking pose. A
// second press can reverse the action from the exact displayed frame.
export class BodyMotion{
 private last?:Lens
 private move?:Move
 constructor(private fade:Fade){}
 get moving(){return !!this.move}
 start(kind:Posture,enter:boolean,standing:Lens,still:boolean){
  const from=this.last??standing
  const previous=this.move
  const reverse=!still&&!enter&&previous?.enter&&previous.kind===kind&&previous.remote
  if(reverse&&previous.blending&&previous.time/previous.duration<.443){
   // The original camera is still held by the compositor. Wind the
   // dissolve back instead of discarding it and doing a second rise.
   previous.rewind=true
   return
  }
  this.cancel()
  if(still||reverse&&!previous?.blending)return
  this.move={kind,from,enter,time:0,duration:duration[kind]*(enter?1:.94)*(previous?.84:1),
   standing:reverse?previous?.standing:undefined}
 }
 cancel(){
  if(this.move?.captured)this.fade.clearCut()
  this.move=undefined
  this.last=undefined
 }
 view(target:Lens,dt:number,still:boolean){
  const m=this.move
  if(!m||still){
   if(m)this.cancel()
   this.last=target
   return target
  }
  if(m.remote===undefined){
   const [x,y,z]=m.from.eye,[a,b,c]=target.eye
   const yaw=angles(m.from)[0]
   const turn=abs(spin(yaw,angles(target)[0],1)-yaw)
   // A distant chair may be across a table or facing the other way.
   // Dissolve the approach only. Sit and stand at the actual furniture.
   m.remote=hypot(x-a,z-c)>reach[m.kind]||abs(y-b)>1.14||turn>1.12
   if(m.remote){
    m.standing??=upright(m.enter?target:m.from,m.kind)
    m.duration+=.269
   }
   else m.duration+=.22*turn
  }
  m.time+=m.rewind?-dt:dt
  let f=clamp(m.time/m.duration)
  if(m.rewind&&f<=.092){
   this.cancel()
   this.last=target
   return target
  }
  if(!m.rewind)m.subject=target
  let current:Lens
  if(f===1){
   this.cancel()
   current=target
  }else if(!m.remote){
   current=settle(m.from,target,m.kind,f,m.enter)
  }else{
   const pivot=m.enter?.092:.627
   if(!m.captured&&f>=pivot){
    m.time=pivot*m.duration
    f=pivot
    this.fade.hold()
    m.captured=true
   }else if(m.captured){
    m.blending=true
    this.fade.reveal(smooth(pivot,pivot+.351,f))
   }
   if(m.enter){
    current=m.blending?settle(m.standing!,m.subject!,m.kind,(f-pivot)/(1-pivot),true):m.from
   }else{
    current=m.blending?target:settle(m.from,m.standing!,m.kind,f/pivot,false)
   }
  }
  this.last=current
  return current
 }
}

function upright(p:Lens,kind:Posture):Lens{
 const [yaw,pitch]=angles(p)
 const back=kind==='bed'?-.171:kind==='lean'?.096:.211
 const eye:Vec=[p.eye[0]-sin(yaw)*back,p.eye[1]+height[kind],p.eye[2]+cos(yaw)*back]
 return {...p,eye,target:point(eye,yaw,clamp(pitch-.153,-1.27,.376)),fov:p.fov+1.32}
}

function settle(from:Lens,to:Lens,kind:Posture,f:number,enter:boolean){
 const t=smooth(0,1,f),phase=enter?f:1-f
 const view=between(from,to,t)
 const [yaw,pitch]=angles(view)
 // Shift weight forward, bend the knees, then let the shoulders settle.
 // Lead with the head on the return. Keep the horizon level throughout.
 const bend=sin(PI*smooth(0,.91,phase))
 const rest=sin(PI*smooth(.643,1,phase))
 const lie=kind==='bed'
 const lean=bend*(lie?.055:kind==='lean'?.037:.098)
 const fall=smooth(lie?.117:.202,.886,phase)
 const eye=view.eye
 eye[0]+=lean*sin(yaw)
 eye[2]-=lean*cos(yaw)
 eye[1]=mix(from.eye[1],to.eye[1],enter?fall:1-fall)-.043*bend-.026*rest
 const dip=kind==='rod'?.096:lie?.143:kind==='lean'?.047:.122
 view.target=point(eye,yaw,pitch-dip*bend+.016*rest)
 return view
}
