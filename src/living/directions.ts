import * as T from 'three'
import valley from '../valley.json'
import {clamp,distance,isHouse,path,places,stepping,stepIndex,toWorld,walkY,type Pair,type Place} from '../geo'
import type {Footpaths} from '../world/navigation'
import type {Travel} from '../world/travel'
import {Brush,P} from '../world/mesh'
import './directions.css'

const {abs,atan2,ceil,cos,hypot,min,max,PI,sin}=Math
const gap=(a:Pair,b:Pair)=>distance(...a,...b)
const between=(a:Pair,b:Pair,f:number):Pair=>[a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f]
const stops:Partial<Record<Place,Pair>>={
 forest:[1.06,19.55],bridge:[0,0],signpost:[-2.12,-7.16],river:[-18.76,-5.96],lake:[24.24,-7.67],outlook:[9,9.38]
}
// The map pins sit on roofs, the signpost and even open water. End at
// the appropriate bit of ground, including the pots outside the library.
function doorstep(place:Place):Pair{
 if(!isHouse(place))return stops[place]!
 const [x,,z]=toWorld(place,place==='library'?[2.59,0,2.15]:place==='tea'?[-1.08,0,2.1]:
  place==='tree'?[-.43,0,2.72]:place==='shrine'?[-.46,0,2.34]:[0,0,2.43])
 return [x,z]
}

type Edge={index:number;cost:number}
type Junction={point:Pair;edges:Edge[]}

// Use the painted paths as a small network. The walking controller checks
// each connection, including the gaps between separate stretches of dirt.
// Only the first request for directions needs to build this network.
class Trails {
 private nodes:Junction[]=[]
 private paths:Footpaths
 constructor(paths:Footpaths){
  this.paths=paths
  // A lamp at the bench, two beeches west of the mill and the back
  // shore of the lake interrupt four of the painted centrelines.
  const bends=[[[-18.8,-5.8],[-19.67,-6.34],[-20.84,-5.59]],
    [[-22.76,-18.23],[-23.61,-18.32],[-24.8,-18.37]],
    [[-25.67,-26.34],[-25.33,-27.67]],[[27.82,-7.69],[29,-9],[30.16,-9.57]]]
  for(const strip of [...valley.paths,...bends]){
   for(let j=1;j<strip.length;j++){
    const a=strip[j-1] as Pair,b=strip[j] as Pair
    const n=ceil(gap(a,b)/1.29)
    for(let i=j===1?0:1;i<=n;i++){
     const point=between(a,b,i/n)
     if(!paths.open(...point,.074))continue
     const edges:Edge[]=[]
     let duplicate=false
     for(let index=0;index<this.nodes.length;index++){
      const other=this.nodes[index],cost=gap(point,other.point)
      if(cost<.127){duplicate=true;break}
      if(cost<=2.11&&paths.clear(...point,...other.point))edges.push({index,cost})
     }
     if(duplicate)continue
     const index=this.nodes.length
     for(const e of edges)this.nodes[e.index].edges.push({index,cost:e.cost})
     this.nodes.push({point,edges})
    }
   }
  }
 }
 private joins(point:Pair){
  const near=this.nodes.map((v,index)=>({index,cost:gap(point,v.point)})).sort((a,b)=>a.cost-b.cost)
  const result:Edge[]=[]
  for(const e of near){
   if(e.cost>9||result.length>=14||result.length&&e.cost>result[0].cost+clamp(result[0].cost*1.52,1.55,4.26))break
   if(this.paths.clear(...point,...this.nodes[e.index].point))result.push(e)
  }
  return result
 }
 route(from:Pair,to:Pair):Pair[]{
  const p=this.paths
  if(gap(from,to)<3.61&&p.clear(...from,...to))return [from,to]
  const start=this.joins(from),finish=this.joins(to)
  const n=this.nodes.length,weights=new Float32Array(n).fill(Infinity)
  const next=new Int16Array(n).fill(-1),done=new Uint8Array(n)
  for(const e of finish)weights[e.index]=e.cost*1.14
  if(start.length&&finish.length)for(;;){
   let best=-1,cost=Infinity
   for(let k=0;k<n;k++)if(!done[k]&&weights[k]<cost){best=k;cost=weights[k]}
   if(best<0)break
   done[best]=1
   for(const e of this.nodes[best].edges){
    if(weights[e.index]>cost+e.cost){
     weights[e.index]=cost+e.cost
     next[e.index]=best
    }
   }
  }
  let begin=-1,cost=Infinity
  for(const e of start){
   const score=weights[e.index]+e.cost*1.14
   if(score<cost){cost=score;begin=e.index}
  }
  if(begin>=0){
   const out=[from]
   for(let j=begin;j>=0;j=next[j])out.push(this.nodes[j].point)
   out.push(to)
   return out.filter((p,i)=>!i||gap(p,out[i-1])>.021)
  }
  // A visitor may start behind a building, at the falls or deep in the
  // woods. The same collision-aware search used by a walking tap brings
  // them back from there without going through trunks or across water.
  const detour=p.route(...from,...to)
  const end=detour.at(-1)
  if(!end||gap(end,to)>.54||!p.clear(...end,...to))return []
  return [from,...detour,to]
 }
}

type Point={x:number;z:number;dx:number;dz:number}
class Walk {
 private lengthAt=[0]
 readonly length:number
 constructor(readonly points:Pair[]){
  for(let i=1;i<points.length;i++)this.lengthAt.push(this.lengthAt[i-1]+gap(points[i-1],points[i]))
  this.length=this.lengthAt.at(-1)!
 }
 at(d:number):Point{
  let i=1
  while(i<this.points.length-1&&this.lengthAt[i]<d)i++
  const a=this.points[i-1],b=this.points[i],span=this.lengthAt[i]-this.lengthAt[i-1]
  const dx=(b[0]-a[0])/(span||1),dz=(b[1]-a[1])/(span||1)
  const v=clamp(d-this.lengthAt[i-1],0,span)
  return {x:a[0]+v*dx,z:a[1]+v*dz,dx,dz}
 }
 nearest(x:number,z:number){
  let off=Infinity,along=0
  for(let i=1;i<this.points.length;i++){
   const [u,v]=this.points[i-1],[a,b]=this.points[i]
   const dx=a-u,dz=b-v
   const f=clamp(((x-u)*dx+(z-v)*dz)/(dx*dx+dz*dz||1))
   const d=hypot(x-u-f*dx,z-v-f*dz)
   if(d<off){off=d;along=this.lengthAt[i-1]+f*(this.lengthAt[i]-this.lengthAt[i-1])}
  }
  return {off,along}
 }
}

// A narrow willow leaf with a folded blade, a pale central rib and a
// curved copper stem. Its pointed end always faces along the walk.
const spacing=.792
function leaf(){
 const b=new Brush()
 const mid=(u:number)=>P(.019*sin(u*PI),.004+.038*u*u,.155-.352*u)
 const edge=(u:number,s:number)=>mid(u).add(P(s*.065*Math.pow(sin(PI*u),.82)*(1.25-.56*u),.018*sin(PI*u),0))
 function vein(a:T.Vector3,c:T.Vector3,width:number){
  const l=P(-width,.003,0),r=P(width,.003,0)
  const u=a.clone().add(l),v=c.clone().add(l)
  b.face(u,v,c.add(r),a.add(r),'#fff3b5')
 }
 for(let j=0;j<8;j++){
  const a=j/8,c=(j+1)/8
  for(const s of [-1,1]){
   b.face(mid(a),edge(a,s),edge(c,s),mid(c),s<0?'#d6781d':'#ffcc50',s<0?'#f8b637':'#ffe386')
   if(j===1||j===3||j===5)vein(mid(a),edge(c,s),.0019)
  }
  vein(mid(a),mid(c),.0041)
 }
 b.bar('#db812a',P(-.008,-.006,.21),mid(0),.009,.008)
 const phase={value:0},progress={value:0},night={value:0}
 const mat=new T.ShaderMaterial({
  name:'Gold on the path',transparent:true,depthWrite:false,side:T.DoubleSide,
  uniforms:{phase,progress,night},
  vertexShader:`
   attribute float along;
   attribute vec3 color;
   uniform float progress,phase,night;
   varying vec4 tint;
   void main(){
    float d=along-progress;
    float light=pow(.5+.5*cos(2.39*along-phase),6.);
    float alpha=smoothstep(-.07,.56,d)*(1.-smoothstep(9.,15.,d));
    vec3 gold=color*(1.13+.19*night+light*.59)+vec3(.091,.065,.023)*light;
    tint=vec4(gold,alpha);
    vec3 blade=position;
    float tip=1.-smoothstep(-.2,.155,blade.z);
    blade.y+=.012*tip*(1.+sin(phase*.7+along*2.31));
    gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(blade,1.);
   }`,
  fragmentShader:`
   varying vec4 tint;
   void main(){gl_FragColor=tint;}
  `
 })
 const blade=b.end(mat,new T.Group(),'Willow leaf',false)!
 // Keep the whole walk in CPU memory. Upload at most the next 15 metres,
 // even for a route from the forest entrance all the way up to the tree.
 const positions=new Float32Array(160*16),distances=new Float32Array(160)
 const marks=new T.InstancedBufferAttribute(new Float32Array(ceil(15/spacing)+2),1).setUsage(T.DynamicDrawUsage)
 blade.geometry.setAttribute('along',marks)
 const trail=new T.InstancedMesh(blade.geometry,mat,marks.count)
 trail.name='Golden willow leaves'
 trail.count=0
 trail.visible=false
 trail.frustumCulled=false
 trail.instanceMatrix.setUsage(T.DynamicDrawUsage)
 trail.renderOrder=1
 return {trail,marks,phase,progress,night,positions,distances,first:-1,count:0}
}

function reveal(where:ReturnType<typeof leaf>,along:number){
 const {trail,marks,positions,distances,count}=where
 where.progress.value=along
 let first=max(0,where.first)
 while(first<count&&distances[first]<along-.07)first++
 while(first>0&&distances[first-1]>=along-.07)first--
 if(first===where.first)return
 where.first=first
 const end=min(count,first+marks.count)
 trail.count=end-first
 trail.instanceMatrix.array.set(positions.subarray(first*16,end*16))
 marks.array.set(distances.subarray(first,end))
 trail.instanceMatrix.needsUpdate=marks.needsUpdate=true
}

function lay(where:ReturnType<typeof leaf>,walk:Walk,foot:Footpaths){
 const {positions,distances}=where
 const up=P(),right=P(),back=P(),scale=P(),matrix=new T.Matrix4()
 let stone=-1,n=0
 for(let d=.62;d<walk.length+.21&&n<distances.length;d+=spacing){
  const q=walk.at(d),s=.063*sin(n*2.63+.31)
  let x=q.x+s*q.dz,z=q.z-s*q.dx
  if(!foot.open(x,z,.059)){x=q.x;z=q.z}
  let y=walkY(x,z),sx=0,sz=0
  if(abs(x-19)<.61&&z> -1.6&&z<6.62){
   // Centre each glint on one real stepping stone, never the gap between.
   const index=stepIndex(z)
   if(index===stone)continue
   stone=index
   const [a,h,b]=stepping[index]
   x=a;z=b;y=max(walkY(x,z),h+.034)
  }else{
   sx=clamp((walkY(x+.109,z)-walkY(x-.109,z))/.218,-.52,.52)
   sz=clamp((walkY(x,z+.109)-walkY(x,z-.109))/.218,-.52,.52)
  }
  const size=.97+.126*sin(n*5.25+.6)
  up.set(-sx,1,-sz).normalize()
  back.set(-q.dx+.091*q.dz*sin(2.7*n),0,-q.dz-.091*q.dx*sin(2.7*n))
  right.crossVectors(up,back).normalize()
  back.crossVectors(right,up)
  // Let the blade curl up among the grasses. The stem stays put.
  const curl=1+2.28*clamp(path(x,z)+.18)
  matrix.makeBasis(right,up,back).scale(scale.set(size,curl,size)).setPosition(x,y+.029,z)
  matrix.toArray(positions,n*16)
  distances[n]=d
  n++
 }
 where.count=n
 where.first=-1
 reveal(where,0)
}

function cue(dismiss:()=>void){
 const root=document.createElement('div')
 root.className='willow-bearing'
 root.hidden=true
 root.innerHTML=`<svg aria-hidden="true" viewBox="0 0 32 32">
  <path d="M16 1Q27 16 23 24L16 21 9 24Q5 16 16 1" fill="#ffcc6e"/>
  <path d="M16 3Q18 14 16 29" stroke="#fff1b9" stroke-width="1.6" fill="none" stroke-linecap="round"/>
  <path d="M16 4Q24 15 22 22L17 20Z" fill="#c7752c"/>
 </svg><span role="status"><b></b><small></small></span>
 <button type="button" aria-label="Stop directions"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6L18 18M6 18L18 6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg></button>`
 const close=root.querySelector('button')!
 close.onclick=()=>{
  if(document.activeElement===close)document.getElementById('landscape')?.focus({preventScroll:true})
  dismiss()
 }
 document.getElementById('world')!.append(root)
 return {root,needle:root.querySelector('svg')!,label:root.querySelector('b')!,hint:root.querySelector('small')!}
}

export class Directions{
 private destination?:Place
 private t:Travel
 private goal:Pair=[0,0]
 private map?:Trails
 private sign?:ReturnType<typeof cue>
 private gold?:ReturnType<typeof leaf>
 private walk?:Walk
 private last:Pair=[Infinity,Infinity]
 private along=0
 private near=false
 private bearing=Infinity
 private turn=false
 constructor(t:Travel){this.t=t}
 get target(){return this.destination}
 set(id:Place){
  const t=this.t
  if(t.world.moth.leading)t.world.moth.company(true)
  this.destination=id
  this.goal=doorstep(id)
  this.walk=undefined
  this.last=[Infinity,Infinity]
  this.bearing=Infinity
  this.turn=false
  this.sign??=cue(()=>this.clear())
  this.sign.needle.style.transform=''
  this.sign.label.textContent=places[id].title
  if(this.gold)this.gold.trail.visible=false
  t.life?.redraw()
 }
 clear(){
  if(!this.destination)return
  this.destination=undefined
  this.walk=undefined
  if(this.gold)this.gold.trail.visible=false
  if(this.sign)this.sign.root.hidden=true
  this.t.life?.redraw()
 }
 private hint(message:string){
  const s=this.sign!
  if(s.hint.textContent!==message)s.hint.textContent=message
 }
 private plan(x:number,z:number){
  this.map??=new Trails(this.t.paths)
  let end=this.goal
  if(this.destination==='library'&&distance(x,z,...end)>3.34){
   const [u,,v]=toWorld('library',[1.04,0,2.57])
   if(this.t.paths.clear(u,v,...end))end=[u,v]
  }
  const route=this.map.route([x,z],end)
  if(route.length<2){this.walk=undefined;return}
  if(end!==this.goal)route.push(this.goal)
  this.walk=new Walk(route)
  this.along=0
  if(!this.gold){
   this.gold=leaf()
   this.t.world.scene.add(this.gold.trail)
  }
  lay(this.gold,this.walk,this.t.paths)
 }
 frame(dt:number,hidden:boolean){
  if(!this.destination)return
  const t=this.t,s=this.sign!
  if(t.world.moth.leading||t.room===this.destination&&!t.upper){this.clear();return}
  const off=hidden||!!t.active||t.busy
  if(s.root.hidden!==off)s.root.hidden=off
  if(off||t.room){
   if(this.gold)this.gold.trail.visible=false
   if(t.room){
    if(this.walk){
     s.needle.style.transform=''
     this.bearing=Infinity
     this.walk=undefined
     this.last=[Infinity,Infinity]
    }
    this.hint(t.upper==='crown'?'Go down the stairs.':t.upper==='cellar'?'Climb the ladder.':t.upper?'Take the ladder down.':'Step through the door.')
   }
   return
  }
  const {eye,target}=t.current,[x,,z]=eye
  const remaining=distance(x,z,...this.goal)
  if(remaining<(this.destination==='library'?.9:1.18)&&t.paths.clear(x,z,...this.goal)){this.clear();return}
  if(distance(x,z,...this.last)>.145){
   this.last=[x,z]
   this.near=remaining<3.24&&t.paths.clear(x,z,...this.goal)
   if(!this.walk)this.plan(x,z)
   else{
    const {off,along}=this.walk.nearest(x,z)
    const q=this.walk.at(along+.35)
    if(off>1.68||off>.4&&!t.paths.clear(x,z,q.x,q.z))this.plan(x,z)
    else this.along=along
   }
  }
  const gold=this.gold,walk=this.walk
  if(!gold||!walk){
   if(gold)gold.trail.visible=false
   this.hint('Step onto a path.')
   return
  }
  if(!gold.trail.visible&&t.reduced)t.life?.redraw()
  gold.trail.visible=true
  gold.night.value=t.light
  reveal(gold,this.along)
  if(!t.reduced)gold.phase.value=(gold.phase.value+dt*3.25)%(2*PI)
  const near=this.near
  const ahead=near?{x:this.goal[0],z:this.goal[1]}:walk.at(this.along+2.73)
  const delta=atan2(ahead.x-x,z-ahead.z)-atan2(target[0]-x,z-target[2])
  const angle=atan2(sin(delta),cos(delta))
  if(abs(angle-this.bearing)>.024){
   this.bearing=angle
   s.needle.style.transform='rotate('+angle+'rad)'
  }
  const halfView=Math.atan(Math.tan(t.current.fov*PI/360)*innerWidth/innerHeight)
  const threshold=clamp(halfView*.82+.112,.355,1.17)
  this.turn=abs(angle)>threshold-(this.turn?.11:0)
  const low=near&&atan2(walkY(...this.goal)+.089-eye[1],remaining)<
    atan2(target[1]-eye[1],hypot(target[0]-x,target[2]-z))-t.current.fov*PI/360
  this.hint(this.turn?(abs(angle)>2.62?'Turn around.':angle>0?'Look right.':'Look left.'):
    near&&this.destination==='library'?'By the planters.':low?'Look down.':'')
 }
}
