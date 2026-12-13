import * as T from 'three'
import {mix,smooth} from '../geo'

// A map printed on a three-leaf sheet. Only the folds are rendered by the GPU.
// Once flat, the matching inline SVG takes over at full reading resolution.
export class Fold {
 private scene=new T.Scene()
 private eye=new T.PerspectiveCamera(28,1,1,18000)
 private page=new T.Group()
 private paper=new T.Texture()
 private leaves:T.Mesh<T.PlaneGeometry,T.MeshBasicMaterial>[]=[]
 private shade:T.Mesh<T.PlaneGeometry,T.MeshBasicMaterial>
 private loaded?:Promise<void>
 private age=0
 private holder?:HTMLElement
 constructor(){
  this.paper.colorSpace=T.SRGBColorSpace
  this.paper.anisotropy=4
  this.shade=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({
   color:'#071315',transparent:true,opacity:.91,depthWrite:false,depthTest:false
  }))
  this.shade.renderOrder=-2
  this.scene.add(this.page,this.shade)
  for(let k=0;k<3;k++){
   const g=new T.PlaneGeometry(1/3,1)
   // Each wing hinges at the neighboring edge of the fixed central panel.
   g.translate((k-1)/6,0,0)
   const uv=g.getAttribute('uv')
   for(let i=0;i<uv.count;i++)uv.setX(i,(uv.getX(i)+k)/3)
   const mat=new T.MeshBasicMaterial({map:this.paper,transparent:true,side:T.DoubleSide,forceSinglePass:true})
   const leaf=new T.Mesh(g,mat)
   leaf.position.x=(k-1)/6
   leaf.renderOrder=k+1;leaf.frustumCulled=false
   this.leaves.push(leaf);this.page.add(leaf)
  }
 }
 async prepare(svg:string){
  // An SVG passed straight to texImage2D makes the first animation frame
  // raster the entire atlas on the main thread. Give the browser the print
  // job first. Keep the pixels around for a later graphics context restore.
  if(!this.loaded)this.loaded=(async()=>{
   const compact=Math.min(innerWidth,innerHeight)<540||Math.min(innerWidth*.68,innerHeight*1.12)*devicePixelRatio<=1072
   const size=compact?'width="1072" height="910"':'width="1608" height="1365"'
   const blob=new Blob([svg.replace('<svg ','<svg '+size+' ')],{type:'image/svg+xml'})
   const href=URL.createObjectURL(blob)
   try{
    const img=new Image()
    img.src=href
    await img.decode()
    // A busy GPU can queue the bitmap long after the SVG is ready.
    // Keep the decoded print as the fallback and discard any late bitmap.
    this.paper.image=img
    if(typeof createImageBitmap==='function'){
     let late=false,timer=0
     try{
      const pending=createImageBitmap(img,{imageOrientation:'flipY',premultiplyAlpha:'none'})
      const bitmap=await Promise.race([
       pending.then(image=>{if(late){image.close();return}return image}),
       new Promise<void>(done=>{timer=window.setTimeout(()=>{late=true;done()},150)})
      ])
      if(bitmap){this.paper.image=bitmap;this.paper.flipY=false}
     }catch{/* WebKit can decode the original but reject SVG bitmaps. */}
     finally{clearTimeout(timer)}
    }
    this.paper.needsUpdate=true
   }finally{URL.revokeObjectURL(href)}
  })().catch(e=>{this.loaded=undefined;throw e})
  // A delayed decoder must not keep the actual reading surface hidden.
  let timer=0
  try{
   return await Promise.race([this.loaded.then(()=>true,()=>false),new Promise<boolean>(resolve=>{
    timer=window.setTimeout(()=>resolve(false),340)
   })])
  }finally{clearTimeout(timer)}
 }
 get moving(){return !!this.holder}
 open(holder:HTMLElement){
  this.holder=holder
  this.age=0
  holder.closest('#overlay')?.classList.add('unfolding')
 }
 stop(){
  this.holder?.closest('#overlay')?.classList.remove('unfolding')
  this.holder=undefined
 }
 draw(r:T.WebGLRenderer,dt:number){
  if(!this.holder)return
  this.age+=dt
  if(this.age>=.67||!this.holder.isConnected){this.stop();return}
  const b=this.holder.getBoundingClientRect()
  if(b.width<1||b.height<1){this.stop();return}
  const w=innerWidth,h=innerHeight,z=h/(2*Math.tan(this.eye.fov*Math.PI/360))
  this.eye.position.z=z;this.eye.aspect=w/h;this.eye.updateProjectionMatrix()
  this.shade.scale.set(w,h,1)
  this.shade.position.set(0,0,0)
  const f=smooth(0,.62,this.age)
  // In a wide window the nearest tips of the paper swing towards the eye
  // before they reach the table. Give those corners room above the list.
  const k=mix(.945-.154*smooth(.64,.9,b.height/h),1,smooth(.181,.634,this.age))
  this.page.scale.set(k*b.width,k*b.height,1)
  this.page.position.set(b.left+.5*b.width-w/2,h/2-b.top-b.height/2-(1-f)*h*.07,0)
  this.page.rotation.set(-.18*(1-f),-.19*(1-f),-.046*(1-f))
  for(let i=0;i<3;i++){
   const leaf=this.leaves[i]
   const side=i-1
   const angle=side*(.84*Math.PI)*(1-smooth(i?.023:.092,i?.574:.666,this.age))
   // Compensate for the sheet's non-uniform root scale along the depth axis.
   leaf.rotation.y=-angle
   leaf.material.color.setScalar(.75+.25*Math.cos(angle))
   leaf.material.opacity=smooth(0,.094,this.age)
  }
  this.page.scale.z=k*b.width
  const clear=r.autoClear;r.autoClear=false
  r.clearDepth()
  r.render(this.scene,this.eye)
  r.autoClear=clear
 }
}
