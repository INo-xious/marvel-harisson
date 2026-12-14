import * as T from 'three'
import {Brush,P} from './mesh'
import type {Painter} from './shade'

// One small rigid skeleton per animal. All its parts share one draw, even
// in the brook's reflection. Only the joint matrices change after setup.
export class Animal{
 readonly root=new T.Group()
 private b=new Brush()
 private indices:number[]=[]
 private bones:T.Matrix4[]=[]
 private model!:T.Mesh
 get mesh(){return this.model}
 part(parent:T.Object3D,x:number,y:number,z:number,paint:(b:Brush)=>void){
  const limb=new T.Group()
  parent.add(limb)
  limb.position.set(x,y,z)
  const index=this.bones.length
  if(index>=16)throw Error('Animal has more joints than its material.')
  this.bones.push(limb.matrixWorld)
  paint(this.b)
  while(this.indices.length<this.b.size)this.indices.push(index)
  return limb
 }
 mount(p:Painter,name:string,radius:number){
  const skin=p.ink('FEATHER ARTICULATED')
  while(this.bones.length<16)this.bones.push(new T.Matrix4())
  const mat=new T.ShaderMaterial({
   defines:skin.defines,uniforms:{...skin.uniforms,joints:{value:this.bones}},
   vertexShader:skin.vertexShader,fragmentShader:skin.fragmentShader,side:T.DoubleSide,
  })
  mat.name=skin.name
  const m=this.model=this.b.end(mat,p.scene,name,false)!
  m.geometry.setAttribute('joint',new T.Uint8BufferAttribute(this.indices,1))
  this.indices=[]
  m.geometry.boundingSphere=new T.Sphere(P(),radius)
  m.visible=false
  return m
 }
 pose(){this.root.updateMatrixWorld(true)}
}
