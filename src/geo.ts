import valley from './valley.json'
import models from './plans.json'

export const places = valley.places
export type Place = keyof typeof places
export const placeIds = Object.keys(places) as Place[]
export const validPlace = (id:string | null): id is Place => !!id && Object.hasOwn(places,id)
export type House = { [K in Place]: typeof places[K] extends {house:number[]} ? K : never }[Place]
export const houses=placeIds.filter((id):id is House=>'house' in places[id])
export type Vec = [number,number,number]
export type Pair = [number,number]
export type RoomData = {eye:Vec,focus:Vec,left:Vec,right:Vec,exitEye:Vec,exitFocus:Vec,anchors: Record<string,Vec>,pivots: Record<string,Vec>}
export type Blueprint = {footprint:[number,number,number,number],obstacles?:number[][],circle?:Vec,approach:Vec,aim:Vec,pivots?:Record<string,Vec>,anchors?:Record<string,Vec>,inside?:RoomData}
export const plans = models as unknown as Record<House,Blueprint>
export const isHouse = (where:Place):where is House=>'house'in places[where]
// Building thresholds are fixed in the map. Sample the same transform for
// terrain, plants and navigation without recalculating hundreds of thousands
// of sines and cosines, or doing a string lookup in both source files.
export const foundations=houses.map(id=>{
 const [x,z,y,angle]=places[id].house
 const {circle,footprint}=plans[id]
 return {id,x,z,y,c:Math.cos(angle),s:Math.sin(angle),circle,footprint}
})
const basis=Object.fromEntries(foundations.map(row=>[row.id,row])) as Record<House,typeof foundations[number]>
export function toWorld(id:House,point:number[]):Vec{
 const {x,z,y,c,s}=basis[id]
 return [x+point[0]*c+point[2]*s,y+point[1],z+point[2]*c-point[0]*s]
}
export function localXZ(id:House,x:number,z:number):Pair{
 const {x:X,z:Z,c,s}=basis[id]
 return [(x-X)*c-(z-Z)*s,(x-X)*s+(z-Z)*c]
}
export const clamp=(v:number,a=0,b=1)=>Math.max(a,Math.min(b,v))
export const smooth=(a:number,b:number,x:number)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
export const mix=(a:number,b:number,t:number)=>a+(b-a)*t
export const bell=(x:number)=>Math.exp(-x*x)
export const TAU=Math.PI*2
export const random=(start:number)=>{
 let seed=start|0
 const n=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
 return {next:n,range:(a:number,b:number)=>mix(a,b,n()),pick:<T>(a:T[])=>a[Math.floor(n()*a.length)]}
}
export const distance=(x:number,z:number,a:number,b:number)=>Math.sqrt((x-a)**2+(z-b)**2)
export function segment(x:number,z:number,a:number,b:number,c:number,d:number){
 const dx=c-a,dz=d-b
 const t=clamp(((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz||1))
 return distance(x,z,a+dx*t,b+dz*t)
}
const lattice=new Float32Array(16384), rng=random(6402)
for(let i=0;i<lattice.length;i++)lattice[i]=rng.next()*2-1
function q(x:number,z:number){return lattice[(x&127)+((z&127)<<7)]}
export function noise(x:number,z:number){
 const a=Math.floor(x),b=Math.floor(z),u=x-a,v=z-b
 return mix(mix(q(a,b),q(a+1,b),u*u*(3-2*u)),mix(q(a,b+1),q(a+1,b+1),u*u*(3-2*u)),v*v*(3-2*v))
}
const sources=valley.water
export function stream(x:number){
 let i=1
 while(i<sources.length-1&&x>sources[i][0])i++
 const [a,b]=sources[i-1],[c,d]=sources[i]
 const f=clamp((x-a)/(c-a)),v=sources[Math.max(0,i-2)],w=sources[Math.min(sources.length-1,i+1)]
 const m1=(d-v[1])/(c-v[0])*(c-a),m2=(w[1]-b)/(w[0]-a)*(c-a)
 return mix(b,d,f*f*(3-2*f))+f*(1-f)*(m1*(1-f)-m2*f)
}
const {sin,cos,abs,max,min,hypot}=Math
export const halfWidth=(x:number)=>3.15+.33*sin(.55*x)+.22*sin(x*1.22)+1.04*bell((x-5.6)/3.45)
export const shore=(x:number,z:number,mid=stream(x),half=halfWidth(x))=>abs(z-mid)-half+.145*noise(x*1.7,z*1.7)+.17*sin(x*1.26+z*1.44)
export const lake=valley.lake
const [lx,lz,rx,rz]=lake
export const pond=(x:number,z:number)=>(Math.sqrt(((x-lx)/rx)**2+((z-lz)/rz)**2)-1)*rz+.19*noise(x*.86,z*.87)
export const waterline=(x:number,z:number)=>min(shore(x,z),pond(x,z))
// Irregular parallel rock shelves. Water and terrain must bend at the same crests.
export const crest=(x:number,z:number)=>x+.43*sin(z*1.69+.6)+.26*sin(z*3.47)+.12*noise(x,z*3.13)
export const fallLevel=(x:number,z:number)=>{
 if(x>-22)return 0
 const u=crest(x,z)
 // The headwater reaches the crown of the grotto from the western hills.
 // Keep the bottom of the basin low underneath its vaulted roof.
 const source=x< -30.58?3.36*smooth(-30.59,-33.74,x+.106*sin(1.61*z)):0
 return .38*smooth(-23.02,-23.65,u)+.67*smooth(-24.32,-24.79,u)+1.19*smooth(-26.75,-27.27,u)+source
}
// Keep the map, the lit sign and the clearance of both arms in one place.
const [postX,postZ]=places.signpost.pin
export const fork={x:postX,z:postZ,angle:.57}
const forkCos=cos(fork.angle),forkSin=sin(fork.angle)
export function signClearance(x:number,z:number){
 const a=x-postX,b=z-postZ
 const u=a*forkCos-b*forkSin,v=a*forkSin+b*forkCos
 // A round contact at the foot and a shallow capsule along the arrow boards.
 return min(hypot(a,b)-.35,hypot(u-clamp(u,-1.14,.96),v-.15)-.316)
}
export const seat:[number,number,number,number]=[-19.08,-4.78,.987,-.72]
// The curtain falls on the north end of the second shelf. In its local
// axes +z is downstream, towards the illuminated bench.
export const fallPortal={x:-25.794,y:1.035,z:-2.88,angle:1.984}
export const underLedge=(x:number,z:number):Pair=>{
 const u=x-fallPortal.x,v=z-fallPortal.z,c=cos(fallPortal.angle),s=sin(fallPortal.angle)
 return [u*c-v*s,u*s+v*c]
}
// Cut the uphill triangles where the footway passes into the hillside.
// The upper stream has its own curved bed on the roof of the passage.
export function crossesBore(x:number,z:number){
 if(x>-29||x<-34.5||z>2.5||z< -3.2)return false
 const [u,v]=underLedge(x,z)
 return abs(u)<1.41&&v< -5.526&&v> -7.957
}
// World coordinates of the sluice, the landing and the crystal pool.
// They share a single physical frame with the rock shelf at the falls.
export function inFalls(x:number,y:number,z:number):Vec{
 const {x:a,y:h,z:b,angle}=fallPortal,c=cos(angle),s=sin(angle)
 return [a+x*c+z*s,h+y,b+z*c-x*s]
}
export function ledgePath(z:number){
 return .81*smooth(.61,2.59,z)
}
export function onLedge(u:number,v:number,pad=0,hollow=false){
 const width=v<-.63?.583:.433
 return v>=(hollow?-4.853:-3.85)+pad&&v<=2.79&&abs(u-ledgePath(v))<width-pad
}
export function ledgeFloor(v:number){
 return 1.48-1.18*smooth(-1.67,2.78,v)
}
export const readingLamp:Pair=[-20.43,-4.97]
export const branch:Vec=[-21.08,1.638,-3.61]
export const nearSeat=(x:number,z:number):Pair=>{
 const [a,b,,q]=seat
 return [(x-a)*cos(q)-(z-b)*sin(q),(x-a)*sin(q)+(z-b)*cos(q)]
}
export const deck=(z:number)=>.84+.74*(1-clamp(abs(z)/5)**2)
export const pathLights:Pair[]=[[.16,15.43],[5.07,12.7],[-3.34,5.62],[-3.97,-5.07],[8.54,-5.09]]
// Buckets bound the cost of testing proximity to the path on every terrain vertex.
const cells=new Map<number, number[][]>()
const key=(x:number,z:number)=> (Math.floor(x/4)+128)*512+Math.floor(z/4)
valley.paths.forEach((path,i)=>{
 for(let j=1;j<path.length;j++){
  const [x,z]=path[j-1],[a,b]=path[j]
  const w=i===0?1.13:i<8?.88:.67
  for(let xx=Math.floor((min(x,a)-4)/4)*4;xx<=max(x,a)+4;xx+=4)
   for(let zz=Math.floor((min(z,b)-4)/4)*4;zz<=max(z,b)+4;zz+=4){
    const k=key(xx,zz)
    if(!cells.has(k))cells.set(k,[])
    cells.get(k)!.push([x,z,a,b,w])
   }
 }
})
export function path(x:number,z:number){
 let f=4
 const list=cells.get(key(x,z))
 if(list)for(const k of list)f=min(f,segment(x,z,k[0],k[1],k[2],k[3])-k[4])
 return f+noise(.8*x,.83*z)*.129+sin(2.6*x+z)*.04
}
export const boxEdge=(x:number,z:number,r:number[])=>max(r[0]-x,x-r[2],r[1]-z,z-r[3])
export function houseEdge(id:House,x:number,z:number){
 const {x:a,z:b,c,s,circle,footprint}=basis[id]
 const u=(x-a)*c-(z-b)*s,v=(x-a)*s+(z-b)*c
 return circle?distance(u,v,circle[0],circle[1])-circle[2]:boxEdge(u,v,footprint)
}
// Individual crowns, ordered north to south. Their tops, markers and
// footfalls all use these coordinates. The strip in crosses() is only a
// routing edge between banks, never a surface on which to stand.
export const stepping=valley.stepping as Vec[]
export const riverPost=valley.riverPost as {letter:Pair,post:Pair}
export const stepIndex=(z:number)=>{
 let i=0
 while(i<stepping.length-1&&z>(stepping[i][2]+stepping[i+1][2])*.5)i++
 return i
}
export const onSteps=(x:number,z:number)=>abs(x-19)<.567&&z>-.913&&z<6.041
export function height(x:number,z:number,edge=path(x,z),bank=shore(x,z),d=min(bank,pond(x,z))){
 const f=smooth(-.38,1.28,edge)
 let land=.94+noise(x*.28,z*.28)*.14+f*(noise(x*1.43,z*1.43)*.11+.26*noise(x*.54,z*.54))-.072*(1-f)
 const high=smooth(-10,-31,z)
 land+=high*(1.66+3.86*bell((x-2)/12)+.34*noise(x*.24,z*.17))
 land+=1.15*smooth(-3,-14,z)*smooth(-19,-28,x)
 land+=f*(.55*noise(.14*x,.15*z)+.2)*smooth(8,15,distance(x,z,1,-1))
 land+=max(0,abs(x)-31,-z-40,z-22)*(.33+.18*noise(.14*x,.17*z))
 // Land the eight thresholds, anchoring the entire floor below each building.
 for(const {id,x:a,z:b,y} of foundations){
  if(abs(a-x)>12||abs(b-z)>13)continue
  const e=houseEdge(id,x,z)
  if(e<3.66)land=mix(land,y-.038,1-smooth(.76,3.66,e))
 }
 const fall=fallLevel(x,z)
 if(bank<7.3)land+=fall*(1-smooth(2.3,7.3,bank))
 if(abs(z)>3.2&&abs(z)<5.65&&abs(x)<1.92)land=mix(land,.817,(1-smooth(1.22,1.92,abs(x)))*(1-smooth(.22,.68,abs(abs(z)-4.95))))
 const rim=smooth(-1.12,1.24,d)
 land=mix(-1.09+fall+.13*noise(x,z),land,rim)
 if(x< -25&&z>-13&&z<5){
  // Ease the two walkable shoulders into the higher source. The water
  // itself passes above the cave on a separate, curved bed.
  const flank=smooth(-25,-29.84,x)*smooth(-34.2,-30.5,x)
  const ridge=smooth(.12,1.68,bank)*(1-smooth(1.91,5.75,bank))
  land+=flank*ridge*(2.04+.36*noise(x*.67,z*.58))
 }
 if(x<-16&&x>-22&&z>-7&&z<-2.4){
  const e=boxEdge(...nearSeat(x,z),[-1.14,-.35,1.14,.39])
  land=mix(land,seat[2]-.07,1-smooth(0,.51,e))
 }
 if(x<-14&&x>-27&&z<-15&&z>-26) {
  const [u,v]=localXZ('mill',x,z)
  const apron=boxEdge(u,v,[-5.75,1.51,-1.31,3.68])
  land=mix(land,places.mill.house[2]-.167,(1-smooth(-.03,1.72,apron))*smooth(1.32,2.13,v))
  land-=.66*(1-smooth(-.14,.32,boxEdge(u,v,[-5.6,.13,-1.76,1.51])))
 }
 return land
}
export function walkY(x:number,z:number){
 if(abs(x)<1.32&&abs(z)<5.05)return deck(z)
 if(x>1.18&&x<3.57&&abs(z)<1.29)return 1.53
 if(abs(x-19)<.753&&z>=-.81&&z<=5.96){
  const [a,h,b]=stepping[stepIndex(z)]
  if(((x-a)/.423)**2+((z-b)/.326)**2<=1)return max(h,height(x,z))
 }
 return height(x,z)
}
export const walkBounds=[-32.5,-41.5,33,22.5]
export function crosses(x:number,z:number){
 if(abs(x)<1.04&&abs(z)<5.25)return true
 if(x>=.69&&x<3.4&&abs(z)<1.01&&!(abs(x-1.21)<.22&&abs(z)<.22))return true
 if(onSteps(x,z))return true
 return false
}
