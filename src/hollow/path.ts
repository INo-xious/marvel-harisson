import * as T from 'three'
import {clamp,mix,smooth} from '../geo'
import {P} from '../world/mesh'

// Distance down one continuous ledge. Player feet, painted path, edge
// collision, click travel and all three stopping places share its profile.
const controls=[
 [2.6,4.51,16.72],[2.365,4.51,14.136],[.121,4.401,12.05],[-3.547,3.61,11.024],
 [-6.542,2.675,10.738],[-9.721,1.412,8.811],[-10.511,.609,6.714],
 [-10.573,.236,4.436],[-10.924,.22,2.261],[-12.435,.452,.633],
 [-14.92,.837,.114],[-16.785,1.039,-.913],[-18.25,1.232,-2.491],
 [-20.455,1.556,-3.509],[-22.751,1.843,-3.808],[-24.863,1.836,-5.136],
 [-25.118,1.844,-7.496],[-23.887,1.906,-8.668]
]
const line=new T.CatmullRomCurve3(controls.map(([x,y,z])=>P(x,y,z)))
const widths=[1.015,2.07,1.835,1.517,1.397,1.475,1.61,2.014,1.703,1.481,1.38,1.374,1.398,1.333,1.658,1.665,1.427,1.002]
const n=170
let length=0
export const path=Array.from({length:n+1},(_,i)=>{
 const u=i/n,p=line.getPoint(u),d=line.getTangent(u)
 d.y=0;d.normalize()
 const s=u*(controls.length-1),j=Math.min(controls.length-2,Math.floor(s))
 const width=mix(widths[j],widths[j+1],s-j)
 if(i)length+=p.distanceTo(line.getPoint((i-1)/n))
 return {p,dx:d.x,dz:d.z,width,length}
})
export const span=length
export const start=path[10].length,shore=path[74].length,spring=path[149].length
export const bath=P(-21.361,1.703,-7.056)
export const soak=bath.clone().add(P(-1.402,.256,.126))
export const bite=P(-7.193,.02,2.004)
export function at(s:number){
 s=clamp(s,0,length)
 let lo=0,hi=n
 while(hi-lo>1){
  const m=(lo+hi)>>1
  if(path[m].length>s)hi=m
  else lo=m
 }
 const a=path[lo],b=path[hi],f=(s-a.length)/(b.length-a.length)
 return {p:a.p.clone().lerp(b.p,f),dx:mix(a.dx,b.dx,f),dz:mix(a.dz,b.dz,f),width:mix(a.width,b.width,f),length:s}
}
export type Track=ReturnType<typeof at>
export const footing=(a:Track,width=0,h=0)=>P(a.p.x-a.dz*width,a.p.y+h,a.p.z+a.dx*width)
export function closest(x:number,z:number){
 let best=Infinity,t=0
 for(let i=0;i<n;i++){
  const a=path[i],b=path[i+1],dx=b.p.x-a.p.x,dz=b.p.z-a.p.z
  const k=clamp(((x-a.p.x)*dx+(z-a.p.z)*dz)/(dx*dx+dz*dz))
  const d=(a.p.x+dx*k-x)**2+(a.p.z+dz*k-z)**2
  if(d<best){t=mix(a.length,b.length,k);best=d}
 }
 const a=at(t)
 return {a,d:Math.sqrt(best),side:(z-a.p.z)*a.dx-(x-a.p.x)*a.dz}
}
export function confine(x:number,z:number){
 const {a,side}=closest(x,z)
 const width=Math.min(a.width-.361,.484+smooth(.52,2.58,a.length)*1.451)
 const result=footing(a,clamp(side,-width,width))
 return {p:result,s:a.length}
}
