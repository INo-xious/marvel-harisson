import * as T from 'three'
import {underGlass} from './sill-light'
import {TAU,mix,random,smooth} from '../geo'
import {Brush,P,rgb} from './mesh'
import type {Painter} from './shade'

const {sin,cos,pow,PI}=Math
const up=P(0,1,0)
const buds=['#f58919','#ab72d2','#a0d3ea']

/**
 * A separate curved surface for each ray floret. The flowering vine has
 * one continuous trumpet. Its five creases start rolled up around the tube.
 * All three poses have matching triangles, with normals at each pose.
 */
function corolla(plant:T.Group,p:Painter,seed:number,tip:T.Vector3){
 const b=new Brush()
 const folded:number[]=[],turn:number[]=[]
 const {range}=random(seed+136)
 const radius=[.211,.232,.235][seed]
 const tilt=new T.Quaternion().setFromEuler(new T.Euler(.935-.085*seed,.115*(seed-1),.08*(1-seed)))
 function polar(a:number,r:number,h:number,side=0){
  return P(r*cos(a)-side*sin(a),h,r*sin(a)+side*cos(a)).multiplyScalar(radius).applyQuaternion(tilt)
 }
 function point(cols:number,i:number,j:number,open:T.Vector3,half:T.Vector3,closed:T.Vector3,paint:T.Color){
  const k=b.size
  b.add(open,up,paint)
  if(i&&j)b.idx.push(k-cols-1,k-cols,k-1,k-cols,k,k-1)
  folded.push(closed.x,closed.y,closed.z)
  turn.push(half.x,half.y,half.z)
 }
 if(seed===2){
  const slices=85
  for(let j=0;j<=9;j++)for(let i=0;i<=slices;i++){
   const f=j/9,theta=TAU*i/slices
   const ridge=pow(.5+.5*cos(5*theta),5),seam=pow(ridge,2)
   const r=.042+.10*f+.805*pow(f,2.5)+.14*ridge*f*f
   const h=.66*f+.105*ridge*f*f+.073*sin(5*theta+.4)*f*f-.28*pow(f,8)
   const t=theta+.18*(1-f)
   const rim=rgb('#a5d0ed').lerp(rgb('#6093df'),smooth(.77,1,f)*.86).lerp(rgb('#fff8c7'),seam*.98)
   const color=rgb('#6274ba').lerp(rim,smooth(.25,.78,f)).multiplyScalar(.89+.088*cos(15*theta))
   const rolled=(v:number)=>polar(t+v*1.9*f,r*(1-v)+(.051+.24*sin(f*2.9))*v,h*(1-v)+v*(1.18*f+.16*ridge*f))
   point(slices+1,i,j,polar(t,r,h),rolled(.43+.142*sin(5*theta)),rolled(1),color)
  }
 }else{
  const gold=seed===0
  const layers=gold?[17,14,11,9]:[21,17,12]
  layers.forEach((count,w)=>{
   for(let l=0;l<count;l++){
    const angle=TAU*(l+.51*w)/count+range(-.052,.052)
    const length=(gold?1.015-w*.177:1.032-w*.124)*range(.88,1.056)
    const rise=gold?.13+w*.165+range(-.11,.12):.05+w*.111+range(-.13,.11)
    const width=(gold?.26-.026*w:.095+.006*w)*range(.81,1.117)
    const edge=range(-.12,.119)
    const start=rgb(gold?'#ac3515':'#442781')
    const end=rgb(gold?'#ffbf27':'#c296fa').lerp(rgb(gold?'#ffdd43':'#f8beff'),range(0,.9))
    const cols=gold?7:5
    for(let j=0;j<7;j++)for(let i=0;i<cols;i++){
     const u=2*i/(cols-1)-1, f=j/6
     const a=angle+f*edge
     const spread=gold?.17+.86*pow(f,.74)-.14*pow(f,8):.12+.89*pow(sin(PI*f*.98),.71)
     const k=gold?.914+.08*cos(PI*u*2-.5)-.105*u*u:1-.044*u*u
     const r=.071+(length-.071)*f*(1+pow(f,4)*(k-1))
     const roll=gold?.076*sin(4.8*u+2*angle)*f*f:.039*u*u*f
     const h=.06+rise*f+roll+.058*u*u*f+(gold?.09*sin(PI*f*2)+.04*f*f:.13*sin(PI*f)-.045*pow(f,4))
     const d=u*width*spread
     const ink=start.clone().lerp(end,smooth(.23,.97,f)).multiplyScalar((1+.088*sin(12*u)+.071*w)*(.9+.14*cos(angle)))
     const hold=(.195+.125*w+.13*sin(5*a))*(gold?1:.92)
     const lifted=(amount:number)=>polar(a+.227*f*amount,mix(r,.086+.196*sin(2.61*f),amount),
      mix(h,.13+f*(.87+.047*w)+roll,amount),d*(1-.61*amount))
     point(cols,i,j,polar(a,r,h,d),lifted(hold),lifted(1),ink)
    }
   }
  })
 }
 // The disc stays on its stalk while the outer whorl peels away.
 const first=b.pos.length
 const disc=seed===2?.157:seed===0?.182:.27
 const centre=seed===2?.32:seed===0?.536:.206
 const c=polar(0,0,centre)
 // Fill the little cup around the stalk. Looking down the angled disc
 // must never reveal a hole through to the greenhouse on the other side.
 b.limb(['#cf5118','#7f4497','#d2ceb9'][seed],
  [polar(0,0,-.025),polar(0,0,.069),polar(0,0,.71*centre),c],
  [.043,.116,.154,.106].map(k=>radius*k),13,0,.036)
 b.rock('#e87919',c.x,c.y,c.z,radius*disc,radius*.15,radius*disc,tilt,1)
 for(let n=0;n<(seed===2?6:31);n++){
  const a=n*2.39996,r=seed===2?.138:Math.sqrt(n/30)*disc
  const v=polar(a,r,centre+(seed===2?.41+range(-.112,.08):.173-.083*pow(r/disc,2)+range(-.029,.029)))
  if(seed===2)b.bar('#fff9bc',c,v,.004,.004,5)
  const size=radius*(seed===2?.058:.048)
  b.rock(n%3?'#ffdf4b':'#ffae23',v.x,v.y,v.z,size,size*1.25,size,tilt)
 }
 for(let i=first;i<b.pos.length;i++){folded.push(b.pos[i]);turn.push(b.pos[i])}
 const head=b.end(p.ink('PETALS'+(seed===2?' PEARL':'')),plant,'Corolla',false)!
 underGlass(head)
 const g=head.geometry
 g.computeVertexNormals()
 const positions=[folded,turn].map(a=>new T.Float32BufferAttribute(a,3))
 g.morphAttributes.position=positions
 g.morphAttributes.normal=positions.map(position=>{
  const temp=new T.BufferGeometry()
  temp.setIndex(g.index);temp.setAttribute('position',position);temp.computeVertexNormals()
  return temp.getAttribute('normal') as T.BufferAttribute
 })
 g.computeBoundingSphere()
 head.updateMorphTargets()
 head.position.copy(tip)
}

function leaf(b:Brush,at:T.Vector3,a:number,L:number,S:number,rise:number,seed:number,light:number){
 const D=P(cos(a),0,sin(a)),W=P(-D.z,0,D.x)
 const back=rgb('#194f38',light),tip=rgb(seed===2?'#5eb377':'#a1c936',light)
 const spine:T.Vector3[]=[]
 for(let i=0;i<=8;i++){
  const f=i/8
  const q=at.clone().addScaledVector(D,L*f).addScaledVector(W,.034*f*sin(f*4+a))
  q.y+=L*(rise*f+.21*sin(PI*f))
  const width=S*(seed===0?(i%2?.14:1):seed===2?1.11-.63*f:1)*pow(Math.max(0,sin(f*PI)),.68)
  const shade=back.clone().lerp(tip,.14+.74*f)
  const mid=q.clone().addScaledVector(up,.17*width)
  spine.push(mid)
  const start=b.size
  for(const side of [-1,0,1]){
   const v=side===0?mid:q.clone().addScaledVector(W,width*side).addScaledVector(D,(seed===0?.55:-.21)*width)
   v.y+=side*.15*width*sin(f*3+a)
   b.add(v,up,rgb(shade,!side?1.33:side>0?.89:.65))
  }
  if(i)for(let k=start;k<start+2;k++)b.idx.push(k-3,k-2,k,k-2,k+1,k)
 }
 for(const i of [0,2,4])b.bar(rgb('#bdcf68',light*.77),spine[i],spine[i+2],.0029-.00023*i)
}
// The intact plant keeps a single leaf draw. At harvest, two index lists
// reuse its vertex data and meet on the fourth ring of the curved stalk.
type Cutting={seam:T.Vector3,foot:T.BufferGeometry,tip:T.BufferGeometry}
const cuts=new WeakMap<T.BufferGeometry,Cutting>()
export function cutting(plant?:T.Object3D){
 const leaves=plant?.getObjectByName('Leaves') as T.Mesh|undefined
 return leaves&&cuts.get(leaves.geometry)
}
function split(g:T.BufferGeometry,sides:number,rings:number,ring:number,firstLeaf:number,seam:T.Vector3){
 const parts:[number[],number[]]=[[],[]]
 const index=g.index!.array
 for(let i=0;i<index.length;i+=3){
  const a=index[i],b=index[i+1],c=index[i+2],v=Math.min(a,b,c)
  const high=(v>=sides*ring&&v<sides*rings)||v>=firstLeaf
  parts[high?1:0].push(a,b,c)
 }
 // Seal the two small circular ends as the leaves separate.
 const start=ring*sides
 for(let i=2;i<sides;i++){
  parts[0].push(start,start+i-1,start+i)
  parts[1].push(start,start+i,start+i-1)
 }
 function section(indices:number[]){
  const piece=new T.BufferGeometry()
  for(const [key,attribute] of Object.entries(g.attributes))piece.setAttribute(key,attribute)
  piece.setIndex(indices)
  return piece
 }
 cuts.set(g,{seam,foot:section(parts[0]),tip:section(parts[1])})
}

export function nursery(p:Painter){
 // Generate just the planted varieties. All pots in a given stage reuse the
 // geometry and morph data. Each clone keeps its own growth clock.
 const stock=new Map<number,T.Group>()
 return (key:number)=>{
  if(!stock.has(key)){
   const b=new Brush(),plant=new T.Group()
   const seed=Math.floor(key/4),stage=key%4
   const H=[0,.149,.423,.59][stage],k=(seed-1)*.055
   const stem=new T.QuadraticBezierCurve3(P(0,-.034,0),P(-k*1.4+.042,.61*H,-.04),P(k,H,-.015))
   const tip=stem.v2
   const points=stem.getPoints(6)
   // A clear bit of stem between the seventh and eighth leaves.
   if(stage===3)points[4]=stem.getPoint(.632)
   b.limb('#53823b',points,[.016,.015,.013,.012,.011,.009,.009],8,0,.07)
   const {range}=random(8240+seed*3)
   let firstLeaf=0
   for(let i=0;i<(stage===1?3:stage===2?7:10);i++){
    if(i===7)firstLeaf=b.size
    const f=stage===1?.62+i*.115:.19+i*.068
    const a=range(-.27,.27)+.36+i*2.43
    const L=stage===1?.179:range(.26,.32)*(1-.48*f)*(stage===3&&i>=7?.71:1)
    leaf(b,stem.getPoint(f),a,L,L*[.361,.207,.421][seed],.16+.77*f,stage===1?1:seed,range(.78,1.26))
   }
   if(stage===2){
    for(let i=0;i<5;i++)leaf(b,stem.getPoint(.84),TAU*i/5,.081,.03,1.37,1,.83)
    b.rock('#518541',k,H,-.015,.078,.083,.082,undefined,1)
    const angle=new T.Quaternion().setFromAxisAngle(P(1),.29)
    b.rock(buds[seed],k,H+.046,.002,.066,.094,.065,angle,1)
    for(let i=0;i<7;i++){
     const a=TAU*i/7
     b.rock(rgb(buds[seed],1.5),k+.046*cos(a),H+.069,.013+.05*sin(a),.019,.073,.019,angle)
    }
   }
   const stalk=b.end(p.ink('PLANT'),plant,'Leaves',false)!
   underGlass(stalk)
   stalk.geometry.computeVertexNormals()
   if(stage===3){
    split(stalk.geometry,8,points.length,4,firstLeaf,points[4])
    corolla(plant,p,seed,tip)
   }
   stock.set(key,plant)
  }
  return stock.get(key)!.clone()
 }
}
