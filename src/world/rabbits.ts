import * as T from 'three'
import {clamp,height,mix,smooth} from '../geo'
import {P} from './mesh'
import {soilSpacing} from './soil'
import {Animal} from './animal'
import type {Painter} from './shade'

const {hypot,atan2,cos,sin,PI}=Math
const milk='#fff0cb',ink='#221729',pink='#f59282'

// The little feet need the actual triangle, especially where the worn
// path meets a raised clump of grass. Cache the few grid corners we visit.
const grid=new Map<number,number>()
function sample(i:number,j:number){
 const key=i*4096+j
 let h=grid.get(key)
 if(h===undefined){
  h=height(i*soilSpacing,j*soilSpacing)
  grid.set(key,h)
 }
 return h
}
export function ground(x:number,z:number){
 const i=Math.floor(x/soilSpacing),j=Math.floor(z/soilSpacing)
 const u=x/soilSpacing-i,v=z/soilSpacing-j
 const b=sample(i+1,j),c=sample(i,j+1)
 return u+v<1?sample(i,j)*(1-u-v)+b*u+c*v:
  sample(i+1,j+1)*(u+v-1)+b*(1-v)+c*(1-u)
}

// Landmarks along a figure through the clover: x, z, rest, number of
// bounds to the next mark. Stop to listen mostly off the footpath.
const round=[
 [4.718,14.923,.463,2],[3.413,14.629,1.937,3],[1.091,14.247,.423,2],
 [.074,13.343,4.726,2],[.783,12.3,.627,4],[3.617,12.199,3.631,2],
 [4.061,13.53,1.538,2]
]
const little=[
 [5.041,14.213,1.543,3],[3.867,14.041,2.116,4],[1.562,13.674,.483,2],
 [1.174,13.048,6.791,3],[1.328,11.632,.632,5],[3.84,11.515,3.818,2],
 [4.194,12.554,1.082,3]
]

type Bound={x:number,z:number,y:number,a:number,rest:number,turn:number,
 endX:number,endZ:number,endY:number,flight:number,air:number,start:number,stop:number}
export class RabbitRun{
 private hops:Bound[]=[]
 period=0
 pos=P()
 yaw=0
 phase=0
 bounce=0
 listening=0
 constructor(young:boolean){
  const trail=young?little:round
  for(let i=0;i<trail.length;i++){
   const [x,z,rest,count]=trail[i]
   const [toX,toZ]=trail[(i+1)%trail.length]
   const dx=(toX-x)/count,dz=(toZ-z)/count
   const a=atan2(-dz,dx),flight=.272+.183*hypot(dx,dz)
   for(let j=0;j<count;j++){
    const px=x+j*dx,pz=z+j*dz
    const start=this.period,pause=j?0:rest
    this.period+=pause+.078+flight+.094
    this.hops.push({x:px,z:pz,y:ground(px,pz),a,rest:pause,turn:0,endX:px+dx,endZ:pz+dz,
     endY:ground(px+dx,pz+dz),flight,air:9.81*flight*flight/8,start,stop:this.period})
   }
  }
  this.hops.forEach((h,i)=>{
   const prev=this.hops[(i+this.hops.length-1)%this.hops.length]
   h.turn=atan2(sin(h.a-prev.a),cos(h.a-prev.a))
  })
 }
 at(t:number){
  // Both set off from the thicket together. The shorter route waits
  // here, otherwise the two paths gradually drift into each other.
  const u=Math.min(t%30,this.period-.00001)
  const h=this.hops.find(v=>u<v.stop)!
  const age=u-h.start-h.rest
  const f=clamp((age-.078)/h.flight)
  this.phase=f
  this.bounce=smooth(0,.078,age)*(1-smooth(.078+h.flight,.172+h.flight,age))
  this.listening=age<0?smooth(0,.306,u-h.start)*smooth(0,.287,-age):0
  this.yaw=h.a-h.turn*(1-smooth(-Math.min(.41,h.rest),.194,age))
  this.pos.set(mix(h.x,h.endX,f),mix(h.y,h.endY,f)+4*h.air*f*(1-f),mix(h.z,h.endZ,f))
  return this
 }
}

function kit(p:Painter,young:boolean){
 const rig=new Animal()
 const fur=young?'#fff2d7':'#bd6934',cream=young?'#fffaee':milk,patch=young?'#c48053':'#82422c'
 const flank=young?'#f3c295':'#a75530'
 const spine=rig.part(rig.root,0,.187,0,b=>{
  b.rock(fur,-.047,.012,0,.213,.166,.145,[0,0,.062],2)
  b.rock(cream,.046,-.032,0,.157,.116,.12,[0,0,.113],1)
  b.rock(fur,.103,.029,0,.149,.142,.133,[0,0,.372],1)
  b.rock(cream,.101,.011,0,.159,.124,.123,[0,0,.27],1)
  b.rock(fur,-.042,.076,0,.162,.115,.106,[0,0,-.147],1)
  if(young)b.rock(flank,-.104,.127,0,.112,.071,.082,undefined,1)
 })
 const tail=rig.part(spine,-.226,.057,0,b=>{
  b.rock(cream,-.027,.01,0,.088,.083,.078,[0,0,-.33],1)
 })
 const face=rig.part(spine,.161,.133,0,b=>{
  b.rock(fur,.003,.008,0,.141,.143,.145,undefined,2)
  b.rock(cream,.05,-.063,0,.105,.084,.12,[0,0,.059],1)
  for(const s of [-1,1]){
   // A cream half-moon below each eye. The small highlight is a
   // separate bead so it turns with the head even at grazing angles.
   b.rock(cream,.077,-.042,.069*s,.084,.067,.079,undefined,1)
   b.rock(young&&s===1?patch:flank,.06,.026,.102*s,.067,.071,.034,[.08,.42*s,.39],1)
   b.rock(ink,.089,.017,.12*s,.03,.039,.023,undefined,1)
   b.rock('#fffff5',.103,.031,.136*s,.009)
   b.rock('#ffb08a',.096,-.025,.134*s,.023,.009,.01)
   b.rock(cream,.125,-.044,.029*s,.047,.035,.04,undefined,1)
   b.bar(patch,P(.158,-.057,.002*s),P(.152,-.065,.033*s),.003)
  }
  b.rock(cream,.082,.086,0,.03,.061,.039,[0,0,-.26],1)
  b.rock(cream,.135,-.038,0,.049,.051,.053,undefined,1)
 })
 const nose=rig.part(face,.175,-.032,0,b=>b.rock('#dc6e65',0,0,0,.023,.016,.022))
 const ears=[-1,1].map(s=>rig.part(face,-.026,.098,.058*s,b=>{
  b.rock(young&&s===-1?patch:fur,0,.103,0,.041,.159,.057,[0,0,.038],2)
  b.rock(pink,.026,.115,.002*s,.02,.119,.037,[0,0,.038],1)
  b.rock('#ffb097',.036,.073,.002*s,.014,.047,.023)
 }))
 const paws=[-1,1].map(s=>{
  const hind=rig.part(spine,-.125,-.019,.097*s,b=>{
   b.rock(fur,0,.005,0,.116,.124,.066,[0,0,-.326],1)
   b.rock(flank,-.037,-.063,0,.066,.094,.051,[0,0,.184],1)
   b.rock(cream,.009,-.13,.01*s,.114,.044,.057,[0,0,-.021],1)
  })
  const front=rig.part(spine,.129,-.037,.065*s,b=>{
   b.rock(fur,0,-.041,0,.052,.089,.048,[0,0,.031],1)
   b.rock(cream,.029,-.118,0,.066,.039,.045,[0,0,.052],1)
  })
  return {hind,front}
 })
 const m=rig.mount(p,young?'The smaller rabbit':'The chestnut rabbit',.976)
 const route=new RabbitRun(young)
 const size=young?.816:1.067
 return {m,route,step(t:number,scale:number){
  const {pos,yaw,phase:f,bounce, listening}=route.at(t)
  const flight=sin(PI*f),flex=cos(PI*f),press=bounce*(1-flight)
  const n=young?.67:0,breath=sin(4.13*t+n)
  const sniff=(.5+.5*sin(3.16*t+n))**2*listening
  const ear=sin(t*6.5+n)
  m.scale.setScalar(size*scale)
  m.position.copy(pos)
  m.rotation.y=yaw
  spine.position.y=.187-.036*press+.007*breath*listening
  spine.rotation.z=.234*flight*flex+.138*listening-.183*sniff
  face.rotation.set(.081*listening*ear,.492*sin(2.81*t+n)*listening,-.192*press-.18*flight*flex-.674*sniff+.058*ear,'YXZ')
  tail.rotation.z=.477*flight+.191*breath
  nose.position.x=.175+.007*sin(t*24.8)
  for(let i=0;i<2;i++){
   const s=i?1:-1
   const twitch=sin(21*t+i)*(.5+.5*sin(t*2.41+s))**28
   ears[i].rotation.set(s*(.207+.089*ear)+twitch*.114,s*.186,.28+.594*flight+.116*sin(f*PI*2)+s*.11+.222*twitch)
   const {hind,front}=paws[i]
   hind.rotation.z=flight*(-.853-.821*flex)+.543*press
   front.rotation.z=flight*(.38-.761*flex)+.387*press
   front.position.y=-.04-.016*listening+.036*press
  }
  rig.pose()
 }}
}

function shade(art:Painter){
 const g=new T.BufferGeometry()
 const n=16
 const xyz=new T.BufferAttribute(new Float32Array((n+1)*3),3).setUsage(T.DynamicDrawUsage)
 const colors=new Float32Array((n+1)*4),faces=[]
 for(let i=0;i<n;i++)faces.push(0,i+1,1+(i+1)%n)
 colors[3]=1
 g.setAttribute('position',xyz);g.setAttribute('color',new T.BufferAttribute(colors,4));g.setIndex(faces)
 g.boundingSphere=new T.Sphere(P(),.5)
 const mat=new T.MeshBasicMaterial({transparent:true,depthWrite:false,vertexColors:true,side:T.DoubleSide})
 mat.forceSinglePass=true
 const m=new T.Mesh(g,mat)
 m.name='Soft shade on the path'
 art.scene.add(m)
 return {m,step:(body:T.Mesh)=>{
  const p=body.position,base=ground(p.x,p.z)
  const high=clamp((p.y-base)*4)
  const s=body.scale.x*(1-.21*high)
  mat.opacity=.533-.28*high
  m.position.set(p.x,base+.014,p.z)
  const c=cos(body.rotation.y),d=sin(body.rotation.y)
  for(let i=0;i<n;i++){
   const u=i*PI*2/n,x=.384*s*cos(u),z=.227*s*sin(u)
   const dx=x*c+z*d,dz=z*c-x*d
   xyz.setXYZ(i+1,dx,ground(p.x+dx,p.z+dz)-base,dz)
  }
  xyz.needsUpdate=true
 }}
}

export class Rabbits{
 private pair:ReturnType<typeof kit>[]
 private prints:ReturnType<typeof shade>[]
 private t=0
 private last=0
 constructor(art:Painter){
  this.pair=[false,true].map(young=>kit(art,young))
  this.prints=[shade(art),shade(art)]
  this.pair.forEach(k=>k.route.at(0))
 }
 step(time:number,eye:T.Vector3,indoors:boolean,still:boolean){
  const dt=clamp(time-this.last,0,.153)
  this.last=time
  const scale=1-smooth(17,23,hypot(eye.x-2.506,eye.z-13.539))
  const show=scale>0&&!indoors
  for(let i=0;i<2;i++)this.pair[i].m.visible=this.prints[i].m.visible=show
  if(!show)return
  const near=Math.min(this.pair[0].route.pos.distanceTo(eye),this.pair[1].route.pos.distanceTo(eye))
  if(!still)this.t+=dt*(1+1.22*(1-smooth(1.62,2.731,near)))
  for(let i=0;i<2;i++){
   const animal=this.pair[i]
   animal.step(this.t,scale)
   this.prints[i].step(animal.m)
  }
 }
}
