import * as T from 'three'
import {shapePassage} from './passage-rock'
import {random,smooth} from '../geo'
import type {Valley} from '../world/valley'
import {Brush,P,rgb} from '../world/mesh'

// Two matching edges are sampled once. The roots and mineral threads sit
// on the moving stones, so the seam can widen without stretching the bark.
export function* rootGate(room:T.Group,w:Valley){
 const randomize=random(43271),u=randomize.range
 const wall=['#514768','#494568','#424163','#415062','#505975']
 const edge=[.026,-.094,-.031,.048,.018,-.109,-.031,.092,-.018,.034]
 const step=new Brush(),buds=new Brush()
 for(let j=0;j<4;j++){
  step.rock(j%2?'#37465f':'#514c69',0,1.361,-4.25-.231*j,1.112,.14,.264,[0,u(-.018,.018),.007*Math.sin(j)],-1)
  for(const k of [-1,1])buds.rock('#79d9e3',.618*k,1.477,-4.25-.231*j,.029,.014,.051)
 }
 yield* shapePassage(room)
 yield
 step.box('#0b1621',0,3.888,-5.791,2.789,.465,1.62)
 const gates=[-1,1].map(sign=>{
  const leaf=new T.Group(),stone=new Brush(),light=new Brush()
  room.add(leaf);leaf.name=sign<0?'Left root':'Right root'
  const x=(v:number)=>v*sign
  // Each panel has a solid face, thickness at the split and a rough lip.
  const point=(j:number)=>P(edge[j]-.017*sign,.88+j*.344,-5.017)
  for(let j=0;j<edge.length-1;j++){
   const a=point(j),d=point(j+1)
   stone.face(a,d,P(x(1.41),d.y,d.z),P(x(1.41),a.y,a.z),wall[j%4])
   stone.face(a,d,d.clone().add(P(0,0,-.368)),a.clone().add(P(0,0,-.368)),'#394660')
   stone.bar('#866d54',a,d,.033,.033,6)
   for(let i=0;i<3;i++){
    stone.rock(randomize.pick(wall),x(.267+.462*i)+a.x*.48,a.y+.148,-5.093,u(.264,.402),u(.221,.379),u(.127,.285),[u(-.27,.27),u(-.5,.5),i*.36],-1)
   }
  }
  for(let j=0;j<7;j++){
   const a=j*.287-.416
   const v=(q:number,z:number)=>P(x(1.296-q*(1.11-.048*j)),3.725-.097*j-q*(1.814-.439*a)+.129*Math.sin(q*6+a*4),z+.072*Math.sin(q*4+a))
   const root=Array.from({length:9},(_,i)=>v(i/8,-4.808))
   stone.limb(j%2?'#875345':'#574054',root,root.map((_,i)=>(j===3?.132:.062)*(1.034-i/8)),7,.073,.186)
   const tip=root[8]
   light.rock(j%2?'#4bd4ce':'#a39afd',tip.x,tip.y,tip.z+.018,.033,.049,.029)
   if(j%2)for(let i=3;i<7;i++)light.bar('#68cfdf',v(i/8,-4.774),v((i+1)/8,-4.774),.012)
  }
  stone.end(w.art.ink('HOUSE UNDER'),leaf,'Interlocking basalt and roots',false)
  const vein=light.end(w.art.ink('GEODE'),leaf,'Thread of light',false)!
  step.box('#13253d',x(1.055),2.54,-5.733,.311,2.48,1.77)
  for(let i=0;i<26;i++){
   const y=u(1.409,3.718)
   step.rock(randomize.pick(wall),x(u(.936,1.196)),y,u(-6.179,-5.016),u(.14,.332),u(.15,.443),u(.18,.462),[.071,y,sign*.25],-1)
  }
  for(let i=0;i<11;i++){
   const a=x(u(.623,.822)),z=u(-5.352,-4.913),h=u(.098,.372)
   step.limb('#a9cbb9',[P(a,1.418,z),P(a+.028*sign,h*.614+1.478,z),P(a-.026*sign,1.441+h,z)],[.038,.024,.034])
   buds.rock(rgb(i%3?'#48ebe6':'#dd95ff',.536),a-.026*sign,h+1.451,z,.236*h,.128*h,.236*h,[0,0,sign*.226],1)
  }
  return {leaf,vein,sign}
 })
 step.end(w.art.ink('HOUSE UNDER'),room,'Beyond the seam',false)
 buds.end(w.art.ink('GEODE'),room,'The first mooncaps',false)
 return (f:number,awake:boolean)=>{
  for(const {leaf,vein,sign} of gates){
   vein.visible=awake
   const q=smooth(sign<0?.09:.14,sign<0?.911:1,f)
   leaf.position.set(sign*1.184*q,.151*q,-.158*q)
   leaf.rotation.z=sign*.179*q
  }
 }
}
