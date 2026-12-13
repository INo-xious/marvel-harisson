import {height,houseEdge,noise,path,random,TAU,waterline} from '../geo'
import {Brush,Scatter,rgb,P} from './mesh'
import type {Painter} from './shade'
import {fern} from './riverbank'
const {cos,sin}=Math

/** The walkable terrain stops behind the trees. Two physical layers of
 * foothills bound the larger watershed, with a break where the river exits. */
export function headwaters(p:Painter){
 const ridge=new Brush()
 const r=random(16321),{range:u}=r
 const at=(a:number,f:number)=>{
  const x=cos(a),z=sin(a)
  const high=1-.74*Math.exp(-15*(1-cos(a+.12)))
  const shape=noise(3*x+13*f,3*z)+noise(x*7,z*7)*.5+noise(x*17,z*17)*.29+noise(x*37,z*37)*.11
  const d=57+f*19+noise(x*9+f,z*9)*3.6
  return P(d*x,(10+f*7+shape*6.24)*high,d*z-13)
 }
 for(const f of [0,1]){
  for(let j=0;j<121;j++){
   const aj=j*TAU/121,a=at(aj,f),b=at((j+1)*TAU/121,f)
   const g=P(.86*a.x,-3,.86*a.z),h=P(.86*b.x,-3,.86*b.z)
   const middle=a.clone().lerp(b,.51).multiplyScalar(.87)
   middle.y*=u(.43,.89)
   const palette=f?'#697286':'#33555a',light=f?'#8e8d91':'#57765b'
   const c=rgb(palette,u(.86,1.04))
   const t=c.clone().lerp(rgb(light),.24+.2*cos(aj))
   ridge.face(g,a,middle,null,c,t)
   ridge.face(h,middle,b,null,c,t)
   ridge.face(middle,a,b,null,t,rgb(t,1.21))
   ridge.face(g,middle,h,null,c,c)
   if(f)continue
   for(let i=0;i<5;i++){
    const at=a.clone().lerp(b,r.next())
    const w=u(.35,1.16),h=w*u(1.17,3.76)
    const base=P(at.x,at.y-.69,at.z)
    ridge.limb(rgb(palette,u(.79,1.16)),[base,base.clone().add(P(.17,h,0))],[w,.026],4)
   }
  }
 }
 ridge.end(p.ink(),p.scene,'Beyond the ridge',false)
}

// Give the garden at the far end of each trail its own plant community.
// The tea-house slope catches the sun. The old shrine sits in deep moss.
export function groundCover(p:Painter){
 const r=random(34165),{range:u,pick}=r
 for(const east of [false,true]){
  const stone=new Scatter(),plants=new Scatter(),grass=new Brush()
  const edge=east?'tea':'shrine'
  const x0=east?33.25:-33.21,z0=east?-21.24:-30.2
  for(let j=0;j<174;j++){
   const x=x0+u(-4.82,4.82),z=z0+u(-6.44,5.7)
   if(path(x,z)<.31||waterline(x,z)<.56||houseEdge(edge,x,z)<.54)continue
   const y=height(x,z)
   const s=u(.21,.92)*(east?.79:1)
   const t=noise(.45*x,.61*z)
   if(t<.21&&r.next()<.42){
    stone.rock(pick(['#4e535c','#58635f','#655f5b','#73695e']),x,y-s*.22,z,s,s*.83,s*.87,[0,u(-1,1),-.08],-1)
    stone.rock(pick(['#577342','#739140','#526d32']),x,y+s*.246,z,s*.94,s*.439,s*.82,[0,0,-.055])
    if(s>.711)fern(plants,r,x,y+.546*s,z,u(.39,.76))
   }else if(t>.12&&r.next()>.43){
    const tint=rgb(pick(east?['#cfa12c','#fec456','#f9e6c3']:['#9980c9','#babdf6','#fbe8d9']))
    for(let k=0;k<6;k++){
     const X=x+u(-.31,.31),Z=z+u(-.24,.24),Y=height(X,Z),h=u(.13,.49)
     plants.face(P(X-.018,Y-.03,Z),P(X+.018,Y-.03,Z),P(X,Y+h,Z),null,'#254b35','#6c9741')
     for(let j=0;j<(east?2:5);j++){
      const a=j*2.414
      plants.rock(rgb(tint,u(.91,1.24)),X+.023*cos(a),Y+h+j*.042,Z+.028*sin(a),.054-j*.004,.058,.053)
     }
    }
   }
   const light=rgb(pick(east?['#8ab442','#abc33c','#baba51']:['#5b9736','#629940','#639654']))
   const normal=P(0,.88,.31)
   for(let i=0;i<4;i++){
    const L=u(.28,.8),H=u(.275,.773),a=i*1.31,T=x+u(-.2,.2),Z=z+u(-.23,.23)
    const dx=L*cos(a),dz=L*sin(a),Y=height(T,Z)-.081
    grass.face(P(T-dx,Y,Z-dz),P(T+dx,Y,Z+dz),P(T+dx,Y+H,Z+dz),P(T-dx,Y+H,Z-dz),'#284827',light,normal,[.507,.005,.996,.496])
   }
  }
  const name=east?'Yellow bedstraw':'Forest violets'
  for(const m of stone.gather(p,'BANK',p.scene,'Moraine'))p.regions.add(m,43,25)
  for(const m of plants.gather(p,'MEADOW',p.scene,name,false))p.regions.add(m,31,18)
  p.regions.add(grass.end(p.ink('LEAF'),p.scene,'Upland grass',false)!,33,19)
 }
}
