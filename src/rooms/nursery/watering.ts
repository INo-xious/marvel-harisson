import type { Group, Mesh } from 'three'
import { clamp, smooth, TAU } from '../../geo'
import type { HouseHost } from '../../living/contracts'
import { P } from '../../world/mesh'
import { tap } from '../fittings'
import { brass, gilt, Timber } from '../timber'
import { type Site, vessel, yaw } from './sites'

const {cos,sin,PI}=Math
const rest=P(...vessel)
const spout=P(.386,.417,0)

export function marker(host:HouseHost,room:Group,site:Site){
  const {row,at}=site,b=new Timber()
  if(row==='tray'){
    for(const s of [-1,1]){
      b.box(brass,.322*s,-.028,.329,.096,.099,.014)
      b.stud(gilt,.322*s,-.032,.341,.017)
    }
    b.box(brass,0,-.057,.329,.647,.011,.016)
    b.box(gilt,0,-.051,.344,.068,.068,.011,[0,0,PI/4])
  }else{
    const r=row==='basket'?.206:row==='citrus'?.324:.174
    const points=Array.from({length:19},(_,j)=>P(r*cos(TAU*j/18),-.008,r*sin(TAU*j/18)))
    b.limb(gilt,points,points.map(()=>.009),6)
    const count=12
    for(let j=0;j<count;j++){
      const a=TAU*j/count
      b.rock(brass,r*.981*cos(a),-.026,r*.981*sin(a),.011,.024,.011)
    }
  }
  const mesh=b.done(host,room,'Brass nursery tag','HOUSE INSIDE',false)
  mesh.position.set(...at)
  return mesh
}

export function water(host:HouseHost,room:Group,can:Mesh){
  const b=new Timber()
  // One narrow, tapering stream and the individual drops that shear off.
  const segments=18,sides=5
  const line=Array.from({length:segments},(_,i)=>P(0,-.01*i,0))
  b.limb('#83d3ed',line,line.map((_,i)=>.008-i*.00022),sides)
  const beads=Array.from({length:24},(_,j)=>{
    const r=j%3===0?.0069:.0097
    const first=b.size
    b.rock(j%3===0?'#f7fbff':j%2?'#5fc4e4':'#a1e9ee',0,0,0,r,r*(1.51+.508*sin(j*1.32)),r)
    return [first,b.size]
  })
  const drops=b.done(host,room,'Water from the copper rose','HOUSE INSIDE',false)
  drops.visible=false
  drops.frustumCulled=false
  const pos=drops.geometry.attributes.position
  const dry=pos.array.slice()
  const tip=P(),sink=P(),target=P()
  function reset(){
    can.position.copy(rest)
    can.rotation.set(0,yaw,0,'YXZ')
    drops.visible=false
  }
  let rattled=false
  return {
    begin(){
      rattled=false
      tap(host.audio(),438,.139,.021)
    },
    reset,
    frame(site:Site,t:number){
      const {row,at}=site
      const orchard=row==='citrus',high=row==='basket',tray=row==='tray'
      // Carry the can in an arc above the bench, then tip the actual spout
      // toward the soil. Suspend it to one side of the chosen plant.
      const alongWall=row==='pot'&&site.slot===0
      const direction=orchard?.624:alongWall?-PI+.413:tray||(high&&at[2]<-3)?-PI-.413:-.413
      const fly=smooth(0,.312,t)*(1-smooth(.73,1,t))
      const turn=smooth(.188,.346,t)*(1-smooth(.643,.811,t))
      const shift=tray?.249*sin(11.6*(t-.461)):0
      const height=high?.259:orchard?.387:tray?.33:.349
      sink.set(...at)
      sink.x+=shift+(orchard?-.129:high?.115:0)
      sink.z+=tray?.089*cos(17*t):high?.062:0
      can.rotation.set(0,direction,-1.214,'YXZ')
      target.copy(sink).addScaledVector(P(0,1,0),height).sub(tip.copy(spout).applyQuaternion(can.quaternion))
      can.position.lerpVectors(rest,target,fly)
      can.position.y+=sin(PI*fly)*(tray?.278:high?.593:.976)
      can.rotation.set(0,yaw+(direction-yaw)*fly,-1.214*turn,'YXZ')
      drops.visible=t>.305&&t<.746
      if(!drops.visible)return
      if(!rattled){
        rattled=true
        const ctx=host.audio()
        for(let j=0;j<9;j++)tap(ctx,548+sin(3.792*j)*283,.084,.015,.0561*j)
      }
      tip.copy(spout).applyQuaternion(can.quaternion).add(can.position)
      const first=clamp((t-.305)/.083),last=clamp((t-.659)/.087)
      for(let j=0;j<segments;j++){
        const u=last+(first-last)*j/(segments-1)
        const bow=sin(PI*u)*.081
        const x=tip.x+(sink.x-tip.x)*u+cos(direction)*bow+.003*sin(5*u+24*t)
        const z=tip.z+(sink.z-tip.z)*u-sin(direction)*bow+.003*cos(4*u+25*t)
        const y=tip.y+(sink.y-tip.y)*(.514*u+.486*u*u)
        for(let i=j*sides;i<(j+1)*sides;i++){
          pos.setXYZ(i,x+dry[3*i],y,z+dry[3*i+2])
        }
      }
      for(let j=0;j<beads.length;j++){
        const u=(j*.38197+t*9.71)%1
        const live=u<=first&&u>=last
        const scatter=(.008+u*.025)*(j%3===0?1.82:.75)
        const bow=sin(PI*u)*.081
        const x=tip.x+(sink.x-tip.x)*u+cos(direction)*bow+scatter*sin(22*j)
        const z=tip.z+(sink.z-tip.z)*u-sin(direction)*bow+scatter*cos(22*j)
        const y=tip.y+(sink.y-tip.y)*(.514*u+.486*u*u)
        const [a,d]=beads[j]
        for(let i=a;i<d;i++){
          const k=3*i
          if(live)pos.setXYZ(i,x+dry[k],y+dry[k+1],z+dry[k+2])
          else pos.setXYZ(i,x,y,z)
        }
      }
      pos.needsUpdate=true
    }
  }
}
