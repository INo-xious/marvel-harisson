import {places} from '../geo'
import {Brush,P} from './mesh'

// A curled copper leaf catches a bead of water under the central window.
// Its top is level with the 69 mm rail in blender/houses/library.py.
export const perch={x:2.78,y:1.646+.069/2,z:-.332,yaw:.17,scale:.84,legs:.026}
export const landingYaw=places.library.house[3]+perch.yaw

export function rainLeaf(b:Brush){
 const {x,y,z,yaw,scale}=perch
 const rim='#e39952',edge='#a35a37',underside='#39615a',patina='#549681'
 const rows=[
  [-.17,.036,-.002],[-.115,.059,0],[-.075,.087,0],[-.031,.108,0],
  [.028,.102,0],[.069,.081,0],[.104,.051,.004],[.131,.019,.013],[.146,.002,.023]
 ]
 const pos=(i:number,s:number)=>{
  const [d,w,h]=rows[i]
  return P(x+w*s+.18*Math.max(0,d-.05),y+h,z+d)
 }
 const down=P(0,-.009),up=P(0,1)
 for(let i=0;i<rows.length-1;i++){
  const a=pos(i,-1),d=pos(i,1),c=pos(i+1,1),e=pos(i+1,-1)
  b.face(a,e,c,d,patina,i%3===1?'#639e85':patina,up)
  b.face(a.clone().add(down),d.clone().add(down),c.clone().add(down),e.clone().add(down),underside)
  for(const side of [-1,1]){
   const l=pos(i,side),r=pos(i+1,side)
   b.face(l,r,r.clone().add(down),l.clone().add(down),edge,rim)
   b.bar(rim,l,r,.0034,.0034,5)
  }
  const ridge=P(0,.0001)
  b.bar('#d8b265',pos(i,0).add(ridge),pos(i+1,0).add(ridge),.0015,.0015,5)
 }
 for(const side of [-1,1])for(const i of [1,2,3,4,5]){
  const inset=P(0,-.0002)
  b.bar('#afd39a',pos(i,0).add(inset),pos(i+1,.85*side).add(inset),.001,.001,4)
 }
 b.limb(edge,[P(x,y-.045,-.507),P(x,y-.042,-.393),P(x,y-.009,-.334)],[.013,.01,.009],7)
 b.pole(rim,x,y-.039,-.479,.017,.014,10,[Math.PI/2,0,0])
 for(const [u,w,s] of [[.075*scale*Math.sin(yaw),.075*scale*Math.cos(yaw),.012],[-.042,.059,.005],[.067,-.011,.006]]){
  b.rock('#65c7cb',x+u,y+.154*s,z+w,s,.74*s,s,undefined,1)
  b.rock('#fff9d5',x+u+.24*s,y+.774*s,z+w+.17*s,.23*s,.15*s,.27*s)
 }
}
