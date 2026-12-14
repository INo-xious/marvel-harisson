import * as T from 'three'
import {Brush,P,rgb} from '../world/mesh'
import type {SceneView} from './views'
import {plans,TAU} from '../geo'
import {beat} from './bell-song'

const {PI,sin,cos}=Math
const brass='#e49939',honey='#ffd579',iron='#3e3142',bronze='#9e5023'
const enamel=['#493839','#cf5241','#df8a2c','#81af43','#159589','#4170b8','#9462bb']
const letters=[
 [[-.049,0],[.049,0]],
 [[.052,.057],[.029,.078],[-.025,.078],[-.055,.042],[-.055,-.039],[-.026,-.077],[.028,-.077],[.055,-.054]],
 [[-.04,-.078],[-.04,.078],[.014,.078],[.056,.035],[.056,-.036],[.014,-.078],[-.04,-.078]],
 [[.048,.078],[-.048,.078],[-.048,0],[.025,0],[-.048,0],[-.048,-.078],[.048,-.078]],
 [[.05,.058],[.027,.078],[-.026,.078],[-.057,.041],[-.057,-.04],[-.026,-.078],[.031,-.078],[.054,-.049],[.054,-.008],[.001,-.008]],
 [[-.056,-.078],[0,.078],[.056,-.078],[.035,-.024],[-.035,-.024]]
]
// A hanging bronze bell in a gimbal. The turned outer skirt and the
// note on its enamel face stay upright while the bearing travels around.
export function frame(view:SceneView,house:T.Object3D){
 const root=new T.Group(),rotor=new T.Group(),b=new Brush()
 root.position.copy(house.position)
 root.quaternion.copy(house.quaternion)
 root.scale.copy(house.scale)
 root.add(rotor)
 rotor.position.fromArray(plans.mill.pivots!.Wheel)
 view.group.add(root)
 const body=view.art.ink('HOUSE')
 const polish=view.art.ink('PEARL')
 const light=view.own(new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}))
 const [x,y,z]=plans.mill.pivots!.Wheel
 // One upright spring, anchored to the fixed race behind the scoop.
 b.bar(iron,P(x,3.975,z-.73),P(x,3.975,z+.98),.094)
 b.pole(brass,x,3.837,z+.953,.08,.33,10)
 b.pole(iron,x,3.653,z+.953,.109,.13,10)
 for(let k=0;k<3;k++)b.pole(honey,x,3.76+.049*k,z+.953,.093,.021)
 b.box(bronze,x,3.597,z+.953,.391,.091,.152)
 for(const s of [-1,1])b.rock(brass,x+s*.183,3.602,z+.961,.071)
 b.end(body,root,'Mill bell bracket',false)
 const hammer=new T.Group()
 hammer.position.set(x,3.598,z+.96)
 root.add(hammer)
 b.pole(iron,0,-.116,0,.042,.291)
 b.rock(brass,0,-.294,0,.111,.089,.111,undefined,1)
 b.pole(honey,0,-.309,0,.116,.036,10)
 b.end(polish,hammer,'Bell hammer',false)
 // A folding handle on the original axle.
 b.pole(iron,.011,0,1.121,.166,.251,10,[PI*.5,0,0])
 b.bar(brass,P(.006,0,1.172),P(.45,0,1.172),.098,.084)
 b.pole(bronze,.45,0,1.278,.074,.239,10,[PI*.5,0,0])
 b.pole('#327467',.45,0,1.418,.083,.234,9,[PI*.5,0,0])
 b.pole(honey,.45,0,1.538,.091,.029,9,[PI*.5,0,0])
 b.end(body,rotor,'Folding wheel handle',false)
 const letters3d=Array.from(enamel,(_,i)=>{
  const stroke=letters[i===6?1:i]
  for(let j=1;j<stroke.length;j++){
   const p=(k:number)=>P(stroke[k][0]*1.21,stroke[k][1]*1.13,.148)
   b.bar(rgb('#fff5cc',1.741),p(j-1),p(j),.013,.013,6)
  }
  if(i===6)b.rock('#fff7bd',.018,.119,.147,.019)
  const mesh=b.end(light,root,'Inlaid pitch',false)!
  root.remove(mesh)
  view.own(mesh.geometry)
  return mesh
 })
 const pendants=[]
 for(let j=0;j<8;j++){
  const a=beat*j,point=new T.Group(),bell=new T.Group()
  point.position.set(1.472*sin(a),1.472*cos(a),.954)
  rotor.add(point)
  point.add(bell)
  b.pole(iron,0,0,-.228,.084,.496,8,[PI*.5,0,0])
  b.pole(brass,0,0,-.365,.111,.046,8,[PI*.5,0,0])
  b.pole(iron,0,0,-.099,.099,.076,8,[PI*.5,0,0])
  b.end(body,point,'Spindle '+(j+1),false)
  b.limb(brass,[P(0,-.204,0),P(0,-.166,0),P(0,-.121,0),P(0,-.077,0),P(0,.113,0),P(0,.186,0),P(0,.219,0)],
   [.245,.249,.209,.17,.169,.127,.047],16,.02,.02,0)
  b.pole(honey,0,-.198,0,.249,.033,18)
  b.pole(iron,0,-.157,0,.239,.024,18)
  b.pole(honey,0,.187,0,.121,.023,12)
  b.pole(iron,0,.22,0,.077,.053)
  b.rock(honey,0,.255,0,.056,.037,.056)
  b.rock(bronze,0,-.25,0,.063,.068,.063)
  b.end(polish,bell,'Bronze skirt '+(j+1),false)
  const face=new T.Group()
  face.position.z=.113
  face.position.y=.015
  bell.add(face)
  b.pole(bronze,0,0,.088,.193,.079,18,[PI*.5,0,0])
  b.ring(honey,0,0,.125,.173)
  b.end(polish,face,'Bezel',false)
  const paint=view.own(new T.MeshBasicMaterial({color:enamel[0]}))
  b.pole('#ffffff',0,0,.123,.161,.028,20,[PI*.5,0,0])
  b.end(paint,face,'Fired enamel',false)
  const label=letters3d[0].clone()
  face.add(label)
  const shine=new T.Group()
  face.add(shine)
  b.ring(rgb('#ffdf72',3.435),0,0,.147,.182)
  for(let k=0;k<8;k++){
   const theta=TAU*k/8
   b.rock(rgb('#ffe783',3),.261*sin(theta),.261*cos(theta),.124,.016,.04,.016,[0,0,-theta])
  }
  b.end(light,shine,'Singing rim',false)
  shine.visible=false
  const base=new T.Color()
  let t=1
  pendants.push({point,tune(n:number){
   base.set(enamel[n])
   paint.color.copy(base)
   label.geometry=letters3d[n].geometry
  },strike(){t=0},pose(turn:number,dt:number,still:boolean){
   t+=dt
   const pulse=t>=.59?0:1-t/.59
   point.rotation.z=-turn
   bell.rotation.z=still?0:.231*pulse*sin(t*28.4)
   const g=still?0:sin(PI*t/.59)*pulse
   shine.visible=pulse>0
   shine.scale.setScalar(1+.167*g)
   paint.color.copy(base).multiplyScalar(.84+1.27*pulse)
  }})
 }
 return {rotor,hammer,pendants}
}
