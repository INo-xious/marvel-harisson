import * as T from 'three'
import {P,Brush} from './mesh'
import {smooth} from '../geo'
import {arm} from './paper-arm'
import {village,ledger,market} from './paper-studies'

// On the right leaf a brass knight forks the rook and king. Square centres
// are the same on the printed diagram and the folded model above it.
function chess(parent:T.Group,mat:T.Material){
 const b=new Brush(),root=new T.Group()
 root.name='A knight fork'
 root.scale.setScalar(.001)
 root.position.set(.181,.099,-.033)
 parent.add(root)
 const pine='#195952',cream='#ffeda8',red='#a64023',gold='#f5b633',dark='#1a2637'
 const side=34
 b.box('#76391e',0,1.6,0,293,3.2,293)
 b.box(gold,0,3,0,288,2,288)
 b.box(pine,0,4,0,280,2,280)
 for(let rank=1;rank<=8;rank++)for(let file=1;file<=8;file++){
  const mark=file===3&&rank===7||file===2&&rank===5
  b.box(mark?red:(file+rank)%2?cream:pine,(file-4.5)*side,5,(4.5-rank)*side,side-.68,1.5,side-.68)
 }
 b.end(mat,root,'Checked silk',false)
 const base=(color:string)=>{
  b.pole('#502d26',0,1,0,14,2,12)
  b.pole(color,0,3.5,0,13.75,4,12)
  b.pole('#d48131',0,6.5,0,11,2,12)
 }
 const piece=(name:string,file:number,rank:number)=>{
  const man=b.end(mat,root,name,false)!
  man.position.set((file-4.5)*side,6,(4.5-rank)*side)
  return man
 }
 base(dark)
 b.pole(dark,0,18,0,9,24,10)
 b.pole(dark,0,30,0,13,7,10)
 for(let j=0;j<5;j++)b.box(dark,9*Math.sin(j*1.257),35,9*Math.cos(j*1.257),6,7,6)
 const rook=piece('Rook a8',1,8)
 let darkKing:T.Mesh
 for(const shade of [dark,cream]){
  base(shade)
  b.limb(shade,[P(0,7),P(0,23),P(0,35),P(0,44)],[11,6,12,10],12,0,0,0)
  b.pole(gold,0,35,0,12,3,12)
  b.box(shade,0,49,0,5,17,5)
  b.box(shade,0,51,0,16,4,5)
  const king=piece(shade===dark?'King e8':'King e1',5,shade===dark?8:1)
  if(shade===dark)darkKing=king
 }
 base(gold)
 b.limb(gold,[P(0,7),P(-4,17),P(-3,29),P(3,35),P(13,26)],[11,8,8,7,5],9,0,0,0)
 b.rock(red,-9,24,0,5,14,4)
 for(const side of [-1,1]){
  b.rock(cream,-3,40,side*4,3,6,2)
  b.rock(dark,7,33,side*5,1.73)
 }
 const knight=piece('Knight b5 to c7',2,5)
 b.pole('#4f261b',0,0,0,14.6,.42,14)
 const shadow=piece('Knight shadow',2,5)
 return (progress:number,frame:number)=>{
  const rise=smooth(.34,.77,progress)
  root.position.y=.099+.001*rise
  root.scale.y=.001*Math.max(.001,rise)
  // Match the selectable line on the other sheet. The king steps out of
  // check first, then the rook leaves a8 as the knight comes down.
  const step=frame<0?smooth(.793,1.23,progress):smooth(0,1,frame)
  const escape=smooth(1,1.36,frame),take=smooth(1.36,2,frame)
  const flight=4*(step*(1-step)+take*(1-take))
  darkKing.position.set((.5-escape)*side,6+13*4*escape*(1-escape),(-3.5+escape)*side)
  rook.visible=take<.84
  rook.scale.y=1-smooth(.52,.84,take)
  knight.position.set((step-2.5-2*take)*side,6+53*flight,(-.5-2*step-take)*side)
  knight.rotation.y=-.38*flight
  knight.rotation.z=.21*flight*(1-2*(take||step))
  shadow.position.set(knight.position.x-3*flight,6,knight.position.z+9*flight)
  shadow.scale.setScalar(1-.34*flight)
 }
}

function nib(parent:T.Group,mat:T.Material){
 const b=new Brush()
 const navy='#1a394b',gold='#df9433'
 b.pole(navy,0,0,0,13,196,12)
 b.pole('#20746c',0,63,0,16,99,12)
 for(const y of [-104,-74,12,23,93,108])b.pole(gold,0,y,0,y>0?16.7:13.7,4,12)
 b.rock(navy,0,113,0,15,12,15)
 b.box(gold,0,62,15,7,83,7)
 b.rock('#ffd582',0,20,15,7,7,6)
 b.limb(gold,[P(0,-97),P(0,-119),P(0,-154)],[9,14,1.3],7,0,0,0)
 b.rock(navy,0,-123,12,2.7)
 b.bar(navy,P(0,-123,12),P(0,-154,1),1)
 const pen=b.end(mat,parent,'Enamel pen',false)!
 pen.scale.setScalar(.001)
 return (f:number)=>{
  const u=smooth(.55,1,f)
  pen.rotation.set(-Math.PI/2,-.26,-.67,'ZXY')
  pen.position.set(.191+.032*(1-u),.117+.024*(1-u),-.045)
 }
}

// Only the model on the current page is allocated. A mouse, tab key or
// translated edition can revise a preview without replacing the binding.
export function illustration(page:T.Group,ink:T.Material,pins:T.Vector3[],view:HTMLElement,texture:T.CanvasTexture){
 const model=new T.Group()
 page.add(model)
 let current='',move:((f:number,frame:number)=>void)|undefined,age=0
 let frame=-1,target=-1
 function renew(){
  const id=view.querySelector<HTMLElement>('[data-previewed]')?.dataset.project??view.dataset.page?.split('/').at(-1)
  const kind=id==='marveious-style-engine'?'chess':id==='robotic-palletizing'?'parcel':
    id==='willow-brook'?'village':id==='idx-ownership-data-pipeline'?'ledger':
    id==='stockbit-mcp'?'market':id==='lab'||id?.startsWith('robotic')?'lab':'notes'
  const jp=view.lang==='ja'
  const key=kind+view.lang
  const selected=view.querySelector<HTMLElement>('[data-frame]:not([hidden])')
  target=selected?Number(selected.dataset.frame):-1
  if(key===current)return
  frame=target
  for(const p of pins)p.set(-900,-900,0)
  model.traverse(o=>{if(o instanceof T.Mesh)o.geometry.dispose()})
  model.clear()
  move=kind==='lab'||kind==='parcel'?arm(model,ink,pins,kind==='parcel'):
    kind==='village'?village(model,ink):kind==='ledger'?ledger(model,ink):
    kind==='market'?market(model,ink):kind==='chess'?chess(model,ink):nib(model,ink)
  const paper=texture.image as HTMLCanvasElement
  const c=paper.getContext('2d')!
  c.save()
  c.setTransform(paper.width/1080,0,0,paper.height/483,paper.width*2/3,0)
  c.fillStyle='#fff1d8';c.fillRect(0,0,360,483)
  c.fillStyle='#38816a36'
  for(let i=0;i<=12;i++){
   c.fillRect(36,42+24*i,288,1.14)
   if(kind==='lab'||kind==='parcel')c.fillRect(36+i*24,42,1.14,288)
  }
  c.fillStyle='#a13e20'
  c.fillRect(112,431,136,1.6)
  c.font='500 35px Alegreya, "Hiragino Mincho ProN", serif'
  c.textAlign='center'
  const title={
   lab:['Brass star','真鍮の星'],parcel:['Parcel picking','荷物の把持'],chess:['Knight fork','ナイトの両取り'],
   village:['Garden Library','村の図書館'],ledger:['Reading a table','表の読み取り'],
   market:['Market data','市場データ'],notes:['Field notes','制作ノート'],
  }
  c.fillText(title[kind][jp?1:0],180,411,300)
  c.restore()
  texture.needsUpdate=true
  age=current?0:1.29
  current=key
 }
 renew()
 return {
  renew,
  get moving(){return age<1.29||frame!==target},
  step(f:number,dt:number,still:boolean){
   age=still?1.29:Math.min(1.29,age+dt*1.82)
   frame=still?target:frame+Math.max(-dt*2.05,Math.min(dt*2.05,target-frame))
   move?.(Math.min(f,age),frame)
  },
 }
}
