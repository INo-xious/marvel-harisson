import assert from 'node:assert/strict'
import {createServer} from 'vite'
const server=await createServer({configFile:false,logLevel:'error',cacheDir:'.cache/check/posture-vite',
 optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,watch:null,hmr:false},appType:'custom'})
const {BodyMotion}=await server.ssrLoadModule('/src/world/posture.ts')
const {angles,point}=await server.ssrLoadModule('/src/world/lenses.ts')
await server.close()

const at=(eye,yaw,pitch)=>({eye,target:point(eye,yaw,pitch),day:0,fov:63,mist:0})
const home=at([.39,1.63,1.61],.1,-.04)
const d=(a,b)=>Math.hypot(...a.eye.map((v,i)=>v-b.eye[i]))
let trials=0
for(const kind of ['seat','bed','rod','lean']){
 for(const reverse of [0,.071,.22,.314,.529,.84,1.88]){
  for(const fps of [15,30,60,144]){
   for(const near of [true,false]){
    const other=near?at([.57,1.1,.28],.816,-.24):at([14.23,1.28,-8.3],3.11,-.41)
    let holds=0,blend=0,cleared=0,composite=false
    const p=new BodyMotion({hold(){holds++},reveal(f){blend=f},clearCut(){cleared++;blend=0}})
    let former=p.view(home,1/fps,false)
    for(const entering of [true,false]){
     p.start(kind,entering,home,false)
     const dest=entering?other:home
     for(let i=0;i<(entering?reverse:2)*fps;i++){
      const prevBlend=composite
      const lens=p.view(dest,1/fps,false)
      composite=blend>0&&blend<1
      assert.ok([...angles(lens),...lens.eye,lens.fov].every(Number.isFinite))
      if(near||!blend&&!prevBlend)assert.ok(d(lens,former)*fps<5.1,kind+' discontinuous head motion')
      // Never sweep through the middle of the room to a remote seat.
      if(!near)assert.ok(d(lens,home)<1||d(lens,other)<1)
      former=lens
     }
     if(!entering||reverse>1.8)assert.deepEqual(former,dest)
    }
    assert.equal(holds,cleared)
    if(near)assert.equal(holds,0)
    p.start(kind,true,home,true)
    assert.deepEqual(p.view(other,0,true),other)
    p.start(kind,false,other,false)
    p.view(home,.44,false)
    assert.deepEqual(p.view(home,.002,true),home)
    assert.equal(holds,cleared)
    trials++
   }
  }
 }
}
console.log(trials,'approaches, interruptions, exact returns and reduced motion checks')
