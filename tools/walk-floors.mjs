// Bake horizontal walk clearance straight from the painted meshes. Local axes
// have the threshold at z=0. The platform in the mill is a step, not a wall.
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {readFileSync,writeFileSync} from 'node:fs'
const houses=JSON.parse(readFileSync('public/houses/index.json'))
const rate=16,minX=-88,maxX=88,minZ=-128,maxZ=-4
const width=maxX-minX+1,length=(maxZ-minZ+1)*width
const index=(a,b)=>(b-minZ)*width+(a-minX)
const bounds=(x,z)=>x>=minX&&x<=maxX&&z>=minZ&&z<=maxZ
const output={rate,rooms:{}}
for(const [id,plan] of Object.entries(houses)){
 if(!plan.inside)continue
 const buf=readFileSync('public/houses/'+id+'-inside.glb')
 const {scene}=await new GLTFLoader().parseAsync(buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.byteLength),'')
 scene.updateMatrixWorld()
 const blocked=new Uint8Array(length),free=new Uint8Array(length)
 const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),point=new T.Vector3()
 // Sample each significant face at half a cell, including the vertical
 // ones. The hinged door is open and points outdoors during a visit.
 scene.traverse(mesh=>{
  if(!mesh.isMesh||mesh.name==='Door')return
  const g=mesh.geometry,p=g.attributes.position
  const get=(v,i)=>v.fromBufferAttribute(p,g.index?g.index.getX(i):i).applyMatrix4(mesh.matrixWorld)
  for(let i=0;i<(g.index?.count??p.count);i+=3){
   get(a,i);get(b,i+1);get(c,i+2)
   if(Math.min(a.y,b.y,c.y)>1.88||Math.max(a.y,b.y,c.y)<.315)continue
   const n=Math.max(1,Math.ceil(Math.max(a.distanceTo(b),b.distanceTo(c),c.distanceTo(a))*rate*2))
   for(let l=0;l<=n;l++)for(let m=0;m<=n-l;m++){
    point.set(0,0,0).addScaledVector(a,l/n).addScaledVector(b,m/n).addScaledVector(c,1-(l+m)/n)
    if(point.y<.315||point.y>1.88)continue
    const u=Math.round(point.x*rate),v=Math.round(point.z*rate)
    if(bounds(u,v))blocked[index(u,v)]=1
   }
  }
 })
 const possible=(x,z)=>{
  if(!bounds(x,z))return false
  const [l,b,r,f]=plan.footprint??[-5,-8,5,0]
  if(x/rate<l+.23||x/rate>r-.23||z/rate<b+.23||z/rate>f-.23)return false
  if(plan.circle){
   const [a,b,r]=plan.circle
   if(Math.abs(x)>.41*rate&&Math.hypot(x/rate-a,z/rate-b)>r-.31)return false
  }
  for(let u=-4;u<=4;u++)for(let v=-4;v<=4;v++){
   if(u*u+v*v>15)continue
   if(bounds(x+u,z+v)&&blocked[index(x+u,z+v)])return false
  }
  return true
 }
 const [x,,z]=plan.inside.eye
 const q=[[Math.round(x*rate),Math.round(z*rate)]]
 // Never install paths to enclosed shelf backs or isolated corners.
 while(q.length){
  const [x,z]=q.pop(),i=index(x,z)
  if(free[i]||!possible(x,z))continue
  free[i]=1
  q.push([x+1,z],[x-1,z],[x,z+1],[x,z-1])
 }
 const bands=[]
 for(let v=minZ;v<=maxZ;v++){
  const row=[]
  for(let u=minX;u<=maxX;u++){
   if(!free[index(u,v)])continue
   const start=u
   while(u<maxX&&free[index(u+1,v)])u++
   row.push(start,u)
  }
  if(!row.length)continue
  const last=bands.at(-1)
  if(last&&String(last.slice(2))===String(row))last[1]=v
  else bands.push([v,v,...row])
 }
 if(!bands.length||!free[index(0,-7)])throw Error(id+' has no open doorway')
 output.rooms[id]=bands
 const [u,,v]=plan.inside.exitEye
 console.log(id,(free.reduce((a,b)=>a+b)/(rate*rate)).toFixed(2)+' m²',bands.length,'bands',free[index(Math.round(u*rate),Math.round(v*rate))]?'open view':'close to desk')
}
const file='src/living/footprints.json',data=JSON.stringify(output)+'\n'
if(process.argv.includes('--check')){
 if(data!==readFileSync(file,'utf8'))throw Error('Rebuild walk clearance with node tools/walk-floors.mjs')
}else writeFileSync(file,data)
