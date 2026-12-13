import * as T from 'three'
import {random,TAU,smooth} from '../geo'
import {Brush,P,rgb} from '../world/mesh'

// Both openings use the same fractured slate. Rings are closed along
// the entire bore, including the floor. Every subsequent shelf receives
// less reflected light until the bend at the back falls into darkness.
export function passageRock(parent:T.Object3D,deep=false){
 const {sin,cos}=Math
 const r=random(72431),u=r.range,rock=new Brush()
 const ink=['#394369','#304861','#39344d','#374b5e','#283651']
 const x=deep?2.6:0,z=deep?16.18:-4.938,h=deep?4.491:1.459
 const width=deep?1.129:.923,height=deep?1.431:1.157
 const length=deep?3.221:.796
 const n=23
 // A broad brow and almost vertical sides, with no regular ellipse.
 const shape=(v:number)=>Math.sign(v)*Math.pow(Math.abs(v),.68)
 const point=(i:number,f:number)=>{
  const a=i*TAU/n
  const k=1+.043*sin(7*a+f*11)+.058*cos(5*a-f*3.721)
  const fade=smooth(deep?.61:.138,1,f)
  const w=1-.521*fade
  const xx=width*w*shape(cos(a))*k+.231*fade
  const y=Math.max(-.023,height+height*shape(sin(a))*w*k+.23*fade)
  return P(x+xx,h+y,z+(deep?1:-1)*f*length)
 }
 const bands=deep?[0,.104,.184,.259,.36,.403,.528,.631,.746,.903,.981,1]:[0,.147,.273,.428,.48,.631,.83,1]
 for(let j=0;j<bands.length-1;j++){
  const f=bands[j],g=bands[j+1]
  const light=(a:number)=>Math.pow(1-a,2.1)
  for(let i=0;i<n;i++){
   const a=point(i,f),b=point(i+1,f),c=point(i+1,g),d=point(i,g)
   const color=r.pick(ink),lum=u(.493,1.118)
   const lit=(v:number)=>rgb(color,lum*light(v))
   rock.face(a,b,c,d,lit(f),lit(g))
   if(j===bands.length-2)rock.face(d,c,P(x+.231,h+height,z+(deep?1:-1)*length),null,'#010105')
   if(i>10&&i<22||j>bands.length-4||i%2===0)continue
   const l=deep?.287:.121,p=a.clone().lerp(c,.46)
   rock.rock(lit(g),p.x,p.y,p.z,l*u(.82,1.43),l*u(.84,1.61),l*u(.74,1.44),[.129,i,.432],-1)
  }
 }
 // A narrow piece of walkable bedrock catches the last light from the
 // mushrooms. It covers the far edge of the rising brook at the entrance.
 const level=(i:number,side:number)=>P(x+side*width,h+.019-.016*i,z+(deep?1:-1)*length*i)
 for(let j=0;j<7;j++){
  const a=j/7,b=(j+1)/7
  rock.face(level(a,1),level(a,-1),level(b,-1),level(b,1),rgb('#4a526b',(1-a)**2),rgb('#4a526b',(1-b)**2))
  for(const s of [-1,1]){
   const p=level(a,s*u(.51,.81))
   rock.rock(rgb('#79cabe',.583*(1-a)**3),p.x,p.y+.011,p.z,.062,.024,.047,[0,j,.19],-1)
  }
 }
 const material=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,toneMapped:false,fog:false})
 return rock.end(material,parent,'The dark passage',false)!
}
