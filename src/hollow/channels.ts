import {P} from '../world/mesh'
import {clamp,TAU} from '../geo'
import type {Vector3} from 'three'

export const hatch=P(.23,4.519,1.765)
export const lilies=[P(-1.748,2.832,-4.81),P(2.663,1.586,-10.014),P(1.461,3.35,-15.711)]
export const lost=P(-2.793,2.272,-19.638)
export const nursery=P(-4.496,1.769,-2.904)
export const range={left:-9.36,right:9.36,far:-23.45,near:4.25}
export const pillars=[
 [-7.433,-5.412,.961],[3.786,-4.835,.916],[-2.208,-9.943,.744],
 [6.225,-10.853,1.141],[-7.484,-13.326,.871],[-3.931,-13.451,.816],
 [4.697,-16.826,.798],[-5.521,-18.621,.731],[1.113,-20.849,.96],[6.145,-2.767,.571]
]
const {sin,cos,hypot}=Math
export function floor(x:number,z:number){
 return -.39+.186*sin(x*.698-z*.493)+.141*cos(z*.976+x*.29)+.041*cos(2.724*x+.91*z)
}
export const waterline=7.27
export function confineSwimmer(p:Vector3,pad=.54,ceiling=5.928){
 p.x=clamp(p.x,range.left,range.right)
 p.z=clamp(p.z,range.far,range.near)
 for(const [x,z,r] of pillars){
  const dx=p.x-x,dz=p.z-z,d=hypot(dx,dz)
  if(d>=r+pad)continue
  p.x=x+(d?dx/d:1)*(r+pad)
  p.z=z+(d?dz/d:0)*(r+pad)
 }
 p.y=clamp(p.y,floor(p.x,p.z)+1,ceiling)
 return p
}
const clear=(a:Vector3,b:Vector3)=>{
 const dx=b.x-a.x,dz=b.z-a.z,d=dx*dx+dz*dz
 if(d<1e-7)return true
 return pillars.every(([x,z,r])=>{
  const t=clamp(((x-a.x)*dx+(z-a.z)*dz)/d)
  return (x-a.x-t*dx)**2+(z-a.z-t*dz)**2>=(r+.509)**2
 })
}
// A route request connects the present position to the same root outlines
// used by manual swimming. Paths begin and end at the actual swimmer depth.
const braces=pillars.flatMap(([x,z,r])=>Array.from({length:8},(_,i)=>{
 const a=TAU*i/8,d=(r+.625)/cos(TAU/16)
 return P(x+d*sin(a),0,z+d*cos(a))
})).filter(p=>p.x>range.left&&p.x<range.right&&p.z>range.far&&p.z<range.near)
export function course(from:Vector3,to:Vector3){
 if(clear(from,to))return [to.clone()]
 const points=[from,to,...braces]
 const price=points.map(()=>Infinity),came=points.map(()=>-1)
 const seen=new Set<number>()
 price[0]=0
 while(true){
  let k=-1
  for(let i=0;i<price.length;i++){
   if(seen.has(i)||!Number.isFinite(price[i]))continue
   if(k<0||price[i]<price[k])k=i
  }
  if(k<0)return []
  if(k===1)break
  const a=points[k]
  seen.add(k)
  for(let i=0;i<points.length;i++){
   if(seen.has(i))continue
   const b=points[i],next=price[k]+hypot(b.x-a.x,b.z-a.z)
   if(next<price[i]&&clear(a,b)){price[i]=next;came[i]=k}
  }
 }
 const path=[]
 for(let k=1;k>0;k=came[k]){
  const pos=points[k].clone()
  pos.y=from.y+(to.y-from.y)*price[k]/price[1]
  path.unshift(pos)
 }
 return path
}
