import {sampleGround,type GroundInput} from './soil'

self.onmessage=(event:MessageEvent<GroundInput>)=>{
 const tiles=sampleGround(event.data)
 const transfer=tiles.flatMap(({verts,colors,normals,indices})=>[verts.buffer,colors.buffer,normals.buffer,indices.buffer])
 self.postMessage(tiles,{transfer})
}
