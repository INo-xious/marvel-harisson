import * as T from 'three'
import {Brush,P,rgb} from '../world/mesh'
import {clamp,random,smooth,TAU} from '../geo'
import {tap} from '../rooms/fittings'
import {at,shore} from './path'
import type {CavernPaint} from './pigment'
import type {Living} from '../living/village'

const {sin,cos,PI}=Math
export const bank=at(shore).p
const stones=[
 P(-8.286,.129,4.119),P(-7.538,.164,4.431),P(-6.832,.138,4.856),
 P(-6.134,.204,5.15),P(-5.377,.163,5.237),P(-4.669,.123,5.574)
]
export const edge=P(-3.385,.13,5.517)
export const post=P(-2.5,.035,4.283)
export const path=[bank,P(-9.146,.23,3.865),...stones,edge]
export const landing=path.length-1
export const stoneTime=4.56
const hue=['#524763','#485078','#4a5171','#485687','#405464','#645375']
const notes=[392,440,523.25,587.33,659.25,784]

// A dark crescent of stone surrounds a shallow rock pool. The hollow
// in its middle is the visitor's way down to the flooded roots.
export class Causeway{
 readonly group=new T.Group()
 private pieces:T.Group[]=[]
 private score=0
 private drops:T.Points
 private clock={value:0}
 constructor(private art:CavernPaint,private host:Living){
  const {scene,light,shale}=art
  const r=random(8187),u=r.range
  const shelf=new Brush(),veins=new Brush()
  this.group.name='Six sleeping stones'
  this.group.visible=false
  scene.add(this.group)
  const drop:number[]=[],seeds:number[]=[]
  stones.forEach((spot,i)=>{
   const tile=new T.Group(),b=new Brush(),glow=new Brush()
   this.group.add(tile)
   tile.position.copy(spot)
   tile.name='Water stair '+(i+1)
   this.pieces.push(tile)
   const n=11
   const outline=Array.from({length:n},(_,j)=>{
    const a=j*TAU/n
    return P(.336*u(.86,1.068)*cos(a),u(-.012,.007),.402*u(.897,1.122)*sin(a))
   })
   const point=(j:number,f:number,h:number)=>outline[j%n].clone().multiplyScalar(f).add(P(0,h,0))
   for(let j=0;j<n;j++){
    b.face(point(j,.879,0),point(j+1,.879,0),P(),null,'#9c93aa','#c7afaf',P(0,1,0))
    b.face(point(j,.879,0),point(j+1,.879,0),point(j+1,1,-.054),point(j,1,-.054),'#928e9e','#635c75')
    b.face(point(j,1,-.054),point(j+1,1,-.054),point(j+1,.754,-.902),point(j,.754,-.902),r.pick(hue),'#24304f')
    if(j%2===0)glow.bar('#80daca',point(j,.998,-.052),point(j+1,.996,-.052),.01)
    for(let k=0;k<5;k++){
     const p=point(j,1,0)
     drop.push(spot.x+p.x,spot.y,spot.z+p.z)
     seeds.push(i*.5+u(.127,.563),u(.161,.644),u(0,TAU))
    }
   }
   for(let j=0;j<=i;j++){
    const a=j*TAU/(i+1)
    glow.rock(rgb('#a8ffe0',1.57),i?.097*cos(a):0,.011,i?.097*sin(a):0,.022,.012,.022)
   }
   b.end(shale,tile,'Slate',false)
   glow.end(light,tile,'Note',false)
  })
  for(let j=0;j<17;j++){
   const a=j*TAU/17
   const p=edge.clone().add(P(.96*cos(a),-.374,.749*sin(a)))
   shelf.rock(r.pick(hue),p.x,p.y,p.z,u(.316,.49),.312,u(.329,.596),[0,a,.066],-1)
  }
  shelf.rock('#6c667d',edge.x,-.122,edge.z,1.292,.276,1.11,[0,.621,0],1)
  for(let i=0;i<21;i++){
   const a=TAU*i/21,x=post.x+.652*cos(a),z=post.z+.635*sin(a)
   shelf.rock(r.pick(hue),x,-.082,z,.216,.191,.241,[.12,a,.221],-1)
   for(let k=0;k<2;k++){
    const tip=P(x+.133*cos(a+.3*k),u(.135,.371),z+.13*sin(a+.3*k))
    const root=P(x,-.024,z)
    if(i>4&&i<11)continue
    const m=root.clone().lerp(tip,.59)
    const s=P(.068*sin(a),0,-.068*cos(a))
    veins.face(root,m.clone().add(s),tip,m.clone().sub(s),'#245b89',k?'#f5a3cd':'#94edd8')
   }
  }
  shelf.end(shale,this.group,'The shallows',false)
  veins.end(light,this.group,'Pale violets',false)
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(drop,3))
  g.setAttribute('launch',new T.Float32BufferAttribute(seeds,3))
  const spray=new T.ShaderMaterial({
   uniforms:{t:this.clock},transparent:true,blending:T.AdditiveBlending,depthWrite:false,
   vertexShader:`attribute vec3 launch;uniform float t;varying float energy;
    void main(){
     float f=clamp((t-launch.x)/.76,0.,1.);
     vec3 p=position;
     p.y+=4.*f*(1.-f)*launch.y-.22*f;
     p.xz+=f*.497*vec2(cos(launch.z),sin(launch.z));
     vec4 q=viewMatrix*vec4(p,1.);
     gl_Position=projectionMatrix*q;
     gl_PointSize=clamp(17./max(1.,length(q.xyz)),1.,6.);
     energy=sin(f*3.14159);
    }`,
   fragmentShader:`varying float energy;void main(){gl_FragColor=vec4(.53,.93,1.,energy*(1.-smoothstep(.15,.5,length(gl_PointCoord-.5))));}`
  })
  this.drops=new T.Points(g,spray)
  this.drops.renderOrder=5
  this.group.add(this.drops)
 }
 rise(age:number){
  this.group.visible=true
  const show=age<stoneTime&&!this.host.still
  this.drops.visible=show
  this.clock.value=age
  this.pieces.forEach((tile,i)=>{
   const f=smooth(.071,.982,age-i*.49)
   tile.position.y=stones[i].y-.43*(1-f)+.071*sin(PI*f)
   tile.rotation.z=(1-f)*.18*(i%2?1:-1)
   if(f>.59&&this.score<=i){
    this.score=i+1
    if(show&&this.host.sound()){
     this.host.io.cue('splash')
     tap(this.host.audio(),notes[i],1.321,.017)
    }
    if(show)this.art.uniforms.hook.value.set(stones[i].x,stones[i].z,0)
   }
  })
  // The far lip rises last.
  for(const object of this.group.children.slice(stones.length,stones.length+2)){
   object.position.y=-.811*(1-smooth(2.615,4.126,age))
  }
 }
 step(index:number){
  if(index<2||index>=landing)return
  if(this.host.sound())tap(this.host.audio(),notes[index-2],.657,.017)
  const p=path[index]
  this.art.uniforms.hook.value.set(p.x,p.z,0)
 }
 stride(distance:number){
  const i=Math.floor(clamp(distance,0,landing-.000001)),f=distance-i
  const p=path[i].clone().lerp(path[i+1],f-.046*sin(f*TAU))
  p.y=path[i].y+(path[i+1].y-path[i].y)*smooth(0,1,f)
  if(i>0&&!this.host.still)p.y+=.039*sin(f*PI)**2
  return p
 }
}
