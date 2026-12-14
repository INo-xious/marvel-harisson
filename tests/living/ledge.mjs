import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import * as T from 'three'
import {createServer} from 'vite'

// Exercise the actual cavern triangles and camera rig. Each sample tests
// headroom across the full range of walking widths, not only the guide line.
const service=await createServer({
 configFile:false,logLevel:'error',cacheDir:'.cache/check/ledge-vite',
 optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,watch:null,hmr:false},appType:'custom'
})
const modules=await Promise.all(['path','basin','mooncaps','trail','onsen'].map(n=>service.ssrLoadModule('/src/hollow/'+n+'.ts')))
const {passageRock}=await service.ssrLoadModule('/src/living/passage-rock.ts')
await service.close()
const [{confine,at,footing,span,shore,spring},{basin},{mooncaps,outcrops},{Trail},{onsen}]=modules
const material=new T.MeshBasicMaterial({side:T.DoubleSide})
const art={simple:process.argv.includes('--low'),scene:new T.Scene(),camera:new T.PerspectiveCamera(64,1,.035,140),wave(){},shale:material,prism:material,light:material,cap:material}
basin(art);mooncaps(art);outcrops(art);onsen(art)(0)
art.scene.updateMatrixWorld(true)
const samples=[],bins=new Map()
const key=(x,z)=>Math.floor(x)*100+Math.floor(z)
const add=(at,pos,side,auto=false)=>{
 const row={at,side,pos,auto,clearance:.638,item:''}
 samples.push(row)
 const k=key(pos.x,pos.z)
 if(!bins.has(k))bins.set(k,[])
 bins.get(k).push(row)
 return row
}
for(let s=.351;s<=span;s+=.108){
 const a=at(s)
 for(let i=-6;i<=6;i++){
  const p=footing(a,a.width*i/6),q=confine(p.x,p.z)
  const v=q.p.clone()
  v.y+=1.554
  add(q.s,v,i)
 }
}
let left=false
const trail=new Trail(art,{sound:()=>false,still:false,io:{cue(){}}},()=>left=true)
let frames=0,radians=0,ySpeed=0
const debug=process.argv.includes('--diagnose')
const forward=new T.Vector3(),before=new T.Quaternion()
for(const to of [shore,spring,0]){
 trail.follow(to)
 for(let i=0;i<1900;i++){
  before.copy(art.camera.quaternion)
  const prev=art.camera.position.y
  trail.walk(1/60,0,0,0,false)
  frames++
  const cam=art.camera
  const rotation=cam.quaternion.angleTo(before)
  const pitch=cam.rotation.x
  const speed=rotation*60
  radians=Math.max(radians,speed)
  ySpeed=Math.max(ySpeed,Math.abs(prev-cam.position.y)*60)
  if(i%4===0){
   add(trail.s,cam.position.clone(),0,true)
   if(debug&&i%30===0){
    const p=cam.position
    const fmt=x=>+x.toFixed(2)
    const ray=new T.Raycaster(p,cam.getWorldDirection(forward),0,15)
    const hit=ray.intersectObjects(art.scene.children)[0]
    console.log('s',fmt(trail.s),'cam',...[p.x,p.z].map(fmt),'yaw',fmt(-cam.rotation.y),'pitch',fmt(pitch),'sight',hit?.object.name??'open',fmt(hit?.distance??15))
   }
  }
  if(!trail.walking)break
  if(i===1899)assert.fail('walk stalled')
 }
 if(to===spring){
  for(const seated of [true,false]){
   trail.sit(seated)
   for(let i=0;i<137;i++){trail.walk(1/60,0,0,0,false);add(to,art.camera.position.clone(),0,true)}
  }
 }
}
assert.ok(left)
// Check the headroom to the transition point on both sides of the pass.
// There must be several metres of real rock in view beyond the threshold.
const entrance=new T.Scene(),outer=passageRock(entrance)
const inner=art.scene.getObjectByName('The dark passage')
for(const mesh of [outer,inner]){
 mesh.geometry.computeBoundingBox()
 assert(mesh.geometry.boundingBox.getSize(new T.Vector3()).z>7)
}
for(let j=0;j<=60;j++){
 const t=j/60,rise=Math.sin(t*Math.PI)*.158
 add(-1,new T.Vector3(2.6-.073*t,6.064+rise,16.72+2.438*t),0,true)
 add(-2,new T.Vector3(2.365+.162*t,6.064+rise,14.136+5.022*t),0,true)
 const eye=new T.Vector3(-.089*t,3.119+rise-.072*t,-4.246-3.335*t)
 const aim=new T.Vector3(.53*t,2.62,-9.45).sub(eye).normalize()
 const ray=new T.Raycaster(eye,aim,0,12)
 const hit=ray.intersectObject(outer)[0]
 assert(hit&&hit.distance>1.32,'Blocked tunnel at '+eye.z+' by '+hit?.distance)
 if(!j)assert(hit.distance>3.7)
}
const tri=new T.Triangle(),box=new T.Box3(),p=new T.Vector3()
let triangles=0
for(const obj of art.scene.children){
 const {attributes:{position},index}=obj.geometry
 for(let i=0;i<index.count;i+=3){
  triangles++
  tri.a.fromBufferAttribute(position,index.getX(i))
  tri.b.fromBufferAttribute(position,index.getX(i+1))
  tri.c.fromBufferAttribute(position,index.getX(i+2))
  for(const point of [tri.a,tri.b,tri.c])point.applyMatrix4(obj.matrixWorld)
  box.setFromPoints([tri.a,tri.b,tri.c]).expandByScalar(.639)
  if(box.max.y<1.73||box.min.y>6.2)continue
  for(let x=Math.floor(box.min.x);x<=box.max.x;x++){
   for(let z=Math.floor(box.min.z);z<=box.max.z;z++){
    const bin=bins.get(key(x,z))
    if(!bin)continue
    for(const row of bin){
     if(!box.containsPoint(row.pos))continue
     const distance=tri.closestPointToPoint(row.pos,p).distanceTo(row.pos)
     if(distance>=row.clearance)continue
     row.clearance=distance
     row.item=obj.name;row.index=i/3
    }
   }
  }
 }
}
const short=samples.filter(x=>x.clearance<(x.auto?.41:.205))
const nearest=group=>Math.min(...samples.filter(x=>x.auto===group).map(x=>x.clearance))
for(const item of new Set(short.map(x=>x.item))){
 const group=short.filter(x=>x.item===item)
 if(debug){
  const nearest=group.reduce((a,b)=>a.clearance<b.clearance?a:b)
  const obj=art.scene.getObjectByName(item)
  const ix=obj.geometry.index
  console.log('Near',nearest.pos.toArray(),[0,1,2].map(d=>new T.Vector3().fromBufferAttribute(obj.geometry.attributes.position,ix.getX(nearest.index*3+d)).toArray().map(x=>x.toFixed(2)).join(',')))
 }
 const bySide=new Map()
 for(const row of group){
  const k=(row.auto?'route':row.side)+' '+Math.round(row.at)
  if(!bySide.has(k)||bySide.get(k).clearance>row.clearance)bySide.set(k,row)
 }
 if(debug){
  const marks=group.filter((row,i)=>group.findIndex(other=>Math.round(other.at)===Math.round(row.at))===i)
  console.log('Indices',item,...marks.map(row=>Math.round(row.at)+'m @'+row.index))
 }
 console.log(item,group.length,[...bySide].map(([k,v])=>k+'m @'+v.clearance.toFixed(2)).join(', ').slice(0,1111))
}
console.log({samples:samples.length,triangles,frames,clearance:nearest(false),route:nearest(true),radians,ySpeed,short:short.length})
assert.equal(short.length,0)
assert.ok(radians<1.407&&ySpeed<2.1)
if(!art.simple&&!debug)execFileSync(process.execPath,[process.argv[1],'--low'],{stdio:'inherit'})
