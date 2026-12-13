import { BufferGeometry, Group, type Material, Mesh } from 'three'
import { Timber } from '../timber'
import { vessel, yaw } from './sites'

const {abs,sin,cos}=Math
const c=cos(yaw),s=sin(yaw)
const [cx,cy,cz]=vessel

// Recover the actual copper can from the packed house mesh. The semicircle
// on the left comes very close to one side of the tray. Its thin profile
// separates it from the tray's timber rail.
function copper(x:number,y:number,z:number) {
  const u=c*(x-cx)-s*(z-cz), v=y-cy, d=s*(x-cx)+c*(z-cz)
  if(v<.003||v>.496||abs(d)>.164)return false
  return u>=-.163&&u<=.163 ||
    u<-.163&&u>-.273&&abs(d)<.024 ||
    u>.163&&u<.45&&(abs(d)<.024||abs(d)<.084&&v>.135)
}

export function freeCan(library:Group) {
  const mesh=library.getObjectByName('Shell') as Mesh<BufferGeometry,Material>
  const g=mesh.geometry,{position:pos,color,normal}=g.attributes,scale=mesh.scale.x
  const mark=new Uint8Array(pos.count)
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i)*scale
    if(x<1.207||x>4.374)continue
    const z=pos.getZ(i)*scale,y=pos.getY(i)*scale
    if(x>3.568&&z< -3.94&&z> -4.681&&copper(x,y,z))mark[i]=1
    // Remove only the baked seedlings and cut blooms. Soil, ticket
    // illustrations, tray frames, clay rims and hanging vines stay put.
    else if(x>1.91&&x<3.681&&z< -4.13&&z> -4.675&&y>.929&&y<1.229){
      if(color.getY(i)>color.getX(i)||x>2.931&&z< -4.431&&z> -4.588&&y>1.079)mark[i]=2
    } else if(x<3.963&&z<-.771&&z> -1.338&&y>.971&&y<1.548){
      if(y>1.049||color.getY(i)>color.getX(i)&&color.getZ(i)<color.getY(i)*.74)mark[i]=3
    }
  }
  const index=g.index!.array,keep:number[]=[],can=new Timber()
  const remap=new Map<number,number>()
  for(let i=0;i<index.length;i+=3){
    const a=index[i],b=index[i+1],d=index[i+2],tag=mark[a]
    if(tag===0||mark[b]!==tag||mark[d]!==tag){
      keep.push(a,b,d)
      continue
    }
    if(tag!==1)continue
    for(const k of [a,b,d]){
      let id=remap.get(k)
      if(id===undefined){
        const x=pos.getX(k)*scale-cx,z=pos.getZ(k)*scale-cz
        const nx=normal.getX(k),nz=normal.getZ(k)
        id=can.size
        remap.set(k,id)
        can.pos.push(c*x-s*z,pos.getY(k)*scale-cy,s*x+c*z)
        can.nor.push(c*nx-s*nz,normal.getY(k),s*nx+c*nz)
        can.col.push(color.getX(k),color.getY(k),color.getZ(k))
        can.uv.push(0,0)
      }
      can.idx.push(id)
    }
  }
  const out=can.end(mesh.material,library,'The greenhouse watering can',true)!
  out.position.set(...vessel)
  out.rotation.set(0,yaw,0,'YXZ')
  g.setIndex(keep)
  return out
}
