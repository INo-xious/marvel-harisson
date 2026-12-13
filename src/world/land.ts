import * as T from 'three'
import {random,waterline,path,height,stream,halfWidth,stepping} from '../geo'
import {rgb,tiles} from './mesh'
import type {Painter} from './shade'
import {squares,sampleGround,type Trunk,type SoilTile} from './soil'
export type {Trunk} from './soil'
const {abs}=Math

function prepare(roots:Trunk[]){
 const palette=['#ba7649','#d6975b','#f4cc8d','#aa6146','#665756','#467270','#497743','#98b542','#c4cc61','#2a6254','#44745b'].map(hex=>new T.Color(hex))
 const input={roots,palette}
 // Some embedded browsers disallow workers or fail to load the script.
 // Render the same banks locally if creation, execution or delivery fails.
 return new Promise<SoilTile[]|undefined>(resolve=>{
  if(typeof Worker==='undefined'){resolve(undefined);return}
  let thread:Worker|undefined
  let closed=false
  const finish=(data?:SoilTile[])=>{
   if(closed)return
   closed=true
   clearTimeout(limit)
   thread?.terminate()
   resolve(data)
  }
  const limit=setTimeout(()=>finish(),3500)
  try{
   thread=new Worker(new URL('./riverbed.worker.ts',import.meta.url),{type:'module',name:'Willow Brook · terrain'})
   thread.onmessage=e=>finish(e.data)
   thread.onerror=err=>{err.preventDefault();finish()}
   thread.onmessageerror=()=>finish()
   thread.postMessage(input)
  }catch{finish()}
 }).then(tiles=>tiles??sampleGround(input))
}

export async function valleyFloor(p:Painter,roots:Trunk[]){
 const banks=prepare(roots)
 const {range:u,pick}=random(12475)
 const floor=new T.Group()
 floor.name='The valley';p.scene.add(floor)
 const meshes=squares.map(([xx,zz])=>{
  const tile=new T.Mesh(new T.BufferGeometry(),p.ink('BANK'))
  tile.name='Bank '+xx+','+zz
  tile.castShadow=true
  floor.add(tile)
  return tile
 })
 const rocks=tiles('Waterworn stones',p,'PLAIN',floor,14)
 const stones=['#876e5c','#867973','#979581','#635c60','#86746c','#8b816a','#b09b80']
 for(let i=0;i<2020;i++){
  const x=u(-34,34),z=stream(x)+pick([-1,1])*(halfWidth(x)+u(-1.34,.73))
  if(abs(x)<1.35||abs(x-19)<.84)continue
  const y=height(x,z),s=i%12===0?u(.23,.66):u(.027,.165)
  const R=rocks.at(x,z),h=s*u(.44,1.04)
  R.rock(rgb(pick(stones),u(.72,1.15)),x,y,z,s,h,s*u(.56,1.23),[u(-.4,.4),u(0,6),u(-.36,.36)],s>.32?-1:0,.51)
  if(s>.27&&y+h>.38)R.rock(pick(['#637738','#7a953a','#799438']),x,y+.73*h,z,s*.77,h*.43,s*.68,[0,u(0,6),0])
 }
 for(let i=0;i<5300;i++){
  const x=u(-29,28),z=u(-29,22),f=path(x,z)
  if(f>.28||f<-.94||waterline(x,z)<1)continue
  const s=u(.019,.089)
  rocks.at(x,z).rock(pick(['#d6b170','#b48f67','#b27842','#977858','#efd49f']),x,height(x,z)+.009,z,s,.42*s,s*.78,[0,u(0,6),0])
 }
 for(const [x,y,z] of stepping)rocks.at(x,z).rock('#8c8381',x,y-.19,z,u(.49,.65),.235,.45,[.01,u(-.28,.28),.017],-1)
 rocks.finish(36,16)
 for(const [i,{verts,colors,indices,normals}] of (await banks).entries()){
  const tile=meshes[i],g=tile.geometry
  for(const [n,a] of [['position',verts],['normal',normals],['color',colors]] as const)g.setAttribute(n,new T.BufferAttribute(a,3))
  g.setIndex(new T.BufferAttribute(indices,1))
  p.regions.add(tile)
 }
 return floor
}
