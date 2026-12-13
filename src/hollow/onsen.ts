import {Brush,P,rgb} from '../world/mesh'
import {bath,soak} from './path'
import {TAU,random} from '../geo'
import type {CavernPaint} from './pigment'

const {sin,cos}=Math

export function onsen(art:CavernPaint){
 const {scene}=art
 const rand=random(22821),u=rand.range
 const bucket=new Brush(),brass=new Brush(),stone=new Brush()
 // A thin, open hinoki pail. The pale inner staves sit inside the
 // darker damp outside and the two low hoops float at the waterline.
 const stave=(i:number,h:number,thick=0)=>{
  const a=TAU*i/23,r=.174+.092*h+thick
  return P(r*cos(a),h,r*sin(a))
 }
 const d=-.078,top=.119
 for(let i=0;i<23;i++){
  const outer=rand.pick(['#a45836','#c88042','#b47439','#995336'])
  const t=top+u(-.002,.002)
  bucket.face(stave(i,d),stave(i,t),stave(i+.989,t),stave(i+.989,d),outer,'#e9b674')
  bucket.face(stave(i,t),stave(i+.993,t),stave(i+.993,t,-.014),stave(i,t,-.014),'#ffdc95')
  bucket.face(stave(i,t,-.014),stave(i+.997,t,-.014),stave(i+.997,d,-.014),stave(i,d,-.014),'#cc8e4d','#795037')
  for(const y of [.006,.092]){
   bucket.face(stave(i,y,.003),stave(i+1,y,.003),stave(i+1,y+.012,.003),stave(i,y+.012,.003),'#6b3742','#ebad6c')
  }
 }
 bucket.pole('#895234',0,-.062,0,.163,.014,23)
 // A folded cloth with indigo stripes draped over the rim.
 const strip=[[.011,.035],[.089,.091],[.14,.124],[.172,.132],[.194,.126],[.204,.107],[.21,.071],[.22,.047]]
 for(let i=1;i<strip.length;i++){
  const p=(i:number,z:number)=>P(strip[i][0]+.003*sin(z*151)-1.76*z*z,strip[i][1]+.006*sin(z*73),z)
  for(let k=0;k<9;k++){
   const a=(k-4.5)*.016,b=a+.016
   const col=k===1||k===7?'#577197':'#ffefce'
   bucket.face(p(i-1,a),p(i-1,b),p(i,b),p(i,a),col)
  }
 }
 const pail=bucket.end(art.light,scene,'Cypress pail and folded towel',false)!
 const pos=P(soak.x+1.293,bath.y,soak.z+.481)
 // The spout, basin curb and a little stone lantern are built into
 // a single bed behind the spring, away from the steps.
 const x=bath.x+.323,z=bath.z-2.418
 for(let i=0;i<9;i++)stone.rock('#716780',x+u(-.75,1.021),1.357,z-.26+u(-.34,.18),u(.36,.67),u(.614,.872),u(.341,.621),[.1,i,.04],-1)
 for(const k of [-1,1]){
  stone.box('#6a3431',x+k*.153,2.057,z+.135,.066,.43,1.197)
  stone.box('#dd9658',x+k*.153,2.273,z+.135,.074,.02,1.204)
 }
 stone.box('#89532d',x,2.14,z+.135,.296,.076,1.217)
 brass.box('#68ddcc',x,2.193,z+.158,.242,.033,1.168)
 for(let j=0;j<11;j++){
  const q=-.104+j*.02,a=(s:number)=>P(x+q*(1-.34*s),2.207-.538*s*s,z+.737+.221*s+.015*sin(j*3.))
  brass.limb(rgb(j%2?'#4cbac5':'#abf3dc',u(.42,.87)),[a(0),a(.241),a(.546),a(.83),a(1)],[.013,.014,.011,.009,.006],5)
 }
 const X=x+.619,Z=z+.031
 stone.rock('#9f796b',X,2.093,Z,.321,.169,.286,undefined,-1)
 stone.pole('#534e60',X,2.312,Z,.107,.504,8)
 stone.pole('#a17e72',X,2.494,Z,.257,.123,8)
 brass.pole(rgb('#ffbc57',1.9),X,2.714,Z,.151,.32,8)
 for(const k of [-1,1])for(const j of [-1,1])stone.bar('#48384b',P(X+k*.119,2.5,Z+j*.119),P(X+k*.119,2.913,Z+j*.119),.038)
 stone.limb('#5b5663',[P(X,2.849,Z),P(X,2.894,Z),P(X,3.014,Z),P(X,3.084,Z)],[.334,.324,.129,.105],8,.01,.01)
 stone.rock('#796762',X,3.122,Z,.086,.123,.086)
 for(let i=-1;i<=1;i++){
  const p=P(-23.651+.48*i,1.312-.119*i,-5.913-.332*i)
  stone.rock('#68576a',p.x,p.y,p.z,.615,.226,.616,[.013,i,.034],-1)
 }
 stone.end(art.shale,scene,'Mineral stairs and a stone lantern',false)
 brass.end(art.light,scene,'Hot water and lamplight',false)
 return (t:number)=>{
  pail.position.copy(pos)
  pail.position.y+=.009*sin(t*2.14)
  pail.position.x+=.066*sin(.573*t)
  pail.position.z+=.111*cos(.391*t+.78)-.411*Math.max(0,1-Math.min(1,(art.camera.aspect-.359)/.714))
  pail.rotation.set(.034*sin(t*2.211),2.866+.317*sin(t*.418),.043*cos(t*1.741))
 }
}
