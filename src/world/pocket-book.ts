import * as T from 'three'
import {Brush, P} from './mesh'
import {smooth} from '../geo'

// A travelling copy of the library atlas. The crease and two page slopes
// match the leaf on the reading stand, so the same joints can fold up here.
// Its own projection keeps it in reach at a window or against a bookcase.
export class PocketBook {
 readonly scene=new T.Scene()
 readonly camera=new T.PerspectiveCamera(35,1,.02,10)
 readonly book:T.Mesh
 private grip=new T.Group()
 constructor(ink:T.ShaderMaterial){
  this.scene.add(this.grip)
  const b=new Brush()
  const cloth='#175451', edge='#102e34', gilt='#e1a044', cream='#ffedbf'
  b.pole(edge,0,.039,0,.042,.548,14,[Math.PI/2,0,0])
  for(const z of [-.231,-.192,.192,.231])
   b.pole(gilt,0,.039,z,.044,.008,14,[Math.PI/2,0,0])
  for(const sign of [-1,1]){
   const rot:[number,number,number]=[0,0,sign*.112]
   const sheet=(color:string,depth:number,height:number,width:number,length:number)=>{
    b.box(color,sign*width/2,depth+.056*width,0,width,height,length,rot)
   }
   sheet(edge,.011,.027,.396,.548)
   sheet(cloth,.025,.024,.399,.553)
   sheet(gilt,.038,.006,.385,.523)
   sheet('#b88246',.064,.047,.369,.501)
   for(const y of [.049,.059,.07,.084])sheet('#f4d89b',y,.006,.371,.502)
   sheet(cream,.091,.007,.368,.492)
   // Burnished metal corners and tiny rivets turned over the cloth.
   for(const side of [-1,1]){
    const x=.377*sign,z=side*.26
    b.box(gilt,x,.073,z,.047,.037,.035,rot)
    b.pole('#8a4923',x,.093,z,.006,.004,8,rot)
   }
  }
  b.bar('#714827',P(0,.095,-.236),P(0,.095,.236),.013)
  // Two forked ends on the red linen marker.
  b.box('#9e3822',-.112,.095,.245,.032,.006,.122,[.08,.05,-.11])
  for(const s of [-1,1])
   b.face(P(-.112,.089,.305),P(-.112+.016*s,.089,.305),P(-.112+.016*s,.087,.325),null,'#c53f1c')
  const book=this.book=b.end(ink,this.grip,'Travelling atlas',false)!
  book.geometry.rotateX(.396)
  book.scale.setScalar(1.094)
 }
 place(cam:T.PerspectiveCamera,area:DOMRect,f:number){
  const {width,height,left,top}=area
  const lift=smooth(0,.48,f),sway=Math.sin(lift*Math.PI)
  const w=innerWidth,h=innerHeight,cx=left+width*.5,cy=top+height*.51
  // At phone height leave the return link and action legible above/below it.
  const portrait=height<h*.46
  const px=Math.max(1,Math.min(width*.876,(height-(portrait?42:102))*1.34,740))
  this.camera.position.copy(cam.position)
  this.camera.quaternion.copy(cam.quaternion)
  this.camera.fov=360/Math.PI*Math.atan((h*.92)/(2*px*2.2))
  this.camera.setViewOffset(w,h,w/2-cx,h/2-cy,w,h)
  this.grip.position.copy(cam.position)
  this.grip.quaternion.copy(cam.quaternion)
  this.book.position.set(-.025+.047*(1-lift),-.037-.54*(1-lift),-2.2-.12*(1-lift))
  this.book.rotation.set(.72-.27*(1-lift),.064+.117*sway,-.062-.091*(1-lift))
 }
 draw(render:T.WebGLRenderer){
  const auto=render.autoClear
  render.autoClear=false
  try{
   render.clearDepth()
   render.render(this.scene,this.camera)
  }finally{render.autoClear=auto}
 }
 dispose(){this.book.geometry.dispose()}
}
