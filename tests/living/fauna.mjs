// Twelve minutes of simulation include the waits at the end of both
// rabbit paths and multiple laps through each direction of the bridge.
import assert from 'node:assert/strict'
import {createServer} from 'vite'
import {Vector3} from 'three'
const v=await createServer({configFile:false,logLevel:'error',cacheDir:'.cache/check/fauna-vite',optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,watch:null,hmr:false},appType:'custom'})
const m=path=>v.ssrLoadModule('/src/'+path+'.ts')
const [{RabbitRun,ground},{channel,duckLap},{shore,pathLights,height,houseEdge,houses},{locateTrees},{glide,mailbox,nightFlight}]=await Promise.all(['world/rabbits','world/ducklings','geo','world/grove','world/owl'].map(m))
await v.close()
const pair=[new RabbitRun(false),new RabbitRun(true)]
const trees=locateTrees()
const blockers=trees.map(({x,z,r})=>[x,z,r]).concat(pathLights.map(([x,z])=>[x,z,.247])).filter(([x,z])=>Math.abs(x-3)<6&&Math.abs(z-14)<5)

const minima={}
const nearest=(what,d)=>{
 assert(Number.isFinite(d))
 minima[what]=Math.min(minima[what]??Infinity,d)
}
const pts=Array.from({length:4},()=>new Vector3())
const owl=new Vector3(),prev=new Vector3()
const frames=43200
for(let f=0;f<frames;f++){
 const t=f/60
 const [a,b]=pair.map(h=>h.at(t))
 nearest('rabbits',a.pos.distanceTo(b.pos))
 if(t<60){
  for(const h of pair){
   const {x,y,z}=h.pos
   if(h.phase>0&&h.phase<1)nearest('air',y-ground(x,z))
   else assert(Math.abs(y-ground(x,z))<.000001,'feet miss a landing')
   for(const [X,Z,r]of blockers)nearest('posts',Math.hypot(X-x,Z-z)-r)
  }
 }
 for(const [index,p]of pts.entries()){
  channel((2.561+.741*t+.41*Math.sin(.496*t))%duckLap,index,p,t)
  const {x,z}=p
  const r=index?.165:.324
  nearest('jetty',Math.hypot(x-3.4,Math.abs(z)-1.11)-r-.22)
  nearest('bank',-shore(x,z)-r)
  if(Math.abs(x)<1.7)nearest('arch',2.781-Math.abs(z)-r)
  if(index>0)nearest('chicks',p.distanceTo(pts[index-1])-r-(index===1?.328:.165))
 }
 if(f/120<=nightFlight+.01){
  const s=f/120
  const yaw=glide(s,owl)
  const {x,y,z}=owl
  assert(Number.isFinite(yaw))
  if(f)assert(prev.distanceTo(owl)<.05,'flight discontinuity')
  if(!f||s>=nightFlight)assert(owl.distanceTo(mailbox)<.0001,'missed mailbox')
  prev.copy(owl)
  for(const id of houses)if(id!=='post'||(s>.84&&s<nightFlight-.84))nearest('roof',houseEdge(id,x,z))
  for(const tree of trees) {
   const d=Math.hypot(x-tree.x,z-tree.z)
   nearest('trunk',d-tree.r)
   if(y>height(tree.x,tree.z)+.46*tree.h)nearest('canopy',d-tree.h*.31)
  }
  for(const [u,v]of pathLights)nearest('light',Math.hypot(x-u,z-v))
 }
}
for(const [key,gap]of Object.entries({
 rabbits:.7,posts:.42,air:0,jetty:.47,bank:.69,arch:.9,chicks:.14,
 roof:1.64,trunk:4,canopy:3,light:1.7,
}))assert(minima[key]>gap,key+' clearance '+minima[key])
console.log(frames+' frames, minimum clearances in metres',minima)
