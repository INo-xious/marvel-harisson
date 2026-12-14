import * as T from 'three'
import {type House,height,plans,places,random,smooth,toWorld,type Vec} from '../geo'
import {P,Brush} from './mesh'
import {vapour} from './magic'
import type {Painter} from './shade'
import type {Structures} from './structures'

// The stream leaves the spout horizontally. Each strand bends under gravity
// before breaking on a paddle. The same clock turns the axle and indoor cogs.
export class Millworks{
 private root=new T.Group()
 private smoke:T.Points[]=[]
 private running=false
 private elapsed=0
 private angle=0
 private clutch=false
 get turn(){return this.angle}
 engage(){this.clutch=true}
 crank(angle:number){
  this.angle=angle
  if(this.wheel)this.wheel.rotation.z=angle
 }
 disengage(){this.clutch=false}
 private jet=new T.Group()
 private surface=new T.Group()
 private wheel?:T.Object3D
 private gear?:T.Object3D
 private pinion?:T.Object3D
 constructor(p:Painter){
  const group=this.root,plan=plans.mill,[x,z,y,theta]=places.mill.house
  group.position.set(x,y,z);group.rotation.y=theta
  group.name='A working mill';p.scene.add(group);group.add(this.surface,this.jet)
  const [u,v,w]=plan.anchors!.Spout, rng=random(125)
  const b=new Brush()
  // Rope across the service channel marks the end of the visitor path.
  // The centre of the spindle projects farther out than the rim.
  const guard=new T.Group()
  guard.position.copy(group.position);guard.rotation.copy(group.rotation)
  guard.name='Mill race railing';p.scene.add(guard)
  const posts=[-5.69,-3.94,-1.69]
  for(const [i,X] of posts.entries()){
   const top=i===1?.565:.63,Z=3.301
   const [wx,,wz]=toWorld('mill',[X,0,Z]),bottom=height(wx,wz)-y-.16
   b.pole('#553533',X,(top+bottom)*.5,Z,.084,top-bottom,8)
   b.pole('#665452',X,bottom+.145,Z,.125,.38,7)
   b.pole('#8f5941',X,top-.09,Z,.099,.193,8)
   b.pole('#c99453',X,top+.023,Z,.102,.062,8)
   for(let j=0;j<3;j++)b.pole('#d5ad6b',X,top-.115-j*.034,Z,.119,.03,10)
   if(i===0)continue
   const start=posts[i-1]
   const line=Array.from({length:12},(_,k)=>{
    const t=k/11
    return P(start+(X-start)*t,(i===1?.485-.065*t:.42+.065*t)-.18*Math.sin(t*Math.PI),Z+.027*Math.sin(t*Math.PI))
   })
   b.limb('#e0b568',line,line.map(()=>.031),6,.5,.04,.17)
  }
  b.end(p.ink('HOUSE'),guard,'Knotted rope')
  const mat=new T.ShaderMaterial({
   uniforms:p.uniforms,
   vertexShader:`
    varying vec2 coord; varying vec3 tint;
    attribute vec3 color;
    void main(){
     coord=uv; tint=color;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
   fragmentShader:`
    uniform float clock,night;
    uniform sampler2D paper;
    varying vec2 coord; varying vec3 tint;
    void main(){
      float spark=texture2D(paper,vec2(coord.x,coord.y*.36-clock*.287)).r;
      float v=sin(21.*coord.y-10.*clock+6.3*sin(coord.x*41.));
      float light=smoothstep(.64,.84,spark+v*.219);
      vec3 water=mix(tint*mix(.65,1.41,spark),vec3(.78,1.,1.),light);
      gl_FragColor=vec4(water*(1.-.62*night),.82+light*.17);
    }`,side:T.DoubleSide,transparent:true,depthWrite:false
  })
  // Pool height is below the sill. It shares the excavated channel with the wheel.
  b.face(P(-5.58,0,.14),P(-5.58,0,1.505),P(-1.77,0,1.505),P(-1.77,0,.14),'#3f9694','#8cc5b4')
  b.end(mat,this.surface,'Mill race',false)!.renderOrder=2
  const jet=(a:number,t:number,i:number)=>P(
   u-.095+t*(.15+.032*i)-Math.sin(t*3.36)*.031,v+.019-t*t*.643,
   w-.298+(i+a)*.059+.025*t*Math.sin(i*.34)
  )
  for(let i=0;i<10;i++){
   for(let j=0;j<8;j++){
    const f=(j+1)/8,q=j/8
    b.face(jet(0,q,i),jet(1.09,q,i),jet(1.09,f,i),jet(0,f,i),i%3===0?'#539b9e':'#84dedd','#a0efed',P(1,1,0),[i/10,q,(i+1)/10,f])
   }
  }
  b.end(mat,this.jet,'Spill',false)!.renderOrder=2
  const drops=new T.BufferGeometry(),coords:number[]=[],power:number[]=[]
  for(let i=0;i<346;i++){
   const hit=i<99
   coords.push(hit?u+.077:rng.range(-5.14,-3.21),hit?v-.58:-.26,w+rng.range(-.33,.35))
   power.push(rng.range(.37,1.31),rng.range(.07,.29),rng.next())
  }
  drops.setAttribute('position',new T.Float32BufferAttribute(coords,3))
  drops.setAttribute('color',new T.Float32BufferAttribute(power,3))
  const spray=new T.Points(drops,new T.ShaderMaterial({uniforms:p.uniforms,transparent:true,depthWrite:false,
   vertexShader:`
    uniform float clock,night;
    attribute vec3 color; varying float fade;
    void main(){
     float air=fract(clock*(.89+color.x*.77)+color.z);
     float s=position.y>.1?-1.:1.;
     vec3 q=position+vec3(air*color.x*s*.61,air*(color.y*4.-air*(4.*color.y+.43)),.26*air*sin(100.*color.z));
     vec4 v=modelViewMatrix*vec4(q,1.);
     gl_Position=projectionMatrix*v;
     gl_PointSize=clamp((.5+color.y)*32./max(.7,-v.z),1.,8.);
     fade=(1.-night*.43)*(1.-air*air);
    }`,fragmentShader:`varying float fade;void main(){
     gl_FragColor=vec4(.78,.98,.93,fade*(1.-smoothstep(.22,.47,length(gl_PointCoord-.5))));
    }`}))
  spray.renderOrder=5;spray.name='Spray from the blades';this.jet.add(spray)
  for(const [k,at] of Object.entries(plan.anchors!))if(k.startsWith('Smoke'))this.smoke.push(vapour(p,toWorld('mill',at)))
  group.visible=false
 }
 set(active:boolean){this.running=active}
 update(dt:number,world:Structures,room:House|undefined){
  this.wheel??=world.outside.get('mill')?.getObjectByName('Wheel')
  const ready=this.running&&!!this.wheel
  this.root.visible=ready&&room!=='mill'
  for(const point of this.smoke)point.visible=ready&&room!=='mill'
  if(!ready)return
  this.elapsed+=dt
  const ramp=dt===0?1:smooth(0,1.19,this.elapsed)
  this.surface.position.y=-.59+.32*ramp
  this.jet.scale.set(1,1,1)
  if(!this.clutch)this.angle+=dt*ramp*.526
  this.wheel!.rotation.z=this.angle
  if(room==='mill'){
   this.gear??=world.inside.get('mill')?.getObjectByName('Gear')
   this.pinion??=world.inside.get('mill')?.getObjectByName('Pinion')
   if(this.gear)this.gear.rotation.z=this.angle
   if(this.pinion)this.pinion.rotation.z=-this.angle*1.5
  }
 }
}
