import * as T from 'three'
import {Brush,P,pack,rgb} from '../world/mesh'
import {smooth} from '../geo'

// A small pair of four-toed forefeet at the corners of the swimmer's
// own field of view. They tuck away on the glide and reach on a stroke.
export function paddles(scene:T.Scene){
 const b=new Brush()
 b.limb('#93cfe2',[P(.362,-.473,.194),P(.246,-.264,.096),P(.106,-.123,.029),P(.026,-.056,0)],
  [.136,.119,.093,.088],10,.034,.042)
 b.rock('#b2e4ee',0,0,0,.146,.119,.068,[0,0,.46],1,.124)
 for(let i=0;i<4;i++){
  const a=(i-1.5)*.481-.34
  const d=i===1?.307:i===2?.269:i===0?.214:.177
  const tip=P(Math.sin(a)*d,Math.cos(a)*d,-.069)
  const knuckle=tip.clone().multiplyScalar(.651)
  knuckle.z=-.017
  const root=tip.clone().multiplyScalar(.292)
  b.limb('#c2edf3',[root,knuckle,tip],[.042,.031,.024],8,0,.022)
  b.rock('#ffdbbf',tip.x,tip.y,tip.z,.028,.033,.026,undefined,1)
 }
 for(let i=0;i<13;i++){
  const x=Math.sin(18.18*i)*.084,y=Math.sin(i*9.193)*.073
  b.rock(rgb('#caffff',1.493),x,y,.065*(1-x*x*21-y*y*29),i%3?.006:.012)
 }
 const m=new T.ShaderMaterial({
  uniforms:{light:{value:0}},side:T.DoubleSide,
  vertexShader:`attribute vec3 color;varying vec3 dye;
   uniform float light;
   void main(){
    vec3 n=normalize(normalMatrix*normal);
    float f=.188+.61*max(dot(n,normalize(vec3(-.03,1.,.82))),0.)+.223*pow(1.-abs(n.z),2.);
    dye=color*vec3(.492,.812,.93)*f+color*light*.246;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }`,
  fragmentShader:`varying vec3 dye;void main(){gl_FragColor=vec4(dye,1.);}`
 })
 const root=new T.Group(),right=b.end(m,root,'Right forefoot',false)!
 pack(right.geometry)
 const left=right.clone()
 left.name='Left forefoot';root.add(left)
 root.name='Swimming strokes'
 scene.add(root)
 let phase=0,last=0
 return (cam:T.PerspectiveCamera,t:number,stroke:number,crest:number,show:number)=>{
  phase+=Math.max(0,t-last)*(2.218+3.54*stroke)
  last=t
  root.visible=show>.001
  if(!root.visible)return
  const h=Math.tan(cam.fov*Math.PI/360),width=cam.aspect
  root.quaternion.copy(cam.quaternion)
  root.position.copy(cam.position)
  root.scale.setScalar(.245)
  m.uniforms.light.value=smooth(6.31,7.61,cam.position.y)
  for(const sign of [-1,1]){
   const hand=sign>0?right:left
   const f=.5+.5*sign*Math.sin(phase)
   const cycle=smooth(.041,.988,f)
   const size=Math.min(1,width*.878)*.58
   const reach=.16+.841*stroke
   hand.position.set(sign*h*width*(.699+.086*cycle),h*(-1.091+reach*.163*cycle+.176*crest-.761*(1-show)),-1)
   hand.rotation.set(.162+.419*cycle,sign*(.519-.456*cycle),sign*(.107-.542*reach*(1-cycle)),'YXZ')
   hand.scale.set(sign*h*size,h*size,h*size)
  }
 }
}
