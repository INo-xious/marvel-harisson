import assert from 'node:assert/strict'
import {createServer} from 'vite'
const server=await createServer({configFile:false,logLevel:'error',cacheDir:'.cache/check/shoal-vite',
 optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,watch:null,hmr:false},appType:'custom'})
const {GlassfinRun:Swimmer}=await server.ssrLoadModule('/src/hollow/glassfin-run.ts')
const {bite}=await server.ssrLoadModule('/src/hollow/path.ts')
const {castDuration,biteDelay}=await server.ssrLoadModule('/src/play/angling.ts')
await server.close()

let samples=0,peak=0,near=0
const pool=bite.clone(),nose=bite.clone(),old=bite.clone()
const hold=castDuration+biteDelay[3]
const clamp=x=>Math.max(0,Math.min(1,x))
const ease=x=>clamp(x)**2*(3-2*clamp(x))
assert.ok(Swimmer.count>=6)
for(const fps of [15,30,60,144]){
 const dt=1/fps
 for(let i=0;i<Swimmer.count;i++){
  const swim=new Swimmer(i)
  for(let frame=1;frame<=fps*31;frame++){
   old.copy(swim.position)
   swim.cruise(frame*dt,dt)
   const pace=swim.position.distanceTo(old)/dt
   assert.ok(pace<.99&&pace>.18)
   assert.ok(swim.position.y<-.16)
   assert.ok(swim.visibility(0)<.38&&swim.visibility(1)>.99)
   assert.ok(Math.abs(swim.attitude.length()-1)<1e-6)
   samples++
  }
 }
 // Calling starts the rod animation and leaves all current positions
 // alone. On a cast only one swimmer, the nearest, may leave its route.
 const fish=Array.from({length:Swimmer.count},(_,i)=>new Swimmer(i))
 for(let where=0;where<61;where++){
  const t=where*7.663
  pool.set(-8.6+4*(.5+.5*Math.sin(t*3)),-.138,-.344+5.318*(.5+.5*Math.cos(t*.771)))
  for(const f of fish)f.cruise(t,dt)
  const [chosen]=fish.slice().sort((a,b)=>a.position.distanceToSquared(pool)-b.position.distanceToSquared(pool))
  old.copy(chosen.position)
  const q=chosen.attitude.clone()
  chosen.take(pool)
  assert.equal(chosen.position.distanceTo(old),0)
  assert.ok(chosen.attitude.angleTo(q)<1e-6)
  for(let n=0;n<=Math.ceil(hold*fps);n++){
   const age=n*dt
   old.copy(chosen.position)
   chosen.approach(pool,ease((age-.091)/(hold-.091)),dt,false,false,age)
   peak=Math.max(peak,chosen.position.distanceTo(old)/dt)
   assert.ok(chosen.position.y<-.117)
   samples++
  }
  nose.set(.465*chosen.size,0,0).applyQuaternion(chosen.attitude).add(chosen.position)
  near=Math.max(near,nose.distanceTo(pool))
  chosen.leave(false,false)
  for(let j=0;j<=Math.ceil(2.55*fps);j++){
   old.copy(chosen.position)
   chosen.cruise(t+hold+j*dt,dt)
   assert.ok(chosen.position.distanceTo(old)<4.5*dt)
   samples++
  }
 }
}
assert.ok(peak<3,`unexpected pull to hook at ${peak} m/s`)
assert.ok(near<.121,`misses bait by ${near}`)
console.log('PASS',samples,'glassfin poses. Fastest approach',peak.toFixed(2),'m/s, furthest mouth',Math.ceil(near*1000),'mm from float.')
