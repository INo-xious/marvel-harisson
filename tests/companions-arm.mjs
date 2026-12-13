import {readFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {Demonstrator,aim,claw,clampYaw} from '../src/world/demonstrator.ts'
import {ArmControl,station,gripHeight,rad} from '../src/play/arm-control.ts'

let saved=''
Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
 getItem:()=>saved,setItem:(_,v)=>saved=v
}})
const source=await readFile(new URL('../public/houses/mill-inside.glb',import.meta.url))
const {scene}=await new GLTFLoader().parseAsync(source.buffer.slice(source.byteOffset,source.byteOffset+source.byteLength),'/')
const rig=new Demonstrator(scene)
const find=id=>scene.getObjectByName('Arm'+id)
const base=find('Stand').position
const pt=new Vector3()
const close=(a,b,epsilon=1e-7)=>assert.ok(Number.isFinite(a)&&Math.abs(a-b)<epsilon,String([a,b]))
const run=new ArmControl(()=>{})
const snapshot=()=>['Shoulder','Elbow','Wrist','Palm','Left','Right','Star','Cable'].map(id=>{
 const mesh=find(id)
 return [...mesh.position.toArray(),...mesh.quaternion.toArray()]
})
const rest=snapshot()
let clearance=Infinity,floor=Infinity,pad=Infinity,count=0
function check(){
 const {angles,gap}=run.state,{height,x,z}=claw(angles)
 assert.equal(new Set(run.state.slots).size,3)
 assert.ok(gap>=0&&gap<=.3030001)
 if(run.held>=0&&height>gripHeight+.00001)close(gap,0)
 rig.drive(angles,gap)
 const shoulder=find('Shoulder'),elbow=find('Elbow'),wrist=find('Wrist'),palm=find('Palm')
 close(shoulder.position.distanceTo(elbow.position),.682)
 close(elbow.position.distanceTo(wrist.position),.78)
 close(wrist.position.distanceTo(palm.position),.426)
 close(palm.position.x-base.x,x)
 close(palm.position.z-base.z,z)
 close(palm.position.y-base.y,height+.367)
 const near=run.nearest
 for(const side of ['Left','Right']){
  const jaw=find(side)
  jaw.updateMatrixWorld(true)
  const positions=jaw.geometry.attributes.position
  for(let i=0;i<positions.count;i++){
   pt.fromBufferAttribute(positions,i).applyMatrix4(jaw.matrixWorld).sub(base)
   if(pt.y<=gripHeight+.069){
    floor=Math.min(floor,pt.y)
    for(let k=0;k<6;k++)if(k!==near){
     const pos=station(k)
     clearance=Math.min(clearance,Math.hypot(pos.x-pt.x,pos.z-pt.z)-.137)
    }
   }
   if(Math.abs(pt.y-height)<.031&&gap===0){
    const along=(pt.x-x)*Math.cos(clampYaw)-(pt.z-z)*Math.sin(clampYaw)
    pad=Math.min(pad,Math.abs(along)-.137)
   }
  }
 }
 count++
}
for(let i=0;i<6;i++){
 const {x,z}=station(i)
 const turn=Math.atan2(z,x),r=Math.hypot(x,z)
 for(const h of [gripHeight,.343]){
  const result=claw(aim(turn,r,h))
  close(result.x,x)
  close(result.z,z)
  close(result.height,h)
 }
 run.guide(x,z,.466)
 assert.equal(run.nearest,i)
}
run.reset()
run.start()
for(let i=0;i<3;i++){
 const original=run.state.angles[i]
 for(let j=0;j<9;j++)run.move(i,original+j*rad*.48)
 run.move(i,original)
}
assert.equal(run.length,6,'One command per stroke, including reversals')
for(const slot of [0,4,1,5,2,3]){
 assert.ok(run.tap(slot))
 while(run.moving){
  run.tick(1/91)
  check()
 }
 if(slot===0)assert.equal(run.tap(1),false)
}
run.save()
assert.equal(run.fitted,3)
const program=JSON.stringify(run.state)
const repeat=new ArmControl(()=>{})
repeat.replay()
repeat.tick(0,true)
assert.equal(JSON.stringify(repeat.state),program)
assert.equal(repeat.locked,false)
assert.equal(repeat.fitted,3)
repeat.reset()
repeat.replay()
while(repeat.locked)repeat.tick(.317)
assert.equal(JSON.stringify(repeat.state),program)
for(const slot of [4,2,3,1,5,0]){
 run.tap(slot)
 while(run.moving){run.tick(1/73);check()}
}
for(let step=0;step<200;step++){
 run.move(step%3,3*Math.sin(step*.47))
 const {reach,height}=claw(run.state.angles)
 assert.ok(reach>=.535&&reach<=.972&&height>=.288&&height<=.555)
 check()
}
assert.ok(clearance>.059,'All neighbouring workpieces clear the jaws')
assert.ok(floor>.103,'Jaws clear the worktop and rims')
assert.ok(pad>=0&&pad<.00002,'Closed jaws touch the handling flats within 20 µm')
rig.seek(0)
assert.deepEqual(snapshot(),rest)
console.log('PASS',count,'poses, seat separation, packed pads, program replay, saved state and demo restoration')
