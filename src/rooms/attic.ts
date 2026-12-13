import type { Group } from 'three'
import { toWorld, TAU, random, type Vec } from '../geo'
import type { HouseHost } from '../living/contracts'
import { P, rgb } from '../world/mesh'
import { hatch, ladder } from './ladder'
import { restUntil } from './rest'
import { brass, cream, dark, cedar, gilt, green, group, maple, parchment, quarter, rose, teal, Timber, walnut } from './timber'
import { piano } from './piano'

const {hypot,atan2,sin,cos,abs,max,PI}=Math
const rise=2.9,back=-5.717,front=-.092,center=-1.14
const ridge=[[-2.904,.381],[-2.436,1.026],[center,3.416],[-.17,2.291],[.42,1.648],[1.007,1.051],[1.901,.334]]
const lime='#dfb383'

// Keep the shape of the asymmetrical cottage gable. The rose window sits
// on the exact axis of the one over the porch in cottage.py.
function beams(b:Timber) {
  const rng=random(817)
  for(let i=1;i<ridge.length;i++){
    const [x,y]=ridge[i-1],[u,v]=ridge[i]
    const span=hypot(u-x,v-y),rot:Vec=[0,0,atan2(v-y,u-x)]
    const n=Math.ceil(span/.213)
    for(const [a,d] of i<5?[[back,front]]:[[back,-3.442],[-1.804,front]]){
      for(let j=0;j<n;j++){
        const t=(j+.5)/n
        b.box(rgb('#985131',rng.range(.823,1.079)),x+(u-x)*t,y+(v-y)*t,(a+d)/2,
          span/n,.093,d-a+.061,rot)
      }
      for(let j=0;j<4;j++){
        const z=back+.157+j*1.76
        if(z>a&&z<d)b.box(walnut,(x+u)/2,(y+v)/2-.068,z,span+.085,.177,.133,rot)
      }
    }
  }
  b.box(dark,center,3.295,-2.887,.176,.221,5.611)
  b.box(cedar,center,3.177,-2.887,.069,.031,5.611)
  for(let i=0;i<22;i++){
    const x=-2.912+i*.228
    b.box(rgb('#a75c38',rng.range(.813,1.046)),x,-.045,-2.883,.224,.09,5.721)
    for(const z of [-.227,-2.74,-5.454])b.pole(walnut,x,.001,z,.012,.007,5)
  }
  b.box(dark,-.536,-.122,-2.879,4.923,.086,5.75)
  b.box(walnut,-2.882,.194,-2.833,.126,.419,5.795)
  b.box(walnut,1.854,.194,-2.833,.127,.416,5.798)
  // Alternating book bays and painted slats follow the knee wall.
  for (const [i,z] of [-5.113,-4.632,-4.189,-3.71,-3.271,-2.814,-2.372,-1.904,-1.46,-1,-.527].entries()){
    if (i===2 || i===4 || i===7 || i===9) {
      b.at(-2.746,.022,z,quarter,()=>b.shelf(0,0,0,.402,.53,1,1473+i))
    } else {
      b.box(walnut,-2.697,.293,z,.504,.557,.461)
      b.box(cedar,-2.442,.326,z,.021,.476,.389)
      for (const edge of [-1,1]) b.box(maple,-2.426,.309,z+edge*.102,.015,.438,.035)
      if (i%2===0) b.at(-2.413,.321,z,quarter,()=>b.star(brass,0,0,0,.082,.148))
    }
  }
  b.box(walnut,-2.649,.612,-2.898,.541,.083,5.518)
  b.pot(-2.57,.655,-1.37,.102,rose)
  b.pot(-2.582,.655,-1.081,.068,teal)
  b.pot(-2.54,.655,-3.883,.101,maple)
}

function gable(b:Timber,z:number,y:number,r:number) {
  const near=z===front,d=near?-1:1
  const low=y-r,high=y+r,left=center-r,right=center+r
  // Cut a true aperture, with radial plaster patches in its four corners.
  for(let j=1;j<ridge.length;j++){
    const [x,A]=ridge[j-1],[u,B]=ridge[j]
    const h=(i:number)=>A+(B-A)*(i-x)/(u-x)
    const cuts=[x,...[left,right].filter(v=>x<v&&v<u),u]
    for(let i=1;i<cuts.length;i++){
      const a=cuts[i-1],v=cuts[i],base=a>=left&&v<=right?high:0
      b.face(P(a,base,z),P(v,base,z),P(v,h(v),z),P(a,h(a),z),lime)
    }
  }
  b.box(lime,center,low*.5,z-d*.026,2*r,low,.052)
  for(let i=0;i<32;i++){
    const point=(j:number,square=false)=>{
      const a=TAU*j/32
      const n=square?r/max(abs(sin(a)),abs(cos(a))):r
      return P(center+n*cos(a),y+n*sin(a),z)
    }
    b.face(point(i),point(i+1),point(i+1,true),point(i,true),lime)
  }
  const face=z+d*.041
  b.vault(walnut,center,y,face,r,.11,.135)
  b.vault(brass,center,y,z+d*.108,r,.014,.011)
  b.vault(green,center,y,z+d*.062,r*.553,.062,.035)
  for(let i=0;i<8;i++){
    const a=i*TAU/8
    const radial=(q:number)=>P(center+r*q*cos(a),y+r*q*sin(a),face)
    b.bar(teal,radial(.094),radial(.96),.032,.046)
    b.rock(gilt,center+r*.546*cos(a),y+r*.546*sin(a),z+d*.085,.027)
    const p=radial(.802)
    b.box(brass,p.x,p.y,p.z,.082,.082,.05,[0,0,a+.785])
  }
  b.stud(cedar,center,y,z,r*.19,.194,12)
  b.stud(gilt,center,y,z+d*.116,r*.114,.032,8)
  for(const s of [-1,1]){
    b.box(walnut,center+s*(r+.143),y*.741,z+d*.053,.076,y*1.485,.111)
    b.bar(cedar,P(center+s*(r+.143),y*1.42,z+d*.056),P(center+s*.067,3.081,z+d*.056),.067,.072)
  }
}

function dormer(b:Timber) {
  const X=2.298,Z=-2.623,W=.829,L=.158,H=1.247
  // Window to the path in the east cheek of the roof.
  for(const s of [-1,1]){
    b.box(lime,1.333,H*.5,Z+s*.812,1.961,H,.121)
    b.box(walnut,1.333,H,Z+s*.807,2.031,.092,.141)
    b.box(walnut,.427,H*.5,Z+s*.753,.13,H,.125)
    b.box('#a95631',1.301,1.512,Z+s*.405,2.196,.127,1.04,[.593*s,0,0])
    b.face(P(.39,1.195,Z+.822*s),P(.39,1.682,Z+.822*s),P(.39,1.682,Z+s*.069),null,'#944723')
    b.bar(cedar,P(.338,1.236,Z+.812*s),P(.338,1.748,Z),.094)
    b.box(cedar,1.327,1.405,Z+s*.515,2.092,.085,.084)
  }
  b.box(walnut,1.335,1.731,Z,2.149,.143,.149)
  b.box(walnut,.389,1.644,Z,.122,.102,1.807)
  b.box(gilt,.307,1.59,Z,.029,.083,.083,[.785,0,0])
  b.at(X,0,Z,-quarter,()=>{
    b.box(lime,0,.262,0,1.628,.557,.12)
    b.box(lime,0,1.18,0,1.632,.253,.12)
    b.face(P(-W,H,0),P(W,H,0),P(0,1.76,0),null,lime)
    for(const s of [-1,1]){
      b.box(lime,.655*s,.825,0,.358,.677,.12)
      b.box(cedar,.479*s,.822,.079,.064,.698,.074)
      b.box(cedar,0,.805+s*.302,.078,1.043,.086,.091)
      b.box(teal,.629*s,.806,.121,.245,.703,.071)
      b.box(gilt,.629*s,.784,.162,.221,.045,.034)
    }
    b.box(walnut,0,.806,.074,.052,.658,.074)
    b.box(maple,0,.516,.115,1.409,.113,.273)
    b.box(walnut,0,.831,.057,.986,.046,.079)
  })
  b.box(teal,1.943,.387,Z,.158,.755,1.287)
  b.box(maple,1.883,.677,Z,.076,.213,1.152)
  b.box(brass,1.848,.778,Z,.084,.043,1.214)
  for(const s of [-1,1]){
    b.box(walnut,1.911,.47,Z+s*.608,.129,.919,.127)
    b.rock(gilt,1.911,.954,Z+s*.608,.086)
    b.box(walnut,.157,.32,Z+s*.612,.109,.638,.132)
    b.rock(brass,.157,.667,Z+s*.612,.077)
    b.box(cedar,1.052,.294,Z+s*.589,1.845,.231,.087)
    b.box(maple,1.054,.382,Z+s*.602,1.957,.041,.09)
  }
  // The little night light hangs from the front rafter.
  b.bar(walnut,P(.551,1.369,-3.183),P(.551,1.307,-3.183),.011)
  b.pole(teal,.551,1.289,-3.183,.101,.049,8)
  b.pole(brass,.551,1.317,-3.183,.048,.031,8)
  b.pole(gilt,.551,1.103,-3.183,.094,.028,8)
  b.pole(teal,.551,1.074,-3.183,.065,.043,8)
  b.rock(brass,.551,1.054,-3.183,.025,.054,.025)
  for(let i=0;i<4;i++){
    const a=TAU*i/4
    b.pole(cedar,.551+.079*cos(a),1.194,-3.183+.079*sin(a),.008,.189)
  }
  b.box(walnut,1.044,.292,Z,1.884,.132,1.282)
  b.box(teal,.19,.386,Z,.14,.37,1.193)
  b.box(cream,1.067,.47,Z,1.732,.201,1.104)
  b.rock(cream,1.624,.653,Z,.271,.143,.517,[0,0,L],1,.069)
  // A low-poly quilt rolls over both edges. Each lifted corner is sewn
  // into the adjacent patch, including the embroidered diamond border.
  const thread=['#c44d3c','#923638','#e89b55','#345c5c','#ded98e']
  const point=(i:number,j:number)=>{
    const u=i/15,v=j/14-.5,f=Math.max(0,abs(v)-.391)
    return P(.224+u*1.186,.645+.038*sin(PI*u)+.021*sin(8*u+2*v)-f*f*14.57,Z+v*1.449-f*f*Math.sign(v)*6.05)
  }
  for(let i=0;i<15;i++)for(let j=0;j<14;j++){
    const q=abs(j-6.5),ds=abs(i-7)+q
    const edge=i===0||q>5
    const hue=thread[edge?1:i>12||ds<1.6?4:ds<3?3:ds<4||i===1||q>4?2:(j+i)%2]
    b.face(point(i,j),point(i+1,j),point(i+1,j+1),point(i,j+1),hue)
  }
}

function flue(b:Timber){
  const seed=random(142)
  b.box(walnut,-1.977,1.363,-5.163,.748,2.766,.719)
  for(let i=0;i<12;i++){
    const q=i%2?.427:.238
    for(const [x,w] of [[-2.369+q/2,q],[-1.585-(.784-q)/2,.784-q]]){
      b.box(rgb('#ac5b3b',seed.range(.82,1.1)),x,.102+i*.211,-5.151,w-.014,.197,.788)
    }
  }
  b.box(walnut,-1.961,1.358,-4.742,.844,.092,.261)
  b.box(cedar,-1.961,1.43,-4.746,.887,.071,.278)
  b.pot(-2.158,1.468,-4.723,.087,teal)
  for(const s of [-1,1]){
    const x=-1.804+s*.053
    b.pole(cream,x,1.556+s*.031,-4.697,.039,.178+s*.067)
  }
}

export function attic(host:HouseHost,room:Group){
  const loft=group('Cottage · roof room')
  const b=new Timber()
  host.floor('attic',{
    house:'cottage',height:rise,title:'The attic',group:loft,
    areas:[[-1.947,-5.39,.226,-.418]],
    spawn:{eye:[-.868,1.487,-4.081],target:[-1.016,1.193,-.512]},
    exit:{eye:[-.874,1.489,-3.62],target:[.059,.602,-4.985]},
    eyeHeight:1.473
  })
  ladder(host,room)
  beams(b)
  gable(b,front,1.399,.681)
  gable(b,back,1.188,.426)
  dormer(b)
  flue(b)
  b.rug(-1.113,-2.848,1.742,2.334,teal,parchment)
  b.done(host,loft,'The roof and patchwork quilt')
  b.pole('#ffdc81',.551,1.194,-3.183,.078,.176,8)
  // Lamps are only active aloft, never over the bookcase on the lower floor.
  const lamps=[[-1.804,1.713,-4.697],[-1.14,1.218,-.589],[.55,1.194,-3.103]] as Vec[]
  const weights=[.21,.369,.31]
  const lights=lamps.map(([x,y,z],i)=>{
    const k=host.world.art.lamp(toWorld('cottage',[x,y+rise,z]),0,true)
    // A small candle on the chimney breast, the music lamp and bedside light.
    if(i===0)for(const s of [-1,1])b.rock(gilt,x+s*.053,y-.057+s*.066,z,.024,.059,.021)
    return k
  })
  b.done(host,loft,'Window light and candle flames','GLOW',false)
  // Under the roof, the bed, stool, flue and ladder all have real clearance.
  host.block('attic',[.067,-3.295,2.071,-1.956])
  host.block('attic',[-2.343,-5.57,-1.53,-4.574])
  piano(host,loft)
  host.prop({floor:'attic',id:'room-bed',label:'Rest in bed',center:[1.038,.522,-2.615],size:[1.928,.789,1.347],
    pin:[.495,.756,-2.559],act:()=>restUntil(host)})
  hatch(host,b,'attic',.041,-4.973)
  b.done(host,loft,'Hatch above the hearth')
  return ()=>{for(let i=0;i<lights.length;i++)lights[i].power=host.level==='attic'?weights[i]:0}
}
