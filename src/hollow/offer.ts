import * as T from 'three'
import {Brush,P,rgb} from '../world/mesh'
import {random,TAU} from '../geo'
import {glassfin} from './glassfin'
import type {CavernPaint} from './pigment'

const {sin,cos}=Math
export const basinSpot=P(-8.517,.492,1.26)

// The glassfin swims in a water-filled cup. There is a low spillway
// toward the lake for it to follow when the keeper comes to the surface.
export function cup(art:CavernPaint){
 const group=new T.Group(),b=new Brush(),flame=new Brush(),d=random(315)
 const {scene,shale,light}=art
 scene.add(group)
 group.position.copy(basinSpot)
 group.name='Stone offering bowl'
 b.rock('#384969',0,-.631,0,.677,.557,.641,undefined,-1)
 b.rock('#645776',0,-.339,0,.573,.217,.512,undefined,-1)
 b.pole('#927455',0,-.236,0,.397,.062,14)
 const tiers=[[.21,-.21],[.34,-.196],[.512,-.064],[.553,.039],[.543,.077],[.481,.081],[.458,.039],[.391,-.078],[.133,-.164],[0,-.164]]
 const point=(i:number,j:number)=>{
  const a=i*TAU/32,[r,h]=tiers[j]
  return P(r*cos(a),h+.011*sin(6*a)-.118*Math.max(0,cos(a))**38,r*sin(a))
 }
 for(let i=0;i<32;i++){
  for(let j=1;j<tiers.length;j++){
   const color=j===5?'#ecb96a':j===3?'#d38143':j===1?'#4b526a':'#41718a'
   b.face(point(i,j-1),point(i+1,j-1),point(i+1,j),point(i,j),rgb(color,.81),rgb(color,d.range(.89,1.13)))
  }
  const a=TAU*i/32
  const p=(v:number)=>P(.466*cos(a+v),-.012,.466*sin(a+v))
  flame.face(P(0,-.014,0),p(0),p(TAU/32),null,'#0f4564','#3eabbd')
  if(i%2===0){
   const mark=P(.553*cos(a),.024,.553*sin(a))
   flame.rock('#ffc771',mark.x,mark.y,mark.z,.026,.043,.026)
  }
 }
 // Paired fronds like the keeper's gills, carved on both handles.
 for(const s of [-1,1]){
  for(let j=0;j<3;j++){
   const start=P(.14,-.048,s*.453)
   const end=P(.09+.132*j,.193-.031*j,s*(.49+.046*j))
   const mid=start.clone().lerp(end,.56)
   const offset=P(.057,0,.019)
   b.face(start,mid.clone().sub(offset),end,mid.clone().add(offset),'#d77d58','#ffbb67')
   flame.rock('#eea7b6',end.x,end.y,end.z,.029,.037,.029)
  }
 }
 b.end(shale,group,'Tide cup',false)
 flame.end(light,group,'Reflected gills',false)
 const fish=glassfin(art,group)
 fish.mesh.visible=false
 fish.mesh.scale.setScalar(.424)
 return (t:number,waiting:boolean)=>{
  fish.mesh.visible=waiting
  if(!waiting)return
  fish.mesh.position.set(.187*sin(t*1.746),.034+.009*sin(t*3.75),.193*cos(t*1.746))
  fish.mesh.rotation.y=t*1.746
  fish.bend(4*t,.683,0)
 }
}
