// This runs against the shipping packed GLBs. Guard the joinery selectors
// when a room is re-exported and vertex order or quantisation changes.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { MeshBasicMaterial, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { createServer } from 'vite'

const server=await createServer({
  configFile:false,logLevel:'error',cacheDir:'.cache/test-furnishings',
  optimizeDeps:{noDiscovery:true},
  server:{middlewareMode:true,watch:null,hmr:false},appType:'custom'
})
const paint=new MeshBasicMaterial()
const counts={cottage:[7,8],library:[4,7],mill:[5,4],observatory:[0,4],post:[2,0]}

function parts(scene,name) {
  const mesh=scene.getObjectByName('Moving joinery · '+name)
  if(!mesh)return null
  const position=mesh.geometry.attributes.position
  const indices=mesh.geometry.index.array
  const points=()=>Array.from({length:position.count},(_,i)=>new Vector3().fromBufferAttribute(position,i))
  const original=points()
  return (id,drawer,closed)=>{
    const current=points()
    const distance=current.map((p,i)=>p.distanceTo(original[i])).filter(n=>n>.00001)
    if(closed){
      assert.equal(distance.length,0,id+' returns to its exact closed pose')
      return
    }
    if(drawer){
      assert.equal(distance.length,name==='Shell'?72:0,id+' moves precisely the face, button and pull')
      assert.ok(distance.every(x=>Math.abs(x-.339)<.00001),id+' keeps the runner straight')
    } else {
      if(name==='Shell')assert.ok(distance.length>=72,id+' swings its real frame')
      for(let j=0;j<indices.length;j++){
        const a=indices[j],b=indices[j%3===2?j-2:j+1]
        const drift=Math.abs(current[a].distanceTo(current[b])-original[a].distanceTo(original[b]))
        assert.ok(drift<.04,id+' pulled a fixed triangle away from the wall')
      }
    }
  }
}

try {
  const {Fittings}=await server.ssrLoadModule('src/rooms/fittings.ts')
  const {sashes}=await server.ssrLoadModule('src/rooms/sashes.ts')
  const {drawers}=await server.ssrLoadModule('src/rooms/drawers.ts')
  for(const [house,count] of Object.entries(counts)){
    const b=await readFile('public/houses/'+house+'-inside.glb')
    const {scene}=await new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'')
    const props=[],host={
      world:{art:{ink:()=>paint}},still:true,level:house,prop:p=>props.push(p),
      audio(){},redraw(){},rain:1,focus(cfg){cfg.frame(1);this.end=cfg.end}
    }
    const targets=['Shell','Glow']
    const total=()=>targets.reduce((n,name)=>{
      const base=scene.getObjectByName(name)?.geometry.index.count ?? 0
      const free=scene.getObjectByName('Moving joinery · '+name)?.geometry.index.count ?? 0
      return n+base+free
    },0)
    const before=total()
    const fit=new Fittings(scene)
    sashes(host,house,scene,fit,[])
    drawers(host,house,scene,fit)
    fit.finish()
    assert.equal(total(),before,'Rebatching preserves every original triangle')
    const check=targets.map(name=>parts(scene,name)).filter(Boolean)
    assert.ok(check.length)
    const kinds=[0,0]
    for(const prop of props) {
      const drawer=prop.id.includes('-drawer-')
      kinds[Number(drawer)]++
      prop.act()
      for(const validate of check)validate(prop.id,drawer,false)
      if(drawer)host.end()
      else prop.act()
      for(const validate of check)validate(prop.id,drawer,true)
    }
    assert.deepEqual(kinds,count,house)
  }
  console.log('18 hinged windows and 23 sliding drawers passed')
} finally {
  paint.dispose()
  await server.close()
}
