import { Group } from 'three'
import { TAU, random } from '../geo'
import type { HouseHost } from '../living/contracts'
import { P, rgb } from '../world/mesh'
import { tap, type Tick } from './fittings'
import { bench, seat } from './rest'
import { hatch, ladder } from './ladder'
import { cedar, brass, berry, cream, gilt, green, group, maple, parchment, quarter, teal, Timber, walnut } from './timber'

const height=4.98,axis=-1.94,back=-5.619,lip=-2.984,front=.493
const {sin,cos,PI}=Math

// A low copper barrel vault sits behind the little chimney. Keep the
// fascia open so the outline of the turf roof remains legible by day.
function roof(b:Timber,near:boolean){
  const spans=14,r=1.945,apex=.741
  const point=(i:number,z:number,y=0,x=0)=>{
    const a=PI*i/spans
    return P(axis+(r+x)*cos(a),1.643+(apex+x)*sin(a)+y,z)
  }
  for(let j=0;j<spans;j++){
    const end=j+1
    const c=j%3?'#397a72':'#33736e'
    b.face(point(j,back-.207),point(end,back-.207),point(end,lip+.304),point(j,lip+.304),c)
    for(const edge of [back-.207,lip+.304]){
      b.bar(green,point(j,edge),point(end,edge),.126)
      b.bar(brass,point(j,edge+(edge===lip+.304?.063:-.063)),point(end,edge+(edge===lip+.304?.063:-.063)),.039)
    }
    b.bar(near?cedar:teal,point(j,back-.207),point(j,lip+.304),.049)
    if(near){
      b.face(point(end,back-.172,-.066),point(j,back-.172,-.066),point(j,lip+.257,-.066),point(end,lip+.257,-.066),j%2?'#814133':'#884834')
      for(const edge of [back,lip,-4.346]){
        b.bar(walnut,point(j,edge,-.091),point(end,edge,-.091),.112)
      }
    }
  }
  for(const s of [-1,1]){
    const x=axis+s*1.811
    b.box(walnut,x,1.582,(back+lip)/2,.119,.145,lip-back+.553)
    b.box(teal,x,.274,(back+lip)/2,.091,.561,lip-back+.092)
    for(const z of [back,lip]){
      b.box(walnut,x,.886,z,.149,1.784,.149)
      b.box(brass,x,1.39,z,.157,.058,.154)
      b.bar(cedar,P(x,1.26,z),P(x-s*.498,1.966,z),.115)
      b.pole(cedar,x,.163,z,.139,.321,6)
    }
    for(const i of [1,2])b.box(green,x,1.043,back+i*.879,.072,1.119,.071)
    b.box(maple,x,.579,(back+lip)/2,.149,.053,lip-back)
  }
  b.box(green,axis,.831,back,3.61,1.699,.098)
  for(let j=0;j<spans;j++){
    b.face(point(j,back),point(j+1,back),P(axis,1.56,back),null,teal)
  }
  b.box(brass,axis,2.406,(back+lip)/2,.07,.078,lip-back+.595)
  // Gilt fern over the entrance.
  b.rock(gilt,axis,2.535,lip+.296,.079,.18,.07)
  for(const s of [-1,1])b.rock(brass,axis+.107*s,2.51,lip+.296,.072,.124,.052,[0,0,-.66*s])
  for(let j=-3;j<=3;j++)b.stud(brass,axis+j*.519,2.375-.041*j*j,lip+.334,.033,.062)
}

function rail(b:Timber,start:number,end:number,n:number,near:boolean){
  const length=end-start
  b.box(walnut,(start+end)/2,.866,0,length,.08,.125)
  b.box(cedar,(start+end)/2,.901,0,length,.042,.143)
  b.box(green,(start+end)/2,.176,0,length,.066,.096)
  for(let j=0;j<=n;j++){
    const x=start+length*j/n
    if(!(j%4)){
      b.box(green,x,.493,0,.113,.982,.113)
      b.box(brass,x,.798,0,.124,.043,.123)
      b.rock(gilt,x,1.006,0,.074,.091,.076)
    }else b.box(near?'#307367':green,x,.51,0,.041,.739,.042)
    if(near&&j<n){
      b.bar(brass,P(x,.216,0),P(x+length*.5/n,.529,0),.018)
      b.bar(brass,P(x+length/n,.216,0),P(x+length*.5/n,.529,0),.018)
    }
  }
}
function platform(b:Timber,near:boolean){
  b.box(walnut,axis,-.109,-4.34,3.91,.193,3.026)
  b.box(walnut,-1.579,-.099,-1.12,3.454,.178,3.522)
  b.box(maple,-1.579,-.079,.593,3.524,.14,.12)
  for(const s of [-1,1]){
    const x=s===1?.057:-3.227
    b.at(x,0,0,-quarter,()=>rail(b,lip,front,12,near))
    for(const z of [back+.097,lip,-1.331,.344]){
      b.box(walnut,x,-.705,z,.159,1.311,.137)
      b.bar(cedar,P(x,-.776,z),P(x+s*.1,-.113,z+.492),.081)
    }
  }
  b.at(0,0,front,0,()=>rail(b,-3.223,.054,12,near))
  if(near){
    const rng=random(3173)
    for(let j=0;j<33;j++){
      const z=.522-j*.192
      b.box(rgb('#ae693a',rng.range(.84,1.09)),z<lip?axis:-1.569,-.01,z,z<lip?3.861:3.416,.027,.187)
      for(const x of [-2.98,-.222])b.pole(walnut,x,.004,z,.009,.007,5)
    }
  }
}
function climbingVines(b:Timber,near:boolean){
  // Let two short trails of bougainvillea spill over the outside rail.
  for(const s of [-1,1]){
    const x=s===1?-.474:-2.691
    b.box('#9e533b',x,.654,front+.205,.703,.243,.294)
    b.box(maple,x,.776,front+.205,.782,.053,.337)
    for(let j=0;j<3;j++){
      const X=x+.268*(j-1)
      for(let i=0;i<(near?16:9);i++){
        const t=i/(near?16:9)
        const base=P(X+.1*sin(j+6*t),.946-t*(.933+.517*sin(3*j)),front+.321+.086*sin(3*t))
        b.leaf(['#558339','#729c43','#267149'][i%3],base,base.clone().add(P(i%2?.12:-.121,-.145,.062)),.074)
        if(i%3===0)b.rock(i%2?berry:cream,base.x,base.y,base.z,.073)
      }
    }
  }
}

export function rooftop(host:HouseHost,library:Group) {
  const loft=group('The library roof · outside',library,[0,height,0])
  const b=new Timber()
  roof(b,false)
  platform(b,false)
  climbingVines(b,false)
  // The sides of the deck rest in the curve of the earth roof.
  b.box(walnut,axis,-.476,-4.361,3.679,.855,2.73)
  b.box(walnut,-1.58,-.464,-1.416,3.231,.823,3.074)
  b.done(host,loft,'Copper reading canopy','HOUSE')
}

// Duplicate the library's lower silhouette with references to the exact
// exterior meshes. From the balcony one can look down onto the greenhouse.
export function beneathGallery(host:HouseHost,up:Group) {
  const library=host.world.structures.outside.get('library')
  if(!library||up.getObjectByName('Roof below the rail'))return
  const base=group('Roof below the rail',up,[0,-height,0])
  for(const part of library.children)if(part.name!=='The library roof · outside')base.add(part.clone())
}
export function gallery(host:HouseHost,library:Group,ticks:Tick[]) {
  const loft=group('Garden Library · upper gallery')
  const b=new Timber()
  host.floor('gallery',{
    house:'library',title:'The roof garden',height,
    group:loft,rainCover:[axis-1.95,back-.207,axis+1.95,lip+.304],
    spawn:{eye:[-2.241,1.527,-4.539],target:[-.262,1.058,1.015]},
    exit:{eye:[-1.819,1.532,-3.412],target:[-3.177,.478,-4.685]},
    areas:[[-3.461,-5.04,-.453,-3.208],[-2.992,-3.382,-.291,.196]]
  })
  beneathGallery(host,loft)
  ladder(host,library,true)
  roof(b,true)
  platform(b,true)
  climbingVines(b,true)
  hatch(host,b,'gallery',-3.176,-4.744)
  b.pot(-.183,0,-2.477,.19,green)
  b.pot(-3.357,0,-3.258,.23,cedar)
  b.shelf(-1.727,0,-5.537,1.824,1.487,3,41)
  b.pot(-2.178,1.525,-5.344,.116,berry)
  b.pot(-1.916,1.525,-5.344,.082,gilt)
  // Fan-shaped foliage reaching down between the stacks and the rail.
  for(const [j,[x,y,z]] of [[-3.537,1.722,-3.087],[-.446,1.812,-2.935],[-2.382,1.693,-5.242],[-.784,1.901,-5.121]].entries()){
    const span=j===2?.69:1.14
    for(let k=0;k<13;k++){
      const offset=k/13
      const u=x+(j%2===0?-1:1)*(.211*offset+.041*sin(k*.721))
      const stem=P(u,y-offset*span,z+.035*sin(k*.47))
      b.leaf(k%3===0?'#90ad48':'#6b963b',stem,stem.clone().add(P(k%2?.131:-.112,-.154,.048)),.089)
      if(k%6===4)b.rock(k%4?cream:'#e29344',stem.x,stem.y,stem.z,.039,.053,.045)
    }
  }
  b.box(walnut,-1.237,1.56,-5.333,.417,.051,.241)
  b.box(parchment,-1.233,1.609,-5.32,.354,.049,.235,[0,.17,0])
  b.box(berry,-1.233,1.635,-5.32,.36,.018,.244,[0,.17,0])
  // Framed pressing on the back wall, visible from the balcony.
  b.box(cedar,-.471,1.23,-5.546,.434,.691,.108)
  b.box(brass,-.471,1.23,-5.489,.382,.644,.014)
  b.box(parchment,-.471,1.23,-5.477,.357,.629,.015)
  b.bar(walnut,P(-.513,1.019,-5.459),P(-.422,1.484,-5.459),.008)
  for(let j=0;j<5;j++){
    const u=-.495+.011*j,v=1.121+j*.05
    b.leaf(j%2?teal:'#689036',P(u,v,-5.45),P(u+(j%2?-.096:.116),v+.107,-5.449),.037)
  }
  b.rug(-1.514,-3.914,1.852,1.619,'#406969',parchment)
  b.at(-2.181,0,-.328,.388,()=>{
    bench(b,1.123,.455)
    for(const s of [-1,1]){
      b.box(walnut,s*.492,.683,-.182,.073,.55,.074)
      b.rock(brass,s*.492,.984,-.182,.053)
    }
    b.box(cedar,0,.789,-.192,1.063,.19,.057)
    b.box(maple,0,.898,-.192,1.127,.053,.065)
  })
  seat(host,'gallery','balcony','Sit on the balcony',[-2.181,.603,-.328],[-2.14,1.34,-.27],[6.66,-2.779,12.2],[1.087,.823,.602],5.91)
  host.block('gallery',[-2.796,-.721,-1.575,.059])
  host.block('gallery',[-.391,-2.887,.128,-2.074])
  host.block('gallery',[-3.577,-3.489,-3.112,-3.073])
  for(const x of [-.322,-2.861]){
    b.pot(x,0,.132,.145)
    host.block('gallery',[x-.183,-.161,x+.177,.261])
  }
  // A curved hook carries the bluebell and a folded leaf for a wind catcher.
  const x=.031,z=-.539
  b.pole(cedar,x,.835,z,.058,1.652,8)
  b.pole(gilt,x,1.594,z,.062,.087,8)
  b.limb(brass,[P(x,1.57,z),P(x,1.848,z),P(x-.084,1.917,z),P(x-.269,1.917,z),P(x-.371,1.847,z),P(x-.37,1.752,z)],[.029,.028,.024,.024,.02,.021],7)
  b.done(host,loft,'Bindery and roof garden')
  const bell=group('Wind bell',loft,[x-.37,1.764,z])
  b.pole(walnut,0,-.088,0,.008,.187)
  b.rock('#3862a3',0,-.269,0,.092,.138,.092,undefined,1)
  b.pole('#4b85bb',0,-.322,0,.096,.092,10)
  b.pole(gilt,0,-.365,0,.107,.026,10)
  for(let j=0;j<9;j++){
    const a=TAU*j/9
    b.rock(cream,cos(a)*.094,-.313,sin(a)*.094,.012,.019,.012)
  }
  b.pole(walnut,0,-.406,0,.011,.158)
  b.rock(brass,0,-.441,0,.037)
  b.box(berry,0,-.571,0,.099,.203,.011,[0,.801,0])
  b.at(0,-.571,0,.801,()=>b.star(gilt,0,0,.007,.039,.066))
  b.done(host,bell,'Cloisonné and leaf')
  let elapsed=100,time=0
  const ring=()=>{
    elapsed=0
    const found=host.collect('blue-bell','Bluebell charm','A wind bell from the roof garden. Touch the bell above the library to hear it again.')
    for(const [pitch,delay] of [[987.77,0],[989.05,.009],[2317.8,.032],[1318.51,.39]])tap(host.audio(),pitch,1.84,.041,delay)
    if(!found)host.notify('The bluebell rings across the brook.')
    host.redraw()
  }
  host.prop({
    id:'room-bell',floor:'gallery',label:'Ring the bluebell',center:[x-.37,1.437,z],size:[.46,.85,.381],reach:5.9,act:ring
  })
  ticks.push(dt=>{
    elapsed+=dt;time+=dt
    const swing=.674*Math.exp(-1.66*elapsed)*sin(11.321*elapsed)
    bell.rotation.z=host.still?0:swing+(.037+.119*host.rain)*sin(2.13*time)
    bell.rotation.y=host.still?0:.24*sin(2.575*time)
  })
  return loft
}
