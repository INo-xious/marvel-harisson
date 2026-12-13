import type {Group} from 'three'
import type {HouseHost} from '../living/contracts'
import {P,rgb} from '../world/mesh'
import {brass,cedar,cream,dark,gilt,green,group,maple,teal,Timber,walnut} from './timber'
import {photoView} from './photo'

const {sin,cos,PI}=Math
const height=.039+27*.173,deck='The willow lookout',pin=.39
const cx=.922,cz=2.688,az=.573

// Folding plate camera. The silk bellows taper from a frosted glass
// screen at the back to a hooded brass lens facing down the valley.
function tripod(b:Timber){
 b.at(cx,0,cz,az,()=>{
  for(let i=0;i<3;i++){
   const a=i*PI*2/3+.367
   const point=(h:number,s=0)=>{
    const r=.421-.312*h
    return P(r*sin(a)+s*cos(a),h,r*cos(a)-s*sin(a))
   }
   b.bar(walnut,point(.05),point(.818),.052,.053)
   for(const s of [-1,1])b.bar(maple,point(.419,.035*s),point(1.077,.035*s),.036,.03)
   b.bar(brass,point(.001),point(.09),.041,.041,8)
   for(const y of [.475,.77,1.004])b.bar(brass,point(y),point(y+.042),.059,.057,8)
   b.bar(brass,point(.61),P(0,.549,0),.012,.011,7)
  }
  b.pole(walnut,0,1.074,0,.171,.067,12)
  b.pole(brass,0,1.133,0,.111,.067,12)
  b.pole(gilt,0,1.17,0,.149,.023,12)
  b.box(cedar,0,1.213,0,.43,.066,.55)
  for(const s of [-1,1]){
   b.box(brass,.203*s,1.213,0,.02,.064,.51)
   b.box(brass,.187*s,1.393,.185,.027,.328,.043)
   b.bar(brass,P(.182*s,1.441,.165),P(.214*s,1.242,-.086),.022)
  }
  for(let j=0;j<15;j++){
   const r=j%2?.022:0,k=j/14
   b.box(j%2?'#7e3530':'#492128',0,1.421,-.141+.022*j,.378-.099*k+r,.309-.095*k+r,.026)
  }
  b.box(walnut,0,1.407,-.181,.498,.406,.077)
  b.box(brass,0,1.41,-.222,.443,.349,.018)
  b.box(dark,0,1.411,-.236,.387,.296,.019)
  b.box('#496369',0,1.415,-.249,.35,.25,.014)
  b.box(cedar,0,1.421,.19,.356,.313,.05)
  for(const s of [-1,1]){
   b.box(cedar,0,1.41+.186*s,-.186,.512,.042,.121)
   for(const v of [-1,1])b.stud(gilt,.219*s,1.413+.16*v,-.249,.014)
  }
  b.stud(brass,0,1.421,.232,.136,.048,16)
  b.stud(dark,0,1.421,.302,.101,.131,16)
  b.stud(gilt,0,1.421,.372,.128,.052,16)
  b.stud(green,0,1.421,.399,.101,.011,16)
  b.stud(teal,.024,1.464,.407,.036)
  b.box(brass,-.146,1.637,-.146,.1,.074,.123)
  b.stud(dark,-.146,1.636,-.216,.028)
  b.pole(brass,.163,1.648,-.172,.024,.104)
  b.pole('#b73628',.163,1.703,-.172,.037,.041)
  b.box(green,.043,1.616,-.216,.117,.082,.073)
  b.star(gilt,.043,1.616,-.255,.037)
 })
}

function gallery(b:Timber){
 // Timber cantilevers and alternating pegs. The outer ends of the boards
 // shorten to meet the two chamfers at the front of the deck.
 for(const s of [-1,1]){
  b.box(walnut,1.345*s,-.162,1.188,.172,.198,4.327)
  b.bar(walnut,P(1.345*s,-1.55,-.414),P(1.345*s,-.208,2.417),.172)
  b.bar(cedar,P(1.345*s,-1.279,-.326),P(1.345*s,-.236,1.422),.072)
  b.stud(brass,1.345*s,-.166,3.355,.046)
 }
 for(let i=0;i<17;i++){
  const z=-.69+i*.243,r=Math.min(1.899,4.616-z)
  b.box(rgb(i%2?cedar:'#ad603a',.96+.082*cos(4.23*i)),0,-.056,z,2*r,.109,.242)
  for(const s of [-1,1])b.pole(walnut,s*1.344,.002,z,.014,.007,6)
 }
 const post=(x:number,z:number,h:number)=>{
  b.box(walnut,x,h/2,z,.119,h,.119)
  for(const y of [.141,.693,h-.107])b.box(brass,x,y,z,.139,.037,.139)
  b.box(cedar,x,h,z,.148,.073,.148)
  b.rock(gilt,x,h+.05,z,.085,.123,.085)
 }
 const rail=(x:number,z:number,u:number,v:number,n:number)=>{
  for(const y of [-.076,.19,.701,.807])b.bar(y===.807?maple:y===.701?brass:walnut,P(x,y,z),P(u,y,v),.102,y===.701?.026:.076)
  for(let i=1;i<n;i++){
   const t=i/n,X=x+(u-x)*t,Z=z+(v-z)*t
   if(n>=7&&i===Math.floor(n/2))post(X,Z,.938)
   else b.pole(i%2?cedar:walnut,X,.421,Z,.034,.76,6)
  }
 }
 for(const s of [-1,1]){
  const x=1.822*s
  rail(x,-.692,x,2.764,12)
  rail(x,2.764,s*1.404,3.135,2)
  post(x,2.764,.962)
  post(s*1.404,3.135,1.02)
  // A trail of blossom dipping under the rail.
  for(let j=0;j<19;j++){
   const h=.782-.073*j
   const at=P(s*(1.874+.085*cos(j*.69)),h,2.55+.068*sin(j*.91))
   const end=at.clone().add(P(j%2?.069:-.069,-.144,.123*cos(.74*j)))
   b.leaf(j%3?'#6c9b48':'#aec259',at,end,.073)
   if(j%3===2)b.rock(j%2?cream:'#fca764',at.x,at.y,at.z,.049,.067,.06)
  }
 }
 rail(-1.404,3.135,1.404,3.135,9)
 b.pot(-1.427,0,2.551,.213,teal)
 b.pot(-1.55,0,2.2,.157,cedar)
 b.pot(1.464,0,.452,.17,green)
 b.at(pin,0,.046,.149,()=>{
  const door=(c:string,r:number,z:number)=>{
   b.box(c,0,.62,z,2*r,1.25,.105)
   for(let j=0;j<12;j++){
    const a=j*PI/12,A=a+PI/12
    b.face(P(0,1.24,z+.052),P(r*cos(a),1.24+r*sin(a),z+.052),P(r*cos(A),1.24+r*sin(A),z+.052),null,c)
   }
  }
  b.box(walnut,0,.597,-.276,1.31,1.195,.659)
  door(walnut,.662,-.053);door(teal,.544,.01)
  b.vault(cedar,0,1.236,0,.62,.132,.21,0,PI,13)
  b.vault(brass,0,1.236,.083,.521,.027,.032,0,PI,13)
  for(const s of [-1,1]){
   b.box(cedar,s*.605,.617,0,.144,1.235,.204)
   b.box(brass,s*.603,.986,.013,.169,.036,.217)
   b.box(brass,0,.696+.456*s,.073,1.096,.027,.019)
  }
  b.star(gilt,0,1.19,.078,.134)
  b.stud(brass,-.354,.755,.095,.056,.093)
 })
 tripod(b)
}

export function willowDeck(host:HouseHost){
 const tree=host.world.structures.outside.get('tree')
 if(!tree||tree.getObjectByName(deck))return
 const root=group(deck,tree,[0,height,0])
 const b=new Timber()
 gallery(b)
 b.done(host,root,'Brass plate camera and willow rails','HOUSE')
}

export function lookout(host:HouseHost){
 const loft=group('Crown of the tree')
 willowDeck(host)
 const tree=host.world.structures.outside.get('tree')
 // Share the fixed exterior, including the deck. Keep the ground-floor
 // interior off while standing among the live branches.
 if(tree){
  const outside=group('Boughs',loft,[0,-height,0])
  for(const part of tree.children)outside.add(part.clone())
 }
 host.floor('crown',{
  house:'tree',title:'The willow lookout',height,group:loft,
  rainCover:[-1.65,-.7,1.65,.89],
  spawn:{eye:[.372,1.526,.819],target:[innerWidth<innerHeight?.987:.236,1.045,3.201],fov:70},
  exit:{eye:[.435,1.482,1.66],target:[pin,1.194,.13]},
  areas:[[-1.563,.347,1.554,2.461],[-1.296,2.296,1.296,2.877]]
 })
 host.block('crown',[cx-.331,cz-.378,cx+.318,cz+.393])
 host.block('crown',[-1.795,2.04,-1.224,2.765])
 host.block('crown',[1.262,.158,1.744,.641])
 host.prop({floor:'tree',id:'room-crown',label:'Climb the stairs',center:[1.741,.956,-2.497],size:[1.237,1.923,2.217],pin:[1.576,1.268,-3.187],act:()=>host.go('crown')})
 host.prop({floor:'crown',id:'room-down-crown',label:'Go down the stairs',center:[pin,1,.072],size:[1.401,1.999,.416],act:()=>host.go('down')})
 host.prop({floor:'crown',id:'plate-camera',label:'Use the camera',center:[cx,.959,cz],size:[.964,1.773,.88],pin:[cx,1.377,cz],act:()=>photoView(host,[cx+.521*sin(az),1.42,cz+.521*cos(az)])})
}
