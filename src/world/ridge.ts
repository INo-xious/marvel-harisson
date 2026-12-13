import {height,houseEdge,noise,path,random,TAU,waterline,walkBounds} from '../geo'
import {Brush,Scatter,rgb,P,tiles} from './mesh'
import type {Painter} from './shade'
import {fern} from './riverbank'
const {cos,sin}=Math

/** A forested slope outside the last walkable rise. The old radial
 * triangles cut across the corners of the rectangular wood. Each new
 * contour starts below the terrain and beyond every reachable corner. */
export function headwaters(p:Painter){
 const ridge=new Brush()
 const r=random(16321),{range:u}=r
 const point=(a:number,layer:number,row:number)=>{
  const x=cos(a),z=sin(a)
  const gap=1-.82*Math.exp(-11*(1-cos(a+.12)))
  const crest=noise(3*x+13*layer,3*z)+noise(x*7,z*7)*.49+noise(x*17,z*17)*.28+noise(x*37,z*37)*.14
  const d=51+16*row+layer*17+noise(x*7+layer,z*7)*3.2
  const h=(14+layer*8+crest*6.84)*gap
  return P(d*x,-5+row*(h+5)+4*noise(9*x+row+3*layer,10*z)*sin(Math.PI*row),d*z-10)
 }
 const segments=174
 for(const layer of [0,1]){
  const dark=layer?'#57617a':'#233e47',light=layer?'#98909a':'#538667'
  for(let j=0;j<segments;j++){
   const a=j*TAU/segments,b=(j+1)*TAU/segments
   for(let i=0;i<5;i++){
    const lo=i/5,hi=(i+1)/5
    const pigment=(t:number)=>rgb(dark).lerp(rgb(light),.07+.77*t)
    ridge.face(point(a,layer,lo),point(b,layer,lo),point(b,layer,hi),point(a,layer,hi),
     pigment(lo),pigment(hi),P(-.56*cos(a),.83,-.56*sin(a)))
   }
   if(layer)continue
   // Only small broken silhouettes on the skyline. No freestanding
   // spikes down at eye level, even from the attic or the observatory.
   for(let i=0;i<6;i++){
    const tree=point(a,0,1).lerp(point(b,0,1),r.next())
    const h=u(.47,2.67),w=h*u(.18,.36),ink=rgb('#3b6659',u(.62,1.09))
    const along=P(-sin(a),0,cos(a)).multiplyScalar(w)
    for(let k=0;k<3;k++){
     const ctr=tree.clone().add(P(.09*k,h*.258*k-.423,0))
     const d=along.clone().multiplyScalar(1-.23*k)
     ridge.face(ctr.clone().add(d),ctr.clone().sub(d),ctr.clone().add(P(.04,h*.61,0)),null,
      ink,rgb(ink,1.48),P(-.58*cos(a),.81,-.58*sin(a)))
    }
   }
  }
 }
 ridge.end(p.ink(),p.scene,'Beyond the ridge',false)
 woodland(p)
}

// Cool ferns and bracken, little stands of birch, a ground layer of
// moss and tufts of grass. Batches stop drawing beyond the nearest hills.
function woodland(p:Painter){
 const r=random(201123),{range:u,pick}=r
 const [west,north,east,south]=walkBounds
 const grass=tiles('Deer grass',p,'LEAF',p.scene,15,false)
 const woods=tiles('Mountain birches',p,'BARK',p.scene,15,false)
 const thicket=tiles('Wild bilberry',p,'MEADOW',p.scene,15,false)
 const greens=['#426a38','#659244','#7e983b','#579544','#536f30','#799447']
 const normal=P(.12,.92,.28).normalize()
 for(let i=0;i<15840;i++){
  const x=u(-43.91,43.91),z=u(-57,35.14)
  const gap=Math.max(west-x,x-east,north-z,z-south)
  if(gap< -2.25||waterline(x,z)<.71||path(x,z)<.87)continue
  if(z>21&&x>-9.71&&x<10.21&&z<27.2)continue
  const y=height(x,z),density=noise(x*.37,z*.37),H=u(.31,.78)*(.91+.37*density)
  const tint=rgb(pick(greens),u(.81,1.28))
  const mat=grass.at(x,z)
  for(let j=0;j<3;j++){
   const a=i*2.4+j*1.06,w=H*u(.61,1.37),dx=w*cos(a),dz=w*sin(a)
   const A=height(x-dx,z-dz)-.119,B=height(x+dx,z+dz)-.119
   mat.face(P(x-dx,A,z-dz),P(x+dx,B,z+dz),P(x+dx,B+H,z+dz),P(x-dx,A+H,z-dz),
    '#1c372b',tint,normal,[.507,.006,.996,.497])
  }
  if(gap<.26)continue
  const ground=thicket.at(x,z)
  if(i%5===0&&density>.09){
   const b=H*1.19
   for(let k=0;k<4;k++){
    const a=2.4*k,L=k?b*.66:0,X=x+L*cos(a),Z=z+L*sin(a),h=b*(k?.51:.84)
    ground.rock(rgb(tint,u(.4,.91)),X,height(X,Z)+h*.33,Z,h*.97,h*.78,h*1.23,[.17,a,-.21],0,.61)
   }
   for(let k=0;k<5;k++){
    const a=k*1.256,L=b*u(.68,1.211),dx=L*cos(a),dz=L*sin(a)
    mat.face(P(x-dx,y,z-dz),P(x+dx,y,z+dz),P(x+dx,y+1.64*b,z+dz),P(x-dx,y+1.64*b,z-dz),
     '#1e4239',tint,normal,[.006,.006,.496,.496])
   }
  }
  if(i%37===0&&gap>.9&&gap<6.6)fern(ground,r,x,y-.032,z,u(.51,1.03))
  if(gap<2.9||i%24!==0||density<-.22)continue
  const wood=woods.at(x,z),h=u(3.31,8.84),dx=u(-.09,.11),dz=u(-.08,.12)
  const stem=(a:number)=>P(x+dx*a,y+a,z+dz*a)
  const bark=pick(['#bca77a','#85705d','#938975','#67554d','#b9b097'])
  wood.limb(bark,[stem(-.31),stem(h*.38),stem(h*.879)],[.037*h,.022*h,.009*h],6,.12,.13,.081)
  for(let k=0;k<6;k++){
   const a=i+k*2.4,t=.46+k*.077,w=h*(.18-.017*k),b=stem(t*h),c=stem((t+.087)*h)
   c.x+=w*cos(a);c.z+=w*sin(a)
   wood.bar(bark,b,c,.07,.062,5)
   const colour=rgb(k>3&&i%7===0?'#c68738':pick(greens),.63+.08*k)
   ground.rock(colour,c.x,c.y,c.z,w*1.24,w*.92,w*1.27,[.22,a,.19],0,.57)
   for(let j=0;j<3;j++){
    const X=c.x+cos(j*2.09)*w*.52,Z=c.z+sin(j*2.09)*w*.52
    const x0=cos(a+j)*w,z0=sin(a+j)*w
    mat.face(P(X-x0,c.y-.85*w,Z-z0),P(X+x0,c.y-.85*w,Z+z0),P(X+x0,c.y+1.13*w,Z+z0),P(X-x0,c.y+1.13*w,Z-z0),
     rgb(colour,.74),rgb(colour,1.6),normal,[.006,.506,.497,.995])
   }
  }
 }
 grass.finish(24,15);woods.finish(43,23);thicket.finish(43,23)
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
