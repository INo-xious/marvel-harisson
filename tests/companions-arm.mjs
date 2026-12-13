import {readFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {Demonstrator,aim,claw} from '../src/world/demonstrator.ts'
import {FireflyDrive,arc,cup,deposit,reach} from '../src/play/firefly-drive.ts'

const source=await readFile(new URL('../public/houses/mill-inside.glb',import.meta.url))
const {scene}=await new GLTFLoader().parseAsync(source.buffer.slice(source.byteOffset,source.byteOffset+source.byteLength),'/')
const rig=new Demonstrator(scene)
const find=id=>scene.getObjectByName('Arm'+id)
const base=find('Stand').position
const pt=new Vector3()
const close=(a,b,epsilon=1e-7)=>assert.ok(Number.isFinite(a)&&Math.abs(a-b)<epsilon,String([a,b]))
let samples=0,floor=1,cupGap=1
function check(game){
 const {turn,r,y,gap,angle,altitude,distance}=game.pose()
 const angles=aim(turn,r,y),point=claw(angles)
 close(point.height,y);close(point.reach,r)
 assert.ok(Math.abs(turn)<=arc&&gap>=0&&gap<=.359)
 rig.drive(angles,gap)
 const shoulder=find('Shoulder'),elbow=find('Elbow'),wrist=find('Wrist'),palm=find('Palm')
 close(shoulder.position.distanceTo(elbow.position),.682)
 close(elbow.position.distanceTo(wrist.position),.78)
 close(wrist.position.distanceTo(palm.position),.426)
 close(palm.position.x-base.x,point.x)
 close(palm.position.z-base.z,point.z)
 close(palm.position.y-base.y,y+.367)
 if(game.phase==='carry'&&game.age>.102&&game.age<.98){
  close(angle,turn);close(distance,r);close(altitude,y);close(gap,0)
 }
 if(game.phase==='carry'&&game.age>1.01){
  close(distance,cup);close(altitude,deposit,.066);close(angle,0)
 }
 for(const side of ['Left','Right']){
  const jaw=find(side)
  jaw.updateMatrixWorld(true)
  const positions=jaw.geometry.attributes.position
  for(let i=0;i<positions.count;i++){
   pt.fromBufferAttribute(positions,i).applyMatrix4(jaw.matrixWorld).sub(base)
   floor=Math.min(floor,pt.y)
   if(Math.hypot(pt.x-cup,pt.z)<.174)cupGap=Math.min(cupGap,pt.y-.173)
  }
 }
 samples++
}
for(const frame of [1/144,1/60,1/21,.122]){
 const g=new FireflyDrive(),events=[]
 g.emit=e=>events.push(e)
 g.steer(-99,true)
 g.catch();g.steer(.4);g.catch()
 assert.equal(g.attempts,1)
 for(let t=0;t<1;t+=frame){check(g);g.tick(frame)}
 assert.deepEqual(events,['miss'])
 assert.equal(g.count,0)
 g.slow=true
 for(let i=0;i<3;i++){
  assert.ok(g.live)
  g.steer(g.angle,true);check(g);g.catch()
  for(let k=0;k<2000&&!g.live&&g.phase!=='done';k++){g.tick(frame);check(g)}
  assert.equal(g.count,i+1)
 }
 assert.equal(g.phase,'done')
 assert.deepEqual(events,['miss','grip','land','grip','land','grip','land','sing','finish'])
 g.catch()
 assert.equal(g.count,0);assert.equal(g.attempts,0)
 assert.equal(g.live,true)
}
assert.ok(reach-.062>cup+.13)
assert.ok(floor>.162&&cupGap>0,JSON.stringify({floor,cupGap}))
const still=new FireflyDrive()
still.motion(true)
still.catch()
assert.equal(still.count,1)
const before=still.pose()
still.tick(356)
assert.deepEqual(still.pose(),before)
still.catch()
assert.equal(still.count,1)
still.catch(still.angle);still.catch(still.angle)
assert.equal(still.phase,'done')
console.log('PASS',samples,'bench poses, IK, misses, rewards, low frame rates, still play and replay.',Math.round(cupGap*1000),'mm clear of rim')
