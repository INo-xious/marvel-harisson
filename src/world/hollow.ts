import {height,noise,path,smooth,random,TAU} from '../geo'
import {Brush,Scatter,P,rgb} from './mesh'
import {bracket,litter} from './undergrowth'
import {fern} from './riverbank'
import type {Painter} from './shade'

const {cos,sin,min}=Math
export const entrance=P(.083,2.163,23.899)
const length=P(-.747,.161,.648).normalize()
const right=P(-length.z,0,length.x).normalize()
const lift=right.clone().cross(length).normalize()
export const hollowFrame={length,right,lift}

/** The hollow is an actual tube. It opens toward the low bend and has a
 * wood-grain rim, darkening inner wall and a deep stop for the light. */
function willow(log:Scatter,leaf:Scatter){
 const r=random(433891),{range:u,pick}=r
 const N=27
 const circle=(f:number,k:number,dist:number)=>{
  const a=f/N*TAU
  const radius=(.545+.025*sin(5*a+dist)+.012*cos(8*a-dist*2.3)+.023*sin(3*a))*(1-.036*dist)
  const shear=(.031*sin(7*a)+.018*cos(13*a)+.061*sin(4*a))*(1-smooth(0,1.31,dist))
  return entrance.clone().addScaledVector(length,dist+shear)
    .addScaledVector(lift,k*radius*sin(a)+.079*sin(1.44*dist))
    .addScaledVector(right,k*radius*cos(a)+.12*sin(1.65*dist))
 }
 const widths=[1.053,1.053,1.04,1.015,1,.934,.909,.849,.832,.776,.762,.663,.642,.59,.586,.614,.33]
 const planes=[4.22,2.9,1.71,.8,.055,.021,.021,.021,.021,.021,.021,.021,.025,.048,.26,.634,.97]
 const paints=['#3c2b2b','#41272a','#503234','#703d2a','#85502b','#e2964c','#a7612e','#dea15e','#b9692b','#d58a44','#e2974c','#a5512a','#bb6f38','#753e21','#431f20','#271320','#20101c']
 for(let i=0;i<N;i++){
  const tone=u(.859,1.16)
  for(let j=0;j<planes.length;j++){
   const lo=(k:number)=>circle(k,widths[j],planes[j])
   const hi=(k:number)=>j===planes.length-1?circle(k,0,.97):circle(k,widths[j+1],planes[j+1])
   log.face(lo(i),lo(i+1),hi(i+1),hi(i),rgb(paints[j],tone),j>12?rgb(paints[j+1]??'#100d11',tone):undefined)
  }
  const rib=u(.021,.062)
  const d=[.04,u(.39,.71),1.36,1.87,2.86,3.61,4.112]
  const strand=d.map((t,j)=>circle(i+.094*sin(t*2.9),j===0?.986:1.031,t))
  const tint=rgb(pick(['#704535','#63402c','#522e26','#8e5340','#472626']),tone)
  log.limb(tint,strand,[.028,rib,.048,.076,.065,.043,.034],6,.27,.153)
  if(i%5===1){
   log.face(circle(i,.941,.009),circle(i+.38,.951,.008),circle(i+.21,u(.65,.85),.013),null,'#5d3827')
  }
 }
 // Broken, upward-reaching branch and helical crevices that retain water.
 const base=circle(7,.84,2.45)
 const axis=base.clone().add(P(-.348,.47,.013))
 const stub=axis.clone().add(P(-.116,.27,-.127))
 log.limb('#5a3529',[base,axis,stub],[.177,.128,.13],11,.25,.085,.21)
 log.limb('#e79252',[stub,stub.clone().add(P(-.003,.01,-.006))],[.11,.116],9)
 const elbow=axis.clone().add(P(-.376,.064,.037))
 log.limb('#62382b',[axis,elbow,elbow.clone().add(P(-.207,.28,-.045))],[.082,.057,.018],6)
 for(let j=0;j<171;j++){
  const a=u(2.97,11.31),d=u(.044,4.07)
  if(noise(d*2.92,.7*a)<-.142)continue
  const k=u(.055,.17),q=circle(a,1.031,d)
  leaf.rock(pick(['#536935','#7d913e','#8a9d3c','#809932','#506432']),q.x,q.y,q.z,k,k*.75,k*.91,[.15,-.4,a],0,.47)
 }
 for(const [f,d] of [[3.97,.32],[6.73,1.6],[8.79,1.81],[4.7,2.73],[7.98,3.1]]){
  const q=circle(f,1.021,d)
  fern(leaf,r,q.x,q.y,q.z,u(.25,.54),'#a3bc51')
 }
 for(const [f,d,n] of [[1.22,.35,4],[.49,1.61,6],[2.42,3.4,5]]){
  for(let i=0;i<n;i++){
   const q=circle(f+u(-1.47,.39),.936,d+i*.123)
   bracket(log,r,q,u(-2.61,-1.69),u(.136,.289))
  }
 }
 for(let i=0;i<69;i++){
  const X=u(-2.841,.456),Z=23.825-X*.693+u(-.793,.23)
  const y=height(X,Z)
  const h=u(.026,.128),angle=u(-1.26,.69)
  log.rock(pick(['#60443a','#7d6138','#59393a','#624745']),X,y,Z,h*1.49,h,h*1.33,[.046,angle,.093])
  if(i%5===1)fern(leaf,r,X,y-.029,Z,u(.145,.316))
 }
}

export function underwood(p:Painter){
 const t=new Scatter(),g=new Scatter(),b=new Scatter(),grass=new Brush()
 willow(t,g)
 const r=random(7121),{range:u,pick}=r
 const accent=['#98b94b','#619546','#557d38','#9caa37','#b8c54a']
 // More moss on the north face of the stones. Let the lowest fronds sit
 // across the worn edge. Keep the centre in front of the entrance open.
 for(let i=0;i<259;i++){
  const x=u(-11.8,12.3),z=u(22.54,32.17)
  const dist=path(x,z)
  if(dist<.43&&z<25.77)continue
  const y=height(x,z),mass=noise(x*.66,z*.74)
  if((mass>.013&&r.next()>.32||i<6)&&dist>1.06){
   const k=u(.42,1.614)*smooth(22.06,26.91,z)
   const w=u(.78,1.479)*k
   const angle=u(-1.8,.42)
   b.rock(pick(['#465467','#383e4e','#656261','#596058']),x,y-k*.127,z,w,.854*k,.92*k,[.11,angle,-.04],-1,.421)
   b.rock(pick(['#384a34','#697735','#597d32','#719437']),x,y+.361*k,z-.038,w*.932,k*.439,k*.87,[.12,angle,-.04],-1,.568)
   if(i%4===1&&z<29)fern(g,r,x,y+.722*k,z,u(.36,.82))
  }
  if(z<26.21&&i%6===1)fern(g,r,x,y-.047,z,u(.47,1.06),'#73a558')
  for(let j=0;j<4;j++){
   const X=x+u(-.35,.31),Z=z+u(-.39,.41),Y=height(X,Z)-.071
   const a=i+2.4*j,H=u(.35,.879),L=u(.297,.83),dx=L*cos(a),dz=L*sin(a)
   const A=min(Y,height(X-dx,Z-dz)-.186),B=min(Y,height(X+dx,Z+dz)-.186)
   grass.face(P(X-dx,A,Z-dz),P(X+dx,B,Z+dz),P(X+dx,B+H,Z+dz),P(X-dx,A+H,Z-dz),'#173925',pick(accent),P(.13,.85,.33),[.507,.005,.996,.496])
  }
 }
 const fringe=random(27181)
 for(let i=0;i<238;i++){
  const x=fringe.range(-3.4,3.2),z=fringe.range(22.36,25.48)
  if(path(x,z)<-.88&&fringe.next()<.86||z<23.5&&x>-.042&&x<1.07)continue
  const h=fringe.range(.027,.15),y=height(x,z)-h*.27
  if(i%4===0||z<23.11){
   litter(g,fringe,x,z,h)
  }else{
   g.rock(fringe.pick(['#6e8140','#7c8536','#779543','#87a845']),x,y,z,h,h*.76,h*1.219,undefined,0,.5)
   if(h>.104&&i%3===1){
    g.face(P(x-.016,y,z),P(x+.016,y,z),P(x+.04,y+h*2.2,z),null,'#667d36','#98b43e')
    for(let j=0;j<5;j++){
     const a=TAU*j/5
     g.rock('#fff3bc',x+.038+.037*sin(a),y+2.2*h,z+.032*cos(a),.027,.023,.026)
    }
    g.rock('#ffbe37',x+.038,y+2.2*h+.012,z,.022)
   }
  }
 }
 for(let i=0;i<83;i++){
  const x=u(-3.4,3.2),z=u(21.24,24.193)
  if(path(x,z)<-.47&&r.next()<.7)continue
  litter(g,r,x,z,u(.076,.177))
 }
 for(const [x,z,k] of [[1.64,23.92,.848],[2.42,24.37,1.22],[3.05,23.8,.57],[-.76,23.9,.467],[-1.69,24.11,.64],[-2.28,24.67,.53]]){
  const y=height(x,z)
  b.rock('#53515b',x,y-.086,z,k*.82,k*.79,k*.86,[.21,u(-1,1),.24],-1)
  b.rock('#8f993b',x,y+.296*k,z,k*.691,k*.352,k*.723,[.21,0,.24],-1,.53)
  for(let j=0;j<45;j++){
   const a=2.4*j,t=u(-.04,.75)
   const X=x+k*t*cos(a),Z=z+k*t*sin(a)
   const Y=y+k*(.564-.628*t*t+.108*t*(cos(a)-sin(a)))
   const h=k*u(.062,.219)
   g.rock(pick(accent),X,Y,Z,h*1.28,h*.737,h*1.26,[0,a,.18],0,.66)
  }
  for(let i=0;i<3;i++){
   const X=x+u(-.448,.441),Z=z-u(.639,.821)
   fern(g,r,X,height(X,Z)-.053,Z,u(.519,.947),pick(accent))
  }
 }
 for(const m of t.gather(p,'BARK',p.scene,'The hollow willow'))p.regions.add(m,24,9)
 for(const m of b.gather(p,'BANK',p.scene,'Lichen and granite'))p.regions.add(m,39,23)
 for(const m of g.gather(p,'MEADOW',p.scene,'Under the fallen tree',false))p.regions.add(m,31,13)
 p.regions.add(grass.end(p.ink('LEAF'),p.scene,'The far side of the wood',false)!,34,15)
}
