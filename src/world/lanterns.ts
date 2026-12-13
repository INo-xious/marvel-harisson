import * as T from 'three'
import {TAU,deck,smooth,type Vec} from '../geo'
import {Brush,P} from './mesh'
import type {Painter} from './shade'

// The four pierced lanterns in blender/crossing.py. The landing has a
// smaller fisherman's light lashed to the seaward post.
export const lamps:Vec[]=[[1.205,deck(5)+2.2,5],[-1.205,deck(5)+2.2,5],[1.205,deck(-5)+2.2,-5],[-1.205,deck(-5)+2.2,-5],[3.4,1.986,1.11]]
const {sin,cos,PI,exp}=Math
const brass='#c38842',bronze='#543632',edge='#ffd682',green='#2d6459'

// Thin brass frames twist with the plane of each pane. The punched
// star matches the one in the windows. Daylight shows the blue seams.
function rim(cage:Brush,origin:Vec,size:number){
 const [x,y,z]=origin
 for(let i=0;i<6;i++){
  const a=(i+.5)*TAU/6,s=sin(a),c=cos(a)
  const point=(u:number,v:number,r=.207)=>P(x+(c*r-s*u)*size,y+v*size,z+(s*r+c*u)*size)
  for(const k of [-1,1]){
   const Y=k*.181
   cage.bar(brass,point(-.108,Y),point(.108,Y),.013*size)
   for(const h of [-1,1])cage.bar(bronze,point(.101*h,k*.118),point(.046*h,Y),.014*size)
   // Cut a four-pointed star into the metal with two strips per point.
   for(const h of [-1,1]){
    const v=point(0,k*.088),u=point(.062*h,0)
    const joint=point(h*.023,k*.026)
    cage.face(v,joint,point(0,k*.044),null,bronze)
    cage.face(point(0,k*.044),joint,point(.031*h,0),null,bronze)
    cage.face(u,point(.031*h,0),joint,null,bronze)
   }
  }
 }
}

function fisher(cage:Brush,paper:Brush){
 const [x,y,z]=lamps[4],k=.579
 const post=(dy:number)=>P(x,y+dy*k,z)
 const drum=(mat:string,h:number,r:number,end:number,r2=r)=>cage.limb(mat,[post(h),post(end)],[r*k,r2*k],6,0,0,0)
 drum(bronze,-.406,.126,-.273,.32)
 drum(brass,-.27,.317,-.209)
 drum(bronze,-.227,.28,-.191)
 drum(green,.224,.311,.302,.361)
 drum(brass,.276,.373,.313)
 drum(green,.31,.358,.458,.063)
 drum(brass,.446,.061,.529,.04)
 cage.ring(brass,x,y+.607*k,z,.076*k,[0,.73,0],12)
 paper.limb('#ffcc61',[post(-.209),post(.236)],[.236*k,.236*k],6,0,0,0)
 for(let i=0;i<6;i++){
  const a=i*PI/3
  const p=(r:number,h:number)=>P(x+cos(a)*r*k,y+h*k,z+sin(a)*r*k)
  cage.bar(bronze,p(.24,-.21),p(.24,.245),.044*k)
  cage.bar(brass,p(.357,.318),p(.07,.466),.017*k)
 }
 rim(cage,lamps[4],k)
}

// A small cast bell with a wind vane folded like a willow leaf. The
// tongue can move further than its housing but stays fixed at the eye.
function pendant(p:Painter,parent:T.Group,location:Vec,side:number){
 const pivot=new T.Group(),tongue=new T.Group()
 pivot.name='Rain bell';tongue.name='Willow leaf'
 pivot.position.set(...location)
 pivot.position.x+=side*.341
 pivot.position.y+=.252
 parent.add(pivot);pivot.add(tongue)
 const bell=new Brush(),leaf=new Brush()
 bell.pole(bronze,0,-.084,0,.008,.18,5)
 bell.rock(edge,0,-.042,0,.022,.032,.022)
 bell.limb(green,[P(0,-.169,0),P(0,-.194,0),P(0,-.262,0),P(0,-.278,0)],[.019,.056,.073,.086],10,0,.01)
 bell.pole(brass,0,-.28,0,.087,.018,10)
 bell.pole('#372421',0,-.289,0,.072,.006,10)
 bell.end(p.ink('HOUSE'),pivot,'Verdigris',false)
 tongue.position.y=-.202
 leaf.pole(bronze,0,-.13,0,.006,.257,5)
 leaf.rock(edge,0,-.113,0,.028,.028,.028)
 leaf.rock('#b4462a',0,-.19,0,.017,.023,.017)
 for(const h of [-1,1]){
  const b=P(h*.046,-.344,.016),c=P(h*.024,-.448,-.014),top=P(0,-.248,0),tip=P(-.007,-.511,-.038)
  leaf.face(top,b,c,tip,h===1?'#e28a36':'#d86732',edge)
 }
 leaf.bar(brass,P(0,-.244,.012),P(-.007,-.512,-.043),.009)
 leaf.end(p.ink('HOUSE'),tongue,'Amber tassel',false)
 return {pivot,tongue}
}

export class Lanterns {
 group=new T.Group()
 private metal
 private lights
 private struck=-1
 private at=-10
 constructor(p:Painter){
  const cage=new Brush(),shade=new Brush()
  this.group.name='The evening bells'
  this.metal=lamps.slice(0,4).map((origin,i)=>{
   rim(cage,origin,.95)
   const side=i%2===0?1:-1
   cage.bar(brass,P(...origin).add(P(side*.281,.279,0)),P(...origin).add(P(side*.354,.279,0)),.025)
   cage.ring(brass,origin[0]+side*.341,origin[1]+.26,origin[2],.022,undefined,8)
   return pendant(p,this.group,origin,side)
  })
  fisher(cage,shade)
  cage.end(p.ink('PIERCED'),this.group,'Brass window stars')
  shade.end(p.ink('LAMP'),this.group,'Lamp on the landing',false)
  this.lights=lamps.map(loc=>p.lamp(loc,0))
  p.scene.add(this.group)
 }
 ring(i:number,t:number){
  this.struck=i
  this.at=t
 }
 step(t:number,day:number,still:boolean){
  const age=t-this.at
  for(let i=0;i<this.lights.length;i++){
   const wave=age-(this.struck===i?0:.29+.18*i)
   const strike=still||wave<=0?0:exp(-1.84*wave)
   const glow=smooth(.29+i*.053,.54+i*.042,day)
   const rest=i===4?.022:1.31
   this.lights[i].power=rest+glow*(i===4?.542:.62)+strike*.55
   const bell=this.metal[i]
   if(!bell)continue
   const breeze=still?0:.028*sin(3.25*t+1.26*i)+.076*sin(t*1.41+i)
   bell.pivot.rotation.set(.41*strike*sin(9.64*wave),.14*i,.67*strike*sin(10.33*wave)+breeze)
   bell.tongue.rotation.set(breeze*1.8+.33*strike*sin(17*wave),.39+breeze*6,.34*strike*sin(18*wave)+breeze*2.18)
  }
 }
}
