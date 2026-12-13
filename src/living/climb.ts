import {clamp,mix,smooth,type Vec} from '../geo'
import {between,localLens} from '../world/lenses'
import type {Travel} from '../world/travel'
import type {Lens} from '../world/valley'
import type {UpperFloor} from './contracts'
import {tap} from '../rooms/fittings'

/** The lower set holds the ladder. Climb on that actual slope. Switch
 * to the other floor only while the hatch fills the view, then lift the
 * last half metre into the room. Descent follows the same rungs. */
export function ladderRide(t:Travel,plan:UpperFloor,goingToLanding:boolean,arrive:()=>Lens){
 const {house}=plan
 const mill=house==='mill',library=house==='library'
 const up=mill?!goingToLanding:goingToLanding
 const lower=mill?plan.height:0
 const h=mill?3.67:library?3.712:2.68
 const incline=mill?.147:library?.247:.213
 const lid=t.world.structures.inside.get(house)?.getObjectByName('Ladder hatch')
 const from=t.current
 let destination:Lens|undefined,rung=-1
 const close=()=>{if(lid)lid.rotation.x=0}
 const change=()=>{
  if(!destination)destination=arrive()
  return destination
 }
 const ladder=(p:number)=>{
  const y=mix(1.16,h-.29,p)
  const z=(library?-4.157:-4.555)-incline*y
  const depth=mix(innerWidth<innerHeight?.866:.734,.537,p)
  const x=mill?2.737+y*incline:library?-3.414:-.025
  const eye:Vec=mill?[x-depth,lower+y,-5.128]:[x,y,z+depth]
  const lift=up?mix(.47,.122,p):-mix(.203,.69,p)
  const aim:Vec=mill?[x,lower+y+lift,-5.128]:[x,y+lift,z]
  if(lid)lid.rotation.x=-1.453*smooth(.19,.82,p)
  const step=Math.floor((y-.21)/(mill?.289:.264))
  if(step!==rung){
   if(rung>=0&&!t.reduced)tap(t.life?.audio(),step%2?151:131,.094,.027)
   rung=step
  }
  return localLens(house,eye,aim,innerWidth<innerHeight?78:65,t.light)
 }
 t.passage((h<3?1.88:2.26)+(up?.138:0),{
  shade:q=>Math.max(
   smooth(0,.079,q)*(1-smooth(.079,.165,q)),
   smooth(.681,.773,q)*(1-smooth(.773,.89,q))),
  frame:q=>{
   if(q<.079)return from
   if(!up)change()
   if(q<.773){
    const f=clamp((q-.079)/.694)
    const distance=.21*f+.79*smooth(0,1,f)
    // A continuous rise, with a small pause as weight changes foot.
    const p=distance-.0058*Math.sin(distance*Math.PI*2*(h<3?5:8))
    return ladder(up?p:1-p)
   }
   close()
   const to=change()
   const d=up?.686:.17,offset=(v:Vec):Vec=>[v[0],v[1]-d,v[2]]
   return between({...to,eye:offset(to.eye),target:offset(to.target),fov:to.fov+3},to,smooth(.766,1,q))
  },
  finish(){
   close()
   t.current=change()
   t.world.pose(t.current)
   t.reset()
  },
  cancel:close
 })
}

/** Walk the centre of the 27 split-log treads in blender/houses/tree.py.
 * Look a few treads ahead rather than spinning about the camera. The two
 * soft cuts face the first step and pass through the tiny arched door. */
export function spiralStair(t:Travel,up:boolean,arrive:()=>Lens){
 const from=t.current
 let destination:Lens|undefined,rung=-1
 const change=()=>destination??=arrive()
 const tread=(j:number,r:number,h:number):Vec=>{
  const a=.909+.201*j
  return [r*Math.sin(a),h,-2.98+r*Math.cos(a)]
 }
 const spiral=(p:number)=>{
  const j=mix(-1.427,26.19,p)
  const foot=clamp((j+.789)/27)*27
  const h=1.442+.173*foot-.006*Math.sin(foot*Math.PI*2)
  const nearDoor=smooth(22.96,26.19,j)
  const r=1.921-.279*nearDoor
  const eye=tread(j,r,h)
  const aim=tread(j+(up?4.467:-4.167),1.858,h-(up?.17:.926))
  const step=Math.floor(foot)
  if(rung!==step){
   if(rung>=0&&!t.reduced)tap(t.life?.audio(),step%2?145:127,.091,.021)
   rung=step
  }
  const a=localLens('tree',eye,aim,innerWidth<innerHeight?77:69,t.light)
  if(!up||!nearDoor)return a
  return between(a,localLens('tree',eye,[.294,5.879,-1.11],a.fov,t.light),nearDoor)
 }
 t.passage(6.64,{
  shade:q=>Math.max(smooth(0,.036,q)*(1-smooth(.036,.078,q)),
                     smooth(.874,.917,q)*(1-smooth(.917,.972,q))),
  frame:q=>{
   if(q<.036)return from
   if(!up)change()
   if(q<.917){
    // Nearly constant tread speed. Ease only the first and last steps.
    const s=(q-.036)/.881
    const ease=(x:number)=>x<.062?x*x/.116312:(x-.031)/.938
    const v=s<.5?ease(s):1-ease(1-s)
    return spiral(up?v:1-v)
   }
   const end=change()
   if(!up)return end
   const start=localLens('tree',[.448,6.124,.417],[.372,5.452,2.92],end.fov,t.light)
   return between(start,end,smooth(.916,1,q))
  },
  finish(){
   t.current=change()
   t.world.pose(t.current)
   t.reset()
  }
 })
}
