import * as T from 'three'
import {walkY} from '../geo'
import {P,Brush} from './mesh'
import type {Painter} from './shade'

/** Each foot leaves one small gold print, a few seconds of the walk.
 * The next clue is the bell itself when the guide stops and looks back. */
export class LanternTracks {
  private trail:T.InstancedMesh
  private transform=new T.Object3D()
  private last=P(Infinity,0,Infinity)
  private next=0
  private leaf:T.Mesh
  private hours=0
  private readonly material:T.ShaderMaterial
  private readonly stamps=new T.InstancedBufferAttribute(new Float32Array(24),1)
  constructor(p:Painter,cat:T.Group){
    const b=new Brush()
    // One large heart pad and four toes. A sloping plane at each contact
    // keeps the print off the painted deck and out of the casting shadow.
    function oval(x:number,z:number,r:number,h:number){
      const dot=(a:number)=>P(x+r*Math.sin(a),.022,z+h*Math.cos(a))
      for(let n=0;n<9;n++)b.face(P(x,.022,z),dot(n*.698132),dot((n+1)*.698132),null,'#ffffff')
    }
    oval(0,-.032,.067,.043)
    for(const s of [-1,1]){
      oval(s*.029,.058,.021,.029)
      oval(s*.076,.029,.019,.027)
    }
    const mat=this.material=new T.ShaderMaterial({
      name:'Firefly tracks',transparent:true,depthWrite:false,side:T.DoubleSide,
      blending:T.AdditiveBlending,uniforms:{journey:{value:0}},
      vertexShader:`
        uniform float journey;
        attribute float litAt;
        varying float strength;
        void main(){
          float age=journey-litAt;
          strength=(1.-smoothstep(4.,11.,age))*(.51+.62*(1.-smoothstep(.03,.84,age)));
          gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
        }`,
      fragmentShader:`
        varying float strength;
        void main(){gl_FragColor=vec4(1.63,.921,.317,strength);}`
    })
    const print=b.end(mat,new T.Group(),'Toe pads',false)!
    print.geometry.setAttribute('litAt',this.stamps.setUsage(T.DynamicDrawUsage))
    const trail=this.trail=new T.InstancedMesh(print.geometry,mat,24)
    trail.instanceMatrix.setUsage(T.DynamicDrawUsage)
    trail.renderOrder=4
    trail.count=0
    trail.name='Twenty-four pawprints'
    trail.frustumCulled=false
    p.scene.add(trail)
    // A small brass leaf behind the collar makes the guide visible against
    // dark velvet. Keep the gold in the original set of lamp materials.
    b.limb('#ffe66c',[P(0,.56,-.099),P(.019,.535,-.151),P(.017,.494,-.183),P(0,.418,-.206)],[.01,.025,.042,.003],7)
    b.rock('#f4b859',.011,.554,-.126,.025,.027,.017,undefined,1)
    this.leaf=b.end(p.ink('GLOW'),cat.getObjectByName('Saffron bell')!,'Moth’s lantern leaf',false)!
  }
  step(cat:T.Group,time:number,leading:boolean,moving:boolean,still:boolean){
    const trail=this.trail
    this.leaf.visible=leading
    if(!leading||still){
      this.next=trail.count=0
      this.hours=0
      trail.visible=false
      this.last.set(Infinity,0,Infinity)
      return
    }
    const p=cat.position
    this.leaf.rotation.z=.081*Math.sin(2.87*time)
    const newPrint=moving&&this.last.distanceToSquared(p)>.177
    if(newPrint){
      this.last.copy(p)
      const q=this.transform,a=cat.rotation.y
      const s=Math.sin(a),c=Math.cos(a)
      const side=(this.next%2?.076:-.076)
      const x=p.x-.197*s+side*c,z=p.z-.197*c-side*s
      const y=walkY(x,z)
      const dx=(walkY(x+.093,z)-walkY(x-.093,z))/.186
      const dz=(walkY(x,z+.093)-walkY(x,z-.093))/.186
      q.position.set(x,y+.022,z)
      q.rotation.set(-Math.atan(dz),a,Math.atan(dx),'ZXY')
      q.updateMatrix()
      this.stamps.setX(this.next,time)
      trail.setMatrixAt(this.next,q.matrix)
      trail.count=Math.min(trail.count+1,this.stamps.count)
      this.next=(this.next+1)%this.stamps.count
      trail.instanceMatrix.needsUpdate=this.stamps.needsUpdate=true
      this.hours=time
    }
    this.material.uniforms.journey.value=time
    trail.visible=trail.count>0&&time-this.hours<11
  }
}
