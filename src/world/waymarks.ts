import * as T from 'three'
import {height,fork,random,type Vec,TAU,pathLights} from '../geo'
import type {Painter} from './shade'
import {Brush,P,rgb} from './mesh'
import {LampWheels,pedestal} from './lantern-wheel'

export function lettering(host:T.Object3D,word:string,at:Vec,w:number,h:number,night:boolean=false){
 const paper=document.createElement('canvas')
 paper.width=768;paper.height=148
 const g=paper.getContext('2d')!
 g.textAlign='center';g.textBaseline='middle';g.fillStyle=night?'#ffeab4':'#fff1bf'
 g.font='bold 110px Georgia';g.fillText(word,384,78,705)
 const tx=new T.CanvasTexture(paper);tx.colorSpace=T.SRGBColorSpace;tx.anisotropy=4
 const mesh=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tx,alphaTest:.27}))
 mesh.position.set(...at);mesh.name=word;host.add(mesh)
 return mesh
}
export function brassLamp(p:Painter,b:Brush,g:Brush,x:number,y:number,z:number,k:number,base:boolean){
 const metal='#3e4543',brass='#e5b464'
 const disc=(c:string,off:number,lo:number,hi:number,h:number)=>b.limb(c,[P(x,y+off*k,z),P(x,y+(off+h)*k,z)],[lo*k,hi*k],8,0,0,0)
 if(base)disc(metal,-.41,.111,.228,.18)
 disc(metal,-.269,.257,.293,.069)
 disc(brass,-.216,.294,.293,.047)
 g.pole('#ffb034',x,y+.018*k,z,.238*k,.41*k,8)
 for(let i=0;i<8;i++){
  const a=TAU*i/8,X=x+.245*Math.cos(a)*k,Z=z-.245*Math.sin(a)*k
  b.pole(metal,X,y+.02*k,Z,.016*k,.46*k,6)
  b.bar(brass,P(X,y+.265*k,Z),P(x,y+.49*k,z),.016*k)
 }
 disc(brass,.215,.25,.28,.044)
 disc(metal,.255,.366,.31,.047)
 disc('#437769',.3,.311,.059,.196)
 b.ring(brass,x,y+.552*k,z,.085*k)
}
export function waymarks(p:Painter){
 const signs=new T.Group();p.scene.add(signs)
 const b=new Brush(),g=new Brush()
 signs.name='The old footpaths'
 const f=new T.Group()
 f.position.set(fork.x,height(fork.x,fork.z),fork.z);f.rotation.y=fork.angle
 f.name='Willow fork';signs.add(f)
 b.box('#6c392b',0,1.17,0,.17,2.43,.17,[0,0,.024])
 b.box('#4b3933',0,.229,.01,.205,.57,.207)
 for(const y of [.4,.57,.79,1,2.23])b.box('#b38a4d',0,y,0,.195,.038,.214)
 b.box('#914e32',0,2.25,0,.34,.086,.34)
 b.box('#66372d',0,2.33,0,.242,.082,.242)
 for(let i=0;i<3;i++){
  const color=['#226451','#9e4830','#555067'][i],H=1.94-i*.358,w=i===1?.94:1.12,s=i===1?1:-1
  const x=s*(w/2-.16),z=.147
  b.box('#592d1d',x,H,z,w+.07,.314,.107)
  b.box(color,x,H,z+.058,w,.26,.037)
  for(const k of [-1,1]){
   b.box('#d7a361',x,H+k*.118,z+.078,w-.022,.015,.012)
   b.rock('#ca924d',x+k*(w/2-.041),H,z+.095,.019,.019,.013)
  }
  b.face(P(x+s*w*.5,H-.157,z+.044),P(x+s*(w*.5+.19),H,z+.044),P(x+s*w*.5,H+.157,z+.044),null,'#592d1d')
  b.face(P(x+s*w*.488,H-.126,z+.083),P(x+s*(w*.5+.151),H,z+.083),P(x+s*w*.488,H+.126,z+.083),null,color)
  lettering(f,['Garden Library','Cottage','Watermill'][i],[x,H,z+.085],w*.907,.202)
 }
 brassLamp(p,b,g,0,2.575,0,.74,true)
 p.lamp([fork.x,f.position.y+2.575,fork.z],.88)
 b.end(p.ink('HOUSE'),f,'Cedar arrows')
 g.end(p.ink('GLOW'),f,'Lamp glass',false)
 const {range:u,pick}=random(973)
 const gates=new LampWheels(),cases=new Brush(),shades=new Brush()
 for(const [x,z] of pathLights){
   const Y=height(x,z)
   let y=Y-.22
   const width=u(.27,.34)
   const gate=z>10
   for(let j=0;j<5;j++){
    const h=u(.177,.30),paint=pick(['#615359','#9a8970','#6d6158','#73665f']),angle=u(-.16,.16)
    if(gate)pedestal(cases,x,y,z,width,h,angle,paint,j)
    else b.box(paint,x,y+h*.5,z,width*1.01,h+.01,width,[0,angle,.019])
    y+=h
   }
   if(gate){
    pedestal(cases,x,y-.031,z,width+.14,.101,.048,'#817672',5)
    gates.add(p,cases,shades,signs,x,y+.35,z)
   }else{
    b.box('#464643',x,y,z,width+.14,.086,width+.14)
    b.box('#957d5f',x,y+.05,z,width+.08,.046,width+.08)
    brassLamp(p,b,g,x,y+.35,z,.78,true)
   }
   p.lamp([x,y+.35,z],1.39)
   for(let i=0;i<14;i++){
    const a=u(0,TAU),r=u(.24,.61),X=x+r*Math.cos(a),Z=z+r*Math.sin(a),Y=height(X,Z)
    const s=u(.05,.12)
    b.rock(pick(['#8a816d','#769546','#678448']),X,Y+s*.51,Z,s*1.22,s,s)
    if(i%3===0){
     const tall=u(.13,.26)
     b.pole('#e6d2a1',X,Y+.5*tall,Z,.029,tall,6)
     b.rock(i===0?'#efac45':'#bd4428',X,Y+tall,Z,.087,.065,.087,undefined,1)
     b.rock('#ffe1b3',X+.02,Y+tall+.061,Z+.023,.015)
    }
   }
 }
 b.end(p.ink('HOUSE'),signs,'Moss and stone');g.end(p.ink('GLOW'),signs,'Path lamps',false)
 cases.end(p.ink('PIERCED'),signs,'The first lamps')
 shades.end(p.ink('LAMP'),signs,'Onion paper',false)
 return gates
}
