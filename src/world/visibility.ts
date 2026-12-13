import * as T from 'three'

type Patch={mesh:T.Mesh,box:T.Box3,sight:number,river:number}
const vp=new T.Matrix4(),frustum=new T.Frustum()
// Static scenery in world coordinates. The reflected projection has its own
// near plane through the water. Test the actual box of each patch in both
// views, with enough slack for the outermost tips to move in the wind.
export class Visibility{
 private patches:Patch[]=[]
 add(mesh:T.Mesh,sight=Infinity,river=sight){
  let box:T.Box3
  if(mesh instanceof T.InstancedMesh){
   if(!mesh.boundingBox)mesh.computeBoundingBox()
   box=mesh.boundingBox!
  }else{
   if(!mesh.geometry.boundingBox)mesh.geometry.computeBoundingBox()
   box=mesh.geometry.boundingBox!
  }
  this.patches.push({mesh,box:box.clone().expandByScalar(.16),sight,river})
  mesh.frustumCulled=false
  mesh.matrixAutoUpdate=false
 }
 sunlight(){for(const p of this.patches)p.mesh.visible=p.mesh.castShadow}
 select(cam:T.Camera,reflected=false,scale=1){
  frustum.setFromProjectionMatrix(vp.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse))
  const eye=cam.position
  for(const {mesh,box,sight,river} of this.patches){
   const radius=(reflected?river:sight)*scale
   mesh.visible=frustum.intersectsBox(box)&&(radius===Infinity||box.distanceToPoint(eye)<radius)
  }
 }
}
