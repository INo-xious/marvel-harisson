import type * as T from 'three'
import {TAU,random,height as ground,smooth} from '../geo'
import {P,rgb,type Brush} from './mesh'
const {sin,cos}=Math

// Groups of swept boughs bend below the joints, then lift toward the sun.
// The local seed is independent of the valley's tree placement. All
// silhouettes cast a shadow. Outer needles share the canopy wind field.
export function fir(wood:Brush,boughs:Brush,needles:Brush|undefined,mid:T.Vector3,tip:T.Vector3,y:number,h:number,bark:T.Color,swatches:T.Color[]){
 const {range:u}=random(Math.floor(73973*mid.x+37691*mid.z))
 const height=h*u(.96,1.11)
 const crown=tip.clone().add(P(u(-.038,.041)*h,0,u(-.029,.03)*h))
 crown.y=y+height*1.091
 const slant=u(-.11,.09)
 const span=h*u(.197,.264)
 const near=!!needles
 wood.limb(bark,[tip,crown],[.014*h,.003],5)
 const start=u(0,TAU)
 for(let j=0;j<6;j++){
  const f=j/6,thickness=1-.6*f
  const colour=swatches[j].clone().lerp(rgb('#739940'),.08+.26*f*f)
  const base=mid.clone().lerp(tip,Math.min(1,1.39*f))
  if(f>.68)base.lerp(crown,(f-.68)*3)
  const radius=span*(1-.898*f)*u(.86,1.14)
  const H=height*(.21+.801*f+u(-.021,.021))
  const layers=near?9:7
  for(let i=0;i<layers;i++){
   const a=start+TAU*(i+u(-.18,.21))/layers+j*2.39
   const c=cos(a),s=sin(a)
   const L=radius*u(.71,1.21)*(1+slant*c),w=L*u(.397,.673)
   const natural=y+H+height*u(-.058,.052)*thickness
   // Prune the underside of low firs on the steep walkable banks. A
   // branch rooted downhill can otherwise intersect the camera uphill.
   const perimeter=Math.max(Math.abs(mid.x)-26,mid.z-16,-mid.z-35)
   const Y=perimeter<=0||j>2?natural:Math.max(natural,
    ground(mid.x+c*L,mid.z+s*L)+2.61*smooth(0,3.5,perimeter))
   const rise=height*(.125+.045*thickness)
   const bend=u(-.21,.24)
   const Q=(dist:number,dy:number,side:number)=>P(base.x+L*c*dist-w*s*(side+dist*bend),Y+rise*dy,base.z+L*s*dist+w*c*(side+dist*bend))
   const root=Q(.006,1.095,0),bottom=Q(.008,.05,0)
   const rib=Q(.59,.52,-.048),droop=Q(.614,.062,.01)
   const l=Q(.595,.18,-.69),r=Q(.545,.11,.63)
   const end=Q(1,u(-.136,.17),u(-.15,.15))
   const tint=rgb(colour,u(.72,1.21)),lit=rgb(tint,1.284)
   const dark=rgb(tint,.35)
   const n=P(c*.49,.81,s*.49).normalize()
   const down=P(.15*c,.212,.15*s)
   const add=(v:T.Vector3,n:T.Vector3,color:T.Color,bend:number)=>boughs.add(v,n,color,0,bend)
   const k=boughs.size
   add(root,n,colour,.05)
   add(bottom,down,dark,.021)
   add(l,P(c*.38+s*.641,.62,s*.38-c*.641),tint,.58)
   add(rib,n,lit,.45)
   add(r,P(c*.382-s*.63,.74,s*.382+c*.63),tint,.55)
   add(droop,down,dark,.47)
   add(end,n,rgb(lit,1.18),1)
   boughs.idx.push(k,k+2,k+3,k,k+3,k+4,k+2,k+6,k+3,k+3,k+6,k+4,
     k+2,k+5,k+6,k+5,k+4,k+6,k+1,k+5,k+2,k+1,k+4,k+5,k,k+1,k+2,k,k+4,k+1)
   if(!needles)continue
   for(let j=0;j<3;j++){
    const side=j===0?-1:j===1?1:0
    const w=u(.39,.58)
    const b=.71+u(-.114,.097),d=u(.47,.72)
    const f=side*.364
    const hue=rgb(tint,u(.85,1.29))
    needles.face(Q(b,.41,f-w),Q(b,.41,f+w),Q(b+d,-.39,f*1.61+w),Q(b+d,-.39,f*1.61-w),
      tint,hue,n,[.006,.006,.494,.494])
   }
  }
 }
}
