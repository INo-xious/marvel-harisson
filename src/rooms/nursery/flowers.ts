import { type Group, type Mesh, Quaternion, Vector3 } from 'three'
import { smooth, TAU } from '../../geo'
import type { HouseHost } from '../../living/contracts'
import { P, rgb, type Paint } from '../../world/mesh'
import { brass, cream, gilt, green, teal, Timber } from '../timber'
import { type Patch, type Plant, type Planting, type Site, vase } from './sites'

const {sin,cos,PI}=Math
const up=P(0,1,0),white='#fff7df'
const greens=['#628c38','#7ea03c','#4e8139','#83b84a','#639647']
const soil=['#684134','#825237','#482926','#b68045']
const moon='#d6e9f3'
const roots=[[-1,1],[1,1],[0,1],[-1,0],[1,0],[0,0]]

type Joint={start:number,end:number,base:Vector3,axis?:Vector3,delay:number,angle:number}
export type Gesture = 'water'|'sow'|'lift'|'plant'|'cut'

// All shoots in one pot share a mesh. A joint marks a run of vertices
// around one leaf midrib or petal base, with its own hinge and opening time.
class Botany extends Timber {
  joints:Joint[]=[]
  lastRoot=0
  hinge(start:number,base:Vector3,delay:number,axis?:Vector3,angle=0){
    this.joints.push({start,end:this.size,base,axis,angle,delay})
  }
  leafBlade(root:Vector3,d:Vector3,r:number,ink:Paint,j:number) {
    const first=this.size
    const normal=d.clone().cross(up).normalize()
    const side=normal.clone().multiplyScalar(r)
    const pt=(t:number,w:number,y:number)=>root.clone().addScaledVector(d,t).addScaledVector(side,w).addScaledVector(up,r*y)
    const a=pt(.38,-1,.08),b=pt(.37,1,.08),mid=pt(.43,0,.51),tip=pt(1,0,.23)
    const l=pt(.74,-.65,.112),r2=pt(.74,.65,.112)
    this.face(root,a,mid,null,rgb(ink,.65),ink)
    this.face(root,mid,b,null,rgb(ink,.81),rgb(ink,1.27))
    this.face(a,l,tip,mid,rgb(ink,.81),ink)
    this.face(mid,tip,r2,b,rgb(ink,1.11),rgb(ink,1.41))
    this.face(root,pt(.43,-.044,.516),tip,pt(.43,.044,.516),'#7ca352','#bacb62')
    this.hinge(first,root,j%4*.042,normal,.79)
  }

  // Translucent-looking, ridged leaves cup a cluster of honey-coloured
  // stamens. Each tier unfolds a beat after the tier below it.
  lily(o:Vector3,n:Vector3,a:Vector3,b:Vector3,r:number,phase:number){
    for(let ring=0;ring<3;ring++){
      const nPetals=10-ring*2
      for(let j=0;j<nPetals;j++){
        const angle=phase+TAU*j/nPetals+ring*.66
        const out=a.clone().multiplyScalar(cos(angle)).addScaledVector(b,sin(angle))
        const side=out.clone().cross(n)
        const p=(t:number,w:number,h:number)=>o.clone().addScaledVector(out,r*t*(1-.293*ring))
          .addScaledVector(side,r*w).addScaledVector(n,r*(h+t*ring*.211))
        const start=this.size,mid=p(.546,0,.168),tip=p(1,0,.499)
        const base=ring===0?'#355aaf':ring===1?'#1688b6':'#5abcad'
        const sheen=rgb(j%2?'#75ffeb':'#8de4ff',2.447)
        for(const s of [-1,1]){
          const l=p(.544,.224*s,.241),v=p(.746,.151*s,.368)
          this.face(o,l,mid,null,base,s===1?'#4eb0e7':'#277eb6')
          this.face(mid,l,v,tip,s===1?'#39bbdb':'#3cd8c9',sheen)
          this.face(l,p(.57,s*.215,.249),tip,v,'#57d0de',sheen)
        }
        this.hinge(start,o,.28+.067*ring+.074*sin(j)**2,side,1.11-.24*ring)
      }
    }
    const start=this.size
    const crown=o.clone().addScaledVector(n,r*.428)
    this.rock('#ffab48',crown.x,crown.y,crown.z,.172*r)
    for(let i=0;i<9;i++){
      const bead=crown.clone().addScaledVector(a,.194*r*cos(i*2.4)).addScaledVector(b,.194*r*sin(i*2.4))
        .addScaledVector(n,r*(.164+.116*sin(i)))
      this.bar(gilt,o,bead,r*.018,r*.018,5)
      this.rock(rgb('#ffdc83',3.11),bead.x,bead.y,bead.z,.048*r)
    }
    this.hinge(start,o,.468)
  }
  // A cupped marigold, an eight-petal cosmos and a folded star trumpet.
  // The flower disk can point toward a window, down or into the room.
  flower(o:Vector3,normal:Vector3,r:number,plant:Plant,phase:number,dusk=false) {
    const n=normal.clone().normalize(),a=n.clone().cross(P(.003,.011,1)).normalize()
    const b=n.clone().cross(a).normalize(),gold=plant==='marigold',ice=plant==='moonflower'
    if(plant==='crystal')return this.lily(o,n,a,b,r*1.188,phase)
    const count=gold?11:ice?10:8
    for(let ring=0;ring<(gold?2:1);ring++){
      for(let j=0;j<count;j++){
        const angle=TAU*j/count+phase+.37*ring
        const out=a.clone().multiplyScalar(cos(angle)).addScaledVector(b,sin(angle))
        const side=out.clone().cross(n)
        const size=(ring?.714:1)*(1+.054*sin(j*2.39+phase))
        const p=(t:number,w:number,h:number)=>o.clone().addScaledVector(out,r*t*size)
          .addScaledVector(side,r*w*size).addScaledVector(n,r*h*size)
        const start=this.size
        if(ice){
          const tone=rgb(j%2?moon:white,dusk?1.33:1)
          const point=(k:number,t:number,height:number)=>{
            const v=TAU*k/count+phase
            return o.clone().addScaledVector(a,r*t*cos(v)).addScaledVector(b,r*t*sin(v)).addScaledVector(n,r*height)
          }
          const petal=(k:number)=>dusk?point(k,k%2?.734:1,k%2?.346:.495):point(k,k%2?.117:.187,k%2?.753:.894)
          const fold=(k:number)=>point(k,k%2?.24:.325,dusk?.244:.381)
          this.face(o,fold(j),fold(j+1),null,'#83bb8f',tone)
          this.face(fold(j),petal(j),petal(j+1),fold(j+1),tone,rgb(tone,1.17))
          if(dusk&&j%2===0)this.face(fold(j),p(.68,-.046,.389),petal(j),p(.68,.046,.389),'#ffe187',cream)
        }else{
          const high=(ring?.437:.143)+.081*sin(j*2.397)
          const ink=gold?(ring?'#ffab26':j%2?'#f59026':'#ffac21'):j%2?'#ec6872':'#fa837c'
          const light=gold?(ring?'#ffdb5c':'#ffe470'):'#ffc3ae'
          const width=gold?.243:.365
          const centre=p(.589,0,high*.697+.091)
          const l=p(.679,-width,high*.604),u=p(.679,width,high*.604)
          const tip=p(.922,0,high+.072)
          this.face(o,l,centre,u,gold?'#be4819':'#9d294b',ink)
          this.face(l,p(.972,-width*.58,high),tip,centre,ink,light)
          this.face(centre,tip,p(.986,width*.58,high+.047),u,rgb(ink,1.18),light)
        }
        this.hinge(start,o,.368+.064*ring+.091*((j*3)%count)/count,side,ice?.845:1.196)
      }
    }
    if(ice&&!dusk)return
    const first=this.size
    const c=o.clone().addScaledVector(n,r*(ice?.25:.173))
    this.rock(gold?'#b74c19':'#df8433',c.x,c.y,c.z,r*.237)
    for(let j=0;j<6;j++){
      const t=j*TAU/6
      const q=c.clone().addScaledVector(a,r*.193*cos(t)).addScaledVector(b,r*.193*sin(t)).addScaledVector(n,r*.127)
      this.rock(ice?'#ffda66':gilt,q.x,q.y,q.z,r*.081,r*.091,r*.082,undefined,-1)
    }
    this.hinge(first,o,.431)
  }
  rosette(at:Vector3,scale:number,phase:number,leaves=8) {
    for(let j=0;j<leaves;j++){
      const angle=phase+2.399*j,s=scale*(.78+.2*sin(2*phase+.943*j))
      const d=P(cos(angle)*s,s*(.298+.819*(j/leaves)),sin(angle)*s*.813)
      this.leafBlade(at,d,s*.292,greens[j%greens.length],j)
    }
  }
  stem(at:Vector3,end:Vector3,direction:Vector3,r:number,flower:Plant,phase:number,night:boolean) {
    const mid=at.clone().lerp(end,.568).add(P(.352*r*cos(phase),0,.36*r*sin(phase)))
    const first=this.size
    this.limb('#56823a',[at,mid,end],[.118*r,.071*r,.046*r],5)
    this.hinge(first,at,.071)
    for(const side of [-1,1]){
      const base=at.clone().lerp(mid,.629+side*.273)
      this.leafBlade(base,P(side*r*.94,r*.748,.482*r*sin(phase)),r*.276,side===1?greens[1]:greens[2],2)
    }
    this.flower(end,direction,r,flower,phase,night)
  }
}

function cuttings(b:Botany,slot:Site,patch:Patch|null,night:boolean){
  const tray=slot.row==='tray'
  for(let j=0;j<(tray?6:1);j++){
    const x=tray?roots[j][0]*.216:0,z=tray?.114-.231*roots[j][1]:0
    const phase=j*2.398+slot.slot*.71
    const at=P(x,.001,z)
    // The dibble holes and little grains stay visible between the stems.
    b.pole('#321f22',x,.0002,z,tray?.044:.075,.0023,10)
    for(let i=0;i<(tray?7:15);i++){
      const a=i*2.39+phase,r=(tray?.097:.139)*(.499+.47*sin(i*3.83))
      b.rock(soil[i%soil.length],x+r*cos(a),.0011,z+r*sin(a),.009+.004*cos(i),.005,.008)
    }
    if(!patch||j>=patch.count)continue
    b.lastRoot=b.size
    if(tray&&!patch.ready){
      const mark=b.size
      b.rock('#b87839',x,.006,z,.017,.009,.013,[0,phase,0],1)
      b.rock('#ffe3a1',x-.008,.009,z,.013,.007,.005,[0,phase,0])
      b.hinge(mark,at,j*.106)
      continue
    }
    if(tray){
      b.rosette(at,.107,phase,7)
      if(j<3)b.stem(at,P(x+.018*sin(phase),.164+.045*sin(j*3),z),P(.437*cos(phase),.747,.887),.063,patch.plant,phase,night)
    }else{
      if(patch.plant==='crystal'){
        for(let m=0;m<11;m++){
          const a=m*2.39997
          const s=(patch.ready?.193:.108)*(1+.218*sin(m))
          b.leafBlade(at,P(s*cos(a),s*(.39+.112*(m%4)),s*sin(a)),s*.331,m%2?'#41979a':'#366b86',m)
        }
        if(!patch.ready)continue
        b.lastRoot=b.size
        b.stem(at,P(-.037,.338,-.021),P(-.117,.782,-.944),.16,'crystal',phase,night)
        b.stem(at,P(.11,.196,-.087),P(.4,.683,-.861),.081,'crystal',phase+.2,night)
        continue
      }
      b.rosette(at,patch.ready?.218:.117,phase,patch.ready?12:8)
      if(!patch.ready)continue
      b.lastRoot=b.size
      for(const [k,[a,h,d]] of [[-.097,.293,.026],[.083,.368,.024],[.055,.238,-.071]].entries()){
        const top=P(a+.023*sin(phase),h+.029*cos(k+phase),d)
        b.stem(at,top,P(a*3,.468+.196*k,-1),k===2?.071:.096,patch.plant,phase+k*.83,night)
      }
    }
  }
}

function hanging(b:Botany,site:Site) {
  // Along the actual drooping side of the baskets' asymmetrical ivy.
  for(let j=0;j<5;j++){
    const a=2.39*j+site.slot
    const at=P(-.254,.219-j*.118,site.slot===2?.146:-.057)
    const tip=at.clone().add(P(.103*cos(a)-.039,-.126,.085*sin(a)))
    const k=b.size
    b.limb('#6a8536',[at,at.clone().lerp(tip,.61).add(P(.032,0,.017)),tip],[.008,.006,.005],5)
    b.hinge(k,at,.065)
    b.leafBlade(at,P(-.143,-.068,.024),.042,greens[(j+2)%5],j)
    b.flower(tip,P(j%2?.475:-.485,-.82,site.slot===2?.832:-.837),.076,'cosmos',a)
  }
}

function citrus(b:Botany,site:Site) {
  // The first elbow of each citrus limb follows the hand-built pipe.
  for(let j=0;j<4;j++){
    const a=TAU*j/4+1.256*site.slot
    const node=P(.188*cos(a),.463,.114*sin(a))
    const tip=node.clone().add(P(-.184,.155,.154*(j%2?-1:1)))
    const first=b.size
    b.limb('#597536',[node,tip],[.015,.008],5)
    b.hinge(first,node,.096)
    for(const k of [-1,1]) {
      b.leafBlade(tip,P(-.145,.104,.174*k),.062,greens[j],j)
      const flower=tip.clone().add(P(-.032,.042*k,.059*k))
      const start=b.size
      for(let m=0;m<5;m++){
        const t=TAU*m/5+k+a
        b.rock(white,flower.x+.009*cos(t),flower.y+.042*cos(t),flower.z+.042*sin(t),.012,.036,.022,[t,0,-.28])
      }
      b.rock('#efb84f',flower.x-.008,flower.y,flower.z,.024)
      b.hinge(start,flower,.339)
    }
  }
}

export type Plot = {
  mesh:Mesh
  begin:(gesture:Gesture)=>void
  frame:(time:number)=>void
  finish:()=>void
}

export function plot(host:HouseHost,room:Group,site:Site,state:Planting):Plot|undefined {
  const b=new Botany()
  const {row,slot,at}=site
  if(row==='tray'||row==='pot')cuttings(b,site,state[row][slot],host.night)
  if(row==='basket'&&state.basket[slot])hanging(b,site)
  if(row==='citrus'&&state.citrus[slot])citrus(b,site)
  if(!b.size)return
  const mesh=b.done(host,room,'Nursery · '+site.name,'HOUSE INSIDE',false)
  mesh.position.set(...at)
  const {position,normal}=mesh.geometry.attributes
  const mat=new Quaternion(),point=P(),face=P()
  const transfer=P(...vase).sub(mesh.position)
  const original=position.array.slice(),normals=normal.array.slice()
  let action:Gesture|undefined
  const begin=(gesture:Gesture)=>{action=gesture;mesh.frustumCulled=false}
  function frame(time:number){
    if(!action)return
    const t=smooth(0,1,time),upward=sin(PI*t)
    if(action==='cut'){
      // Only lift the stems. The pot, grains of dirt and rosette stay on
      // the windowsill when a cut flower is carried across to the vase.
      mat.setFromAxisAngle(up,PI*t)
      for(let k=b.lastRoot;k<position.count;k++){
        point.fromArray(original,k*3).applyQuaternion(mat).multiplyScalar(1-.492*t)
        point.addScaledVector(transfer,t).addScaledVector(up,upward*1.012+t*.142)
        face.fromArray(normals,k*3).applyQuaternion(mat)
        position.setXYZ(k,point.x,point.y,point.z)
        normal.setXYZ(k,face.x,face.y,face.z)
      }
      position.needsUpdate=true
      normal.needsUpdate=true
      return
    }
    if(action==='water'&&(row==='citrus'||row==='basket')){
      mesh.scale.setScalar(.011+.989*smooth(0,.525,time))
    }
    for(const joint of b.joints){
      const {start,end,base,axis,delay,angle}=joint
      const grow=smooth(delay,delay+(action==='sow'?.442:.496),time)
      const baseScale=row==='pot'&&delay<=.168?.46:0
      const stem=smooth(0,.64,time)
      const amount=baseScale+(1-baseScale)*grow
      if(axis)mat.setFromAxisAngle(axis,angle*(1-grow)-.091*sin(PI*grow))
      for(let k=start;k<end;k++){
        if(action==='lift'&&k<b.lastRoot)continue
        point.fromArray(original,k*3)
        face.fromArray(normals,k*3)
        if(action==='water'){
          point.sub(base)
          if(axis){point.applyQuaternion(mat);face.applyQuaternion(mat)}
          point.multiplyScalar(amount).addScaledVector(base,row==='tray'||row==='pot'?Math.max(baseScale,stem):1)
        }else if(action==='sow'){
          point.y+=.205*(1-grow*grow)
          point.x-=.072*(1-grow)
        }else {
          const f=action==='lift'?t:1-t
          point.y+=f*.506
          point.x+=f*.071
          point.z+=f*(row==='tray'?.246:-.116)
        }
        position.setXYZ(k,point.x,point.y,point.z)
        normal.setXYZ(k,face.x,face.y,face.z)
      }
    }
    position.needsUpdate=true
    normal.needsUpdate=true
  }
  function finish(){
    frame(1)
    mesh.frustumCulled=true
    action=undefined
  }
  return {mesh,begin,frame,finish}
}

export function bouquet(host:HouseHost,room:Group,flowers:Plant[]) {
  const b=new Botany()
  b.pole(teal,0,.093,0,.104,.174,10)
  b.rock(teal,0,.161,0,.104,.084,.104,undefined,1)
  b.pole(green,0,.222,0,.061,.078)
  for(const [j,y] of [.016,.058,.186,.254].entries())b.pole(j===3?gilt:brass,0,y,0,j===3?.072:.107,.012,10)
  for(let j=0;j<9;j++){
    const a=j*TAU/9
    b.rock(cream,.102*cos(a),.109,.102*sin(a),.011,.022,.011)
  }
  for(const [j,plant] of flowers.entries()){
    const a=2.398*j+.555
    b.stem(P(.029*cos(a),.223,.029*sin(a)),P(.135*cos(a),.462+.095*sin(a),.096*sin(a)),P(.517*cos(a),.678,.949),.093,plant,a,host.night)
  }
  const mesh=b.done(host,room,'The cut flower vase','HOUSE INSIDE',false)
  mesh.position.set(...vase)
  mesh.scale.set(.892,1,.892)
  return mesh
}
