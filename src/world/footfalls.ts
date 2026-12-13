import {clamp,distance,mix,onSteps,smooth,stepIndex,stepping,walkY,type Pair,type Vec} from '../geo'

const {abs,hypot,sign,sin,PI}=Math
const pad=(i:number):Pair=>i<0?[19,-.954]:i>=stepping.length?[19,6.092]:[stepping[i][0],stepping[i][2]]
const at=(a:Pair,b:Pair)=>distance(...a,...b)<.003

/** The navigation grid can plan a shortcut across this stream. Only
 * the actual tops of the stones can be used as stopping points. */
export function footRoute(x:number,z:number,points:Pair[]){
 const out:Pair[]=[]
 let last:Pair=[x,z]
 for(const pt of points){
  const next=onSteps(...pt)?pad(stepIndex(pt[1])):pt
  if(!at(last,next))out.push(next)
  last=next
 }
 return out
}

export class Footfall{
 private age=0
 readonly duration:number
 private height:number
 constructor(readonly from:Vec,readonly to:Pair,readonly index:number,quick:boolean){
  const d=distance(from[0],from[2],...to)
  this.height=walkY(...to)+1.64
  this.duration=Math.max(clamp(d*(quick?.378:.458),.392,.57),clamp((from[1]-this.height)*.995+.206,.34,.73))
 }
 get done(){return this.age>=this.duration}
 get stone(){return this.index>=0&&this.index<stepping.length}
 advance(dt:number,still:boolean){
  this.age+=dt
  const t=clamp(this.age/this.duration),s=smooth(0,.949,t)
  const f=.22*t+.78*s
  const [x,y,z]=this.from
  const lift=still?0:.103*sin(PI*t)**2
  return [mix(x,this.to[0],f),mix(y,this.height,s)+lift,mix(z,this.to[1],f)] as Vec
 }
}

export function crossStep(eye:Vec,u:number,v:number,quick:boolean){
 const [x,,z]=eye
 if(!onSteps(u,v)&&!onSteps(x,z))return
 const step=stepIndex(z)
 if(distance(x,z,...pad(step))<.003){
  // A sideways input can turn to look along the brook. To leave the
  // stone the projected step has to point towards one of its neighbours.
  if(abs(v-z)<hypot(u-x,v-z)*.24||abs(v-z)<.00001)return
  const next=step+sign(v-z)
  return new Footfall(eye,pad(next),next,quick)
 }
 if(!onSteps(u,v))return
 const next=stepIndex(v)
 return new Footfall(eye,pad(next),next,quick)
}
