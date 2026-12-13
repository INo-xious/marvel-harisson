import {Brush,P,rgb} from '../world/mesh'
import {random,TAU} from '../geo'
import {path,footing,bath,at,shore,closest} from './path'
import type {CavernPaint} from './pigment'
const {sin,cos}=Math

export function basin(paint:CavernPaint){
 const budget=paint.simple
 const r=random(8714),u=r.range
 const cliff=new Brush(),crag=['#393c69','#413d68','#494675','#2d365e','#333459','#364771']
 const outer=(a:number,f:number,k:number)=>{
  const h=1+.083*sin(a*5)+.137*cos(a*7+1.2)+.035*sin(a*19+1.5)
  const x=(39+3.6*cos(a*9+k*.271))*h*f,z=(35+1.23*sin(a*11+k*.438))*h*f
  return P(-2+x*cos(a),k+.813*sin(a*6+k*.12),-6+z*sin(a))
 }
 const tiers=[[1.21,-4],[1,3],[1.09,7],[1.14,13],[1.053,22],[.882,25],[.641,27],[.533,30],[.24,32],[.148,35],[0,44]]
 for(let i=0;i<89;i++){
  const a=i*TAU/89,d=a+TAU/89
  for(let j=1;j<tiers.length;j++){
   const l=tiers[j-1],h=tiers[j]
   cliff.face(outer(a,l[0],l[1]),outer(d,l[0],l[1]),outer(d,h[0],h[1]),outer(a,h[0],h[1]),r.pick(crag),r.pick(crag))
  }
 }
 for(let i=0;i<137;i++){
  const a=TAU*i/137
  const k=outer(a,u(.788,1),0)
  // The spring opens into a separate pocket on the western shore.
  if(k.x< -16&&k.z<4&&k.z> -14)continue
  if(k.z>10&&k.z<19&&k.x<5&&k.x> -12)continue
  const h=u(3,16)
  const p=r.pick(crag)
  cliff.rock(p,k.x,h-3,k.z,u(2.3,6.1),h+3,u(2.3,5.91),[u(-.15,.15),a,u(-.12,.12)],-1)
  const s=u(.691,1.184)
  const x=k.x*s,z=k.z*s
  const color=r.pick(crag),w=u(1.52,3.57),height=u(.94,6.38),depth=u(2,4)
  const near=closest(x,z)
  if(near.d>near.a.width+Math.max(w,depth)+.4)
   cliff.rock(color,x,.3,z,w,height,depth,[.09,a,.17],-1)
 }
 for(let j=0;j<208;j++){
  const a=u(0,TAU),f=u(.118,.91)
  const x=f*39*cos(a),z=-6+34*f*sin(a),len=u(2.7,11)*(.8+.51*f),w=u(.73,2.33)
  if(Math.abs(x)<3&&z< -12)continue
  cliff.limb(r.pick(crag),[P(x,32,z),P(x-.12,27.68,z),P(x+u(-.5,.5),28-len*.83,z-.296),P(x,27.8-len,z)], [3.1*w,w,.314*w,.04],budget?4:7,.076,.12)
 }
 // The far cascade cuts across a saddle of slate.
 for(const k of [-1,1]){
  for(let i=0;i<7;i++){
   const h=u(8.7,14.41)
   const x=1.66+k*(3.41+2.261*i)
   cliff.rock(r.pick(crag),x,h*.49,-25.68+u(-.677,.677)+.033*x*x,u(2.05,3.51),h*.68,3.73,[.071,x,.032],-1)
   cliff.rock(r.pick(crag),x,.716,-22.154+.029*x*x,3.548,u(.6,2.1),2.17,[.213,x,.302],-1)
  }
 }
 cliff.rock('#294669',1.6,4.52,-28.464,5.27,9.24,3.438,[.172,.034,0],-1)
 // Overhanging gallery behind the luminous cap. Leave the path underneath clear.
 for(const [x,y,z,w,h,d] of [
  [-16.161,3.171,-6.833,2.194,5.13,4.63],[-14.813,2.269,-8.32,2.587,4.22,4.42],
  [-18.19,2.611,-10.771,4,5.641,2.167],[-23.684,3.799,-13.997,6.897,6.887,3.888],
  [-30.391,3.423,-6.335,3.186,7.15,7.28],[-23.138,2.667,1.895,6.061,6.496,3.39],
  [-18.761,1.961,5.126,5.107,4.56,4.393],[-16.841,3.771,9.356,3.249,4.417,5.566],
  [-21.57,8.566,-3.371,10.188,3.128,11.56],[-23.1,13.719,-8.376,8.166,5.163,8.941],
  [-15.121,7.953,-.684,3.932,3.549,5.634],[-25.36,-.691,-6.38,9.693,2.291,8.76],
  [2.212,6.19,20.231,7.27,9.112,2.893],[6.234,4.08,15.437,2.291,6.844,4.373],
  [-2.538,.419,15.926,5.146,6.166,2.856],[10.176,2.01,13.91,3.173,5.19,4.16],
  [-9.56,.616,15.13,5.863,3.968,3.691]
 ])cliff.rock(r.pick(crag),x,y,z,w,h,d,[0,u(-.169,.169),u(-.051,.051)],-1)
 // The lakebed stays below the clear patches at the edge.
 cliff.box('#121e3d',0,-3.138,-4,91,1.17,95)
 for(let i=0;i<72;i++){
  const a=u(0,TAU),x=bath.x+cos(a)*3.427,z=bath.z+sin(a)*2.664
  cliff.rock(r.pick(crag),x,x< -23.4?1.252:1.43,z,u(.354,.801),u(.336,.71),u(.291,.653),[.276,i,u(-.31,.31)],-1)
 }
 // Warm layers around the vent, distinct from the blue slate by the fish.
 for(let i=0;i<31;i++){
  const a=u(-.94,1.73)
  const x=bath.x+Math.cos(a)*4.62,z=bath.z-3.45*Math.sin(a)
  if(x< -20.4&&z> -5.4)continue
  cliff.rock(r.pick(['#513558','#533957','#634969','#4a4060']),x,u(.83,2.31),z,
   u(.32,.791),u(.41,1.28),u(.29,.728),[.135,a,.094],-1)
 }
 cliff.end(paint.shale,paint.scene,'The vaulted shore',false)
 const bed=new Brush(),flecks=new Brush()
 for(let j=0;j<path.length-1;j++){
  const a=path[j],b=path[j+1]
  const off=(p:typeof a,k:number)=>footing(p,p.width*k,-.048*k*k)
  const cross=[-1,-.72,-.44,0,.44,.72,1]
  for(let i=1;i<cross.length;i++){
   const m=cross[i-1],n=cross[i],k=(m+n)/2
   const hue=Math.abs(k)>.66?'#3d5965':Math.abs(k)>.34?'#65718a':'#8c8490'
   bed.face(off(a,m),off(a,n),off(b,n),off(b,m),rgb(hue,u(.92,1.08)),rgb(hue,u(.92,1.07)),P(0,1,0))
  }
  for(const s of [-1,1]){
   const d=off(a,s),h=off(b,s)
   bed.face(d,h,P(h.x,-2.627,h.z),P(d.x,-2.627,d.z),r.pick(crag),'#141731')
   if(j%2===0){
    const p=footing(a,s*(a.width+u(.053,.383)),-.644)
    const wall=s<0&&j<128
    const height=wall?u(.969,2.034):u(.38,.807)
    bed.rock(r.pick(crag),p.x,p.y,p.z,u(.472,.821),height,u(.41,.813),[u(-.14,.14),j,.192],-1)
    if(!budget&&j%4===0)bed.rock(r.pick(crag),p.x,p.y-1.04,p.z,.915,1.672,1.439,[.081,j,.18],-1)
   }
  }
  for(let i=0;i<4;i++){
   const wide=u(-.95,.95)
   const p=off(a,wide)
   const tint=r.pick(['#696785','#626b81','#819ba6','#bca4a0']),w=u(.034,.125),h=u(.01,.046),d=u(.046,.137)
   if(!budget||i<1)bed.rock(tint,p.x,p.y,p.z,w,h,d,[.17,j,.12])
   if(i===0&&j%3===0)flecks.rock('#6acdc9',p.x,p.y+.014,p.z,.024,.012,.057,[0,.09*j,.12])
  }
 }
 const surface=bed.end(paint.shale,paint.scene,'The descending path',false)!
 flecks.end(paint.light,paint.scene,'Mineral fragments',false)
 const far=path[0].p
 // A narrow, open cleft at the same height as the landing.
 const frame=new Brush(),gleam=new Brush()
 for(const s of [-1,1]){
  for(let i=0;i<6;i++)frame.rock(r.pick(crag),far.x+s*(1.915+.122*sin(i)),far.y+i*.635,far.z-.153,.973,u(.721,1.12),.991,[.12,i,.27],-1)
  const a=P(far.x+s*.803,far.y+.043,far.z-.866)
  gleam.limb('#67ecf9',[a,P(a.x-.043,a.y+.414,a.z),P(a.x-s*.103,a.y+.567,a.z+.057)],[.119,.073,.003],5)
 }
 frame.rock(r.pick(crag),far.x,far.y+3.93,far.z,2.147,1.227,1.571,[.06,.289,.184],-1)
 frame.end(paint.shale,paint.scene,'The mouth of the seam',false)
 const n=31
 const tint=(h:number)=>rgb('#90dcf3',.218+.593*Math.sin(h*.917))
 for(let i=0;i<n;i++){
  const y=(i/n)*3.12
  const l=(h:number,k:number)=>P(far.x+.114*sin(h*5)+k*(.531+.117*sin(h*11)),far.y+h,far.z+.714)
  const top=(i+1)/n*3.12
  gleam.face(l(y,-1),l(y,1),l(top,1),l(top,-1),tint(y),tint(top))
 }
 gleam.end(paint.light,paint.scene,'The way to the echo pool',false)
 const rock=new Brush()
 // A level seat, flush with the lip of the spring. A few low landing
 // stones at the fishing spot make the waterline easy to read.
 const site=at(shore)
 for(let j=-3;j<=3;j++){
  const a=at(site.length+j*.298),p=footing(a,a.width,.008)
  rock.rock('#655b77',p.x,p.y-.146,p.z,.398,.139,.351,[0,j,0],-1)
 }
 rock.rock('#71637d',bath.x-2.95,1.538,bath.z+.979,.819,.381,.881,[.031,.164,0],-1)
 rock.end(paint.shale,paint.scene,'Two quiet places',false)
 return surface
}
