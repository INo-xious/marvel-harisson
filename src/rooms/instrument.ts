import { type Group, type Mesh } from 'three'
import { clamp, smooth } from '../geo'
import type { HouseHost } from '../living/contracts'
import { P } from '../world/mesh'
import { bench } from './rest'
import { brass, berry, cedar, cream, dark, gilt, green, group, maple, teal, Timber, walnut } from './timber'

export const pianoX=-1.14,pianoZ=-.233
export const pitch=.0385,depth=.235,ivory=.753,start=.311
const keyCount=49
const {sin,cos,exp,PI}=Math
const names=['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B']
export function noteName(midi:number){return names[midi%12]+(Math.floor(midi/12)-1)}
const darkKeys=[1,3,6,8,10]
const order=[0,.464,1,1.529,2,3,3.437,4,4.5,5,5.563,6]
export const xFor=(midi:number)=>pitch*((Math.floor(midi/12)-5)*7+order[midi%12])
const white= '#ffeaba',black='#241d2c'

// 49 individually hinged keys use one buffer, including the lower bevels
// and ebony faces. Hits follow these same centres in every camera framing.
export const notes=Array.from({length:keyCount},(_,j)=>{
  const midi=j+36
  const sharp=darkKeys.includes(midi%12)
  return {midi,sharp,x:xFor(midi),w:pitch*(sharp?.604:1),d:depth*(sharp?.616:1),h:ivory+(sharp?.032:0)}
})
export type Note=typeof notes[number]

function action(b:Timber,key:Note){
  const {x,d,w,h,sharp}=key,z=start+d*.5
  if(sharp) {
    b.box(black,x,h-.022,z,w-.0015,.041,d)
    b.box('#443448',x,h-.0015,z-.002,w-.004,.0037,d-.005)
    b.box('#181623',x,h-.021,z+d*.5,w-.004,.032,.006,[.144,0,0])
    b.box('#514453',x,h-.004,z+d*.5-.004,w-.004,.006,.009,[.45,0,0])
  }else{
    b.box(white,x,h-.013,z,w-.00165,.026,d)
    b.box('#c99e6f',x,h-.03,z,w-.003,.013,d-.001)
    b.box(cream,x,h-.003,z+d*.5-.006,w-.002,.004,.013,[.228,0,0])
  }
}

function cabinet(b:Timber){
  // Green case with a cherry rail, striped inlay and two brass pedals.
  b.box(dark,0,.537,.128,1.363,1.077,.301)
  b.box(green,0,.901,.273,1.352,.36,.067)
  b.box(cedar,0,.364,.295,1.195,.573,.06)
  b.box(berry,0,.663,.417,1.28,.121,.308)
  b.box(maple,0,.666,.568,1.292,.034,.024)
  b.box(brass,0,.634,.574,1.314,.011,.016)
  b.box(dark,0,.696,.425,1.203,.033,.257)
  b.box('#982b34',0,.739,.313,1.12,.052,.009)
  b.box(brass,0,.787,.311,1.152,.012,.025)
  for(const s of [-1,1]){
    b.box(teal,s*.635,.618,.211,.096,.949,.286)
    b.box(walnut,s*.608,.736,.431,.096,.098,.285)
    b.box(cedar,s*.608,.786,.43,.102,.023,.302)
    b.box(brass,s*.608,.772,.563,.091,.009,.035)
    b.box(walnut,s*.622,.308,.498,.085,.625,.081)
    for(const y of [.094,.521])b.box(maple,s*.622,y,.498,.116,.082,.115)
    b.box(dark,s*.618,.082,.293,.137,.136,.553)
    b.box(gilt,s*.622,.144,.498,.129,.016,.127)
    b.box(green,s*.301,.36,.328,.561,.494,.052)
    b.box(brass,s*.304,.36,.355,.528,.452,.011)
    b.box(teal,s*.304,.36,.365,.504,.432,.011)
    b.star(brass,s*.304,.36,.374,.082,.158)
    b.box(brass,s*.076,.068,.447,.055,.037,.16,[.082,0,0])
    b.rock(gilt,s*.076,.07,.526,.041,.016,.055)
    for(let i=0;i<5;i++){
      const x=(.283+i*.071)*s
      b.box(walnut,x,.921,.312,.053,.167,.018)
      b.box('#142d3b',x,.922,.324,.021,.147,.014)
      b.stud(gilt,x,.916,.331,.009,.004,6)
    }
    b.star(gilt,.202*s,.922,.319,.019,.047)
  }
  b.box(cedar,0,1.062,.176,1.403,.059,.364)
  b.box(maple,0,1.099,.174,1.428,.025,.379)
  b.box(brass,0,1.035,.358,1.383,.013,.016)
  b.box(walnut,0,.822,.311,1.175,.059,.054)
  b.box(gilt,0,.854,.326,1.176,.007,.019)
  b.box(dark,0,.863,.344,.331,.019,.062)
  b.box(cedar,0,.872,.363,.352,.013,.036)
  b.pot(.537,1.116,.175,.093,roseGold)
  // Paired pipes and a shallow reading light.
  for(const side of [-1,1]){
    const x=side*.464
    b.pole(brass,x,1.145,.201,.054,.061)
    b.limb(gilt,[P(x,1.142,.192),P(x,1.304,.19),P(x*.78,1.352,.269),P(x*.702,1.325,.375)],[.013,.013,.011,.011],7)
  }
  b.box(teal,0,1.339,.382,.731,.058,.088)
  b.box(gilt,0,1.323,.427,.716,.023,.006)
  b.box(cream,0,1.299,.373,.698,.042,.081)
  b.at(0,0,.969,0,()=>bench(b,.838,.333))
}
const roseGold='#b34c33'

function lark(host:HouseHost,parent:Group) {
  const b=new Timber(),body=group('The brass lark',parent,[0,.938,.372])
  b.rock(brass,0,0,0,.045,.048,.032,undefined,1)
  b.rock(gilt,.017,.03,.025,.031,.033,.029,undefined,1)
  b.rock(dark,.033,.034,.049,.006)
  b.rock(roseGold,.053,.023,.044,.019,.008,.008)
  b.rock(cream,0,-.006,.022,.027,.033,.012,undefined,1)
  b.rock(cedar,-.032,-.03,0,.017,.048,.016,[0,0,-.71])
  for(const i of [-1,1])b.pole(gilt,.014*i,-.042,.001,.003,.032,5)
  b.done(host,body,'Head and breast','HOUSE INSIDE',false)
  const wings=[-1,1].map(s=>{
    const wing=group('Fan wing',body,[s*.023,.011,.003])
    for(let i=0;i<5;i++){
      const t=i*.255-.444
      const r=.064-.005*i
      b.rock(i%2?brass:gilt,s*cos(t)*r,sin(t)*r,0,r,.012,.008,[0,0,s*t],-1)
      b.rock(roseGold,s*cos(t)*r*1.71,sin(t)*r*1.71,.006,.013,.008,.005,[0,0,s*t])
    }
    b.rock(maple,s*.026,-.007,.013,.036,.025,.013)
    b.done(host,wing,s<0?'Left feathering':'Right feathering','HOUSE INSIDE',false)
    return wing
  })
  return (awake:number,phrase:number)=>{
    for(let j=0;j<2;j++)wings[j].rotation.z=(2*j-1)*(-1.214+awake*(1.76+phrase*.225))
    body.rotation.z=phrase*.091
    body.position.y=.938+awake*.005
  }
}

export class Piano {
  readonly root:Group
  private song:(awake:number,phrase:number)=>void
  private keyboard:Mesh
  private ranges:number[]=[]
  private colors:Float32Array
  private positions:Float32Array
  private travel=notes.map(()=>0)
  private strikes=new Set<number>()
  private learnt=false
  private beat=10
  private time=0
  constructor(private host:HouseHost,parent:Group){
    const b=new Timber(),frame=this.root=group('Lark upright',parent,[pianoX,0,pianoZ],PI)
    cabinet(b)
    b.done(host,frame,'Lacquer and honeywood')
    for(const key of notes){this.ranges.push(b.size);action(b,key)}
    this.ranges.push(b.size)
    this.keyboard=b.done(host,frame,'All 49 hinged keys','HOUSE INSIDE',false)
    this.colors=this.keyboard.geometry.attributes.color.array.slice() as Float32Array
    this.positions=this.keyboard.geometry.attributes.position.array.slice() as Float32Array
    this.song=lark(host,frame)
    this.learnt=host.has('lark')
    this.song(this.learnt?1:0,0)
  }

  pose(register:number) {
    // Keep at least a full octave and all raised sharps on the narrowest
    // phones. Clip the rest at the screen edge like a physical viewfinder.
    const width=innerWidth,height=innerHeight,ratio=width/height
    const whites=clamp(width/47,8,33)
    const shift=clamp((29-whites)*.5,0,10.5)
    const x=pianoX-pitch*clamp((register-4)*7+3.5,-shift,shift)
    const y=1.482,z=pianoZ-1.061,Z=pianoZ-.382,Y=.794
    const heightLimit=height<350?.288:height<440?.267:.338
    const v=Math.max(heightLimit,(whites+.727)*pitch/(ratio*2*.84))
    const fov=Math.atan(v/Math.hypot(z-Z,y-Y))*360/Math.PI
    return {eye:[x,y,z] as [number,number,number],target:[x,Y,Z] as [number,number,number],fov}
  }

  wake(){this.learnt=true;this.beat=0}

  // A quick tap can begin and end between frames. Still let the key dip.
  strike(midi:number){this.strikes.add(midi)}

  animate(dt:number,held:Set<number>,force=false){
    this.time+=dt
    this.beat+=dt
    const {still}=this.host
    const phase=still?0:.224*sin(this.time*2.41)+sin(this.beat*12.04)*exp(-.44*this.beat)
    this.song(this.learnt?(still?1:smooth(0,.44,this.beat)):0,phase)
    const {position:xyz,color}=this.keyboard.geometry.attributes
    let change=false
    for(const [i,note] of notes.entries()){
      const target=Number(held.has(note.midi)||(!force&&this.strikes.has(note.midi)))
      const delta=target-this.travel[i]
      if(delta===0)continue
      change=true
      const d=still||force||Math.abs(delta)<.012?target:this.travel[i]+delta*(1-exp(-dt*(target?62:24)))
      this.travel[i]=d
      for(let j=this.ranges[i];j<this.ranges[i+1];j++){
        const k=j*3,t=(this.positions[k+2]-start)/note.d
        xyz.setY(j,this.positions[k+1]-d*t*.011)
        color.setXYZ(j,this.colors[k]+d*(note.sharp?.732:.217),this.colors[k+1]+d*(note.sharp?.323:-.257),Math.max(0,this.colors[k+2]+d*(note.sharp?.049:-.374)))
      }
    }
    this.strikes.clear()
    if(change)xyz.needsUpdate=color.needsUpdate=true
  }
}
