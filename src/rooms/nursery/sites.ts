import { clamp, type Vec } from '../../geo'
import type { Pose } from '../../living/contracts'

export const species = ['marigold','cosmos','moonflower'] as const
export type Plant = typeof species[number] | 'crystal'
export type Row = 'tray'|'pot'|'basket'|'citrus'
export type Site = {
  row:Row
  slot:number
  name:string
  at:Vec // soil surface, in library coordinates
  center:Vec
  size:Vec
}
export const vessel:Vec = [3.87,.855,-4.277]
export const vase:Vec = [1.826,.843,-4.638]
export const yaw = -.412
export const areas:Record<Row,string> = {
  tray:'Seed trays',pot:'Window pots',basket:'Hanging baskets',citrus:'Citrus trees'
}
const names:Record<Row,string> = {
  tray:'Seed tray',pot:'Window pot',basket:'Hanging basket',citrus:'Citrus tree'
}

// Match propagation() in blender/houses/library.py including the varied
// citrus heights and the centre line of the three hanging planter hooks.
function site(row:Row,slot:number,at:Vec,rise:number,size:Vec):Site {
  const [x,y,z] = at
  return {row,slot,name:names[row]+' '+(slot+1),at,center:[x,y+rise,z],size}
}
const hooks:Vec[]=[[2.151,2.112,-1.586],[4.119,2.410,-1.586],[2.293,2.405,-4.311]]
export const rows:Record<Row,Site[]> = {
  tray:[0,1].map(i=>site('tray',i,[2.342+i*.899,.985,-4.394],.096,[.841,.452,.632])),
  pot:[0,1,2,3,4].map(i=>site('pot',i,[1.594+i*.502,1.046,-1.059],.099,[.452,.664,.426])),
  basket:hooks.map((p,i)=>site('basket',i,p,-.081,[.68,.78,.53])),
  citrus:[0,1,2,3,4].map(i=>site('citrus',i,[4.499+.09*Math.sin(i*1.6),.38+.08*Math.sin(i*2.19),-1.05-i*.913],.576,[.721,1.79,.775])),
}
export const sites = Object.values(rows).flat()

// All cameras stay inside the greenhouse. On narrow screens follow the
// selected pot instead of making the full shelf impossibly small.
export function view({row,at:[x,y,z]}:Site,vaseView=false):Pose {
  const ratio=innerWidth/innerHeight
  const move=clamp((1.46-ratio)/.91)
  const match=(center:number,item:number)=>center+(item-center)*move
  const lens=(height:number)=>Math.max(height,Math.min(86,height+(1.29-ratio)*22))
  if(vaseView)return {eye:[2.296,1.394,-3.423],target:[1.882,1.143,-4.618],fov:lens(44)}
  switch(row){
    case 'tray': {
      const X=match(3.063,x+.056)
      return {eye:[X,1.82,-2.917],target:[X,1.063,-4.386],fov:lens(57)}
    }
    case 'pot': {
      const X=match(2.596,x)
      return {eye:[X,1.581,-2.617],target:[X,1.215,z],fov:lens(58)}
    }
    case 'basket':
      return {eye:[x+(x<3?.197:-.122),y-.224,z+(z<-3?1.38:-1.38)],target:[x,y-.028,z],fov:lens(53)}
    case 'citrus': {
      // Sight lines around the flower shelf and the watering can.
      if(z>-1.3)return {eye:[3.606,1.542,-2.314],target:[x,.866,z],fov:lens(67)}
      if(z< -4.3)return {eye:[3.392,1.528,-5.295],target:[x,.784,z],fov:lens(73)}
      const Z=clamp(z,-3.542,-2.122)
      return {eye:[2.656,1.632,Z],target:[x,.841,z],fov:lens(64)}
    }
  }
}

export type Patch = {plant:Plant, ready:boolean, count:number}
export type Planting = {
  tray:(Patch|null)[]
  pot:(Patch|null)[]
  basket:boolean[]
  citrus:boolean[]
  cutting:Plant|null
  flowers:Plant[]
}
export const storage='willow.brook.nursery.1'
const patch=(plant:Plant,count=1,ready=true):Patch=>({plant,count,ready})
function start():Planting {
  return {
    tray:[null,patch('cosmos',6)],
    pot:[patch('marigold'),patch('cosmos',1,false),null,null,patch('cosmos')],
    basket:[false,false,false],citrus:[false,false,false,false,false],
    cutting:null,flowers:[]
  }
}
export function read():Planting {
  const state=start()
  try {
    const raw=localStorage.getItem(storage)
    if(!raw||raw.length>2048)return state
    const value=JSON.parse(raw)
    if(!value||typeof value!=='object')return state
    for(const row of ['tray','pot'] as const){
      if(!Array.isArray(value[row]))continue
      for(const {slot} of rows[row]){
        const v=value[row][slot]
        if(v===null)state[row][slot]=null
        else if(v&&(species.includes(v.plant)||row==='pot'&&v.plant==='crystal')&&typeof v.ready==='boolean'&&Number.isInteger(v.count)
          &&v.count>=1&&v.count<=(row==='tray'?6:1)) state[row][slot]=patch(v.plant,v.count,v.ready)
      }
    }
    for(const row of ['basket','citrus'] as const){
      if(Array.isArray(value[row]))state[row]=rows[row].map(({slot})=>value[row][slot]===true)
    }
    if(species.includes(value.cutting))state.cutting=value.cutting
    if(Array.isArray(value.flowers))state.flowers=value.flowers.filter((p:Plant)=>p==='crystal'||species.includes(p)).slice(-5)
  } catch { /* Private visits use the same in-memory nursery. */ }
  return state
}
export function save(state:Planting) {
  try { localStorage.setItem(storage,JSON.stringify(state)) } catch { /* Keep the plants for this visit. */ }
}
