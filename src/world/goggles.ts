import {Brush,P,rgb} from './mesh'

const {PI,sin,cos}=Math
const gold='#ffc961',bronze='#ae5927',leather='#6e3325',enamel='#144453'
const front:[number,number,number]=[PI/2,0,0]

// These are the same two lenses on the rack, under the wren's feet and
// in the satchel. The wire above the nose is wide enough for both toes.
export function goggles(b:Brush){
 for(const s of [-1,1]){
  const x=s*.091
  b.pole(leather,x,0,-.012,.079,.064,18,front)
  b.ring(bronze,x,0,-.043,.074,undefined,18)
  b.pole(enamel,x,0,.022,.074,.027,18,front)
  b.ring(gold,x,0,.036,.069,undefined,18)
  b.ring(bronze,x,0,.023,.075,undefined,18)
  // Enamel tint sweeps from deep teal to the pale lower rim.
  for(let i=0;i<18;i++){
   const p=(j:number)=>P(x+.066*cos(j*PI/9),.066*sin(j*PI/9),.036)
   const a=p(i),d=p(i+1)
   b.face(a,d,P(x,0,.048),null,a.y>0?'#1b6186':rgb('#41f0d8',1.3),rgb('#33cddd',1.24))
  }
  b.bar('#dfffff',P(x-.032,.006,.045),P(x-.009,.035,.045),.005,.004,5)
  b.rock('#f2ffff',x-.028,.033,.045,.007)
  b.box(bronze,x*1.93,0,-.012,.024,.058,.059)
  b.pole(gold,x*1.93,0,.019,.011,.008,8,front)
  b.bar(gold,P(s*.06,.06,-.004),P(s*.046,.11,-.004),.006)
 }
 b.bar(gold,P(.046,.11,-.004),P(-.046,.11,-.004),.006)
 b.bar(leather,P(-.04,.019,-.009),P(.04,.019,-.009),.022,.022)
 b.ring(gold,0,.024,.011,.014)
 const strap=(i:number,y:number)=>P(.176*cos(i*PI/18),y-.018*sin(i*PI/18),-.029-.133*sin(i*PI/18))
 for(let i=0;i<18;i++){
  b.face(strap(i,-.02),strap(i,.02),strap(i+1,.02),strap(i+1,-.02),leather,'#a94e31')
  b.bar(bronze,strap(i,.019),strap(i+1,.019),.003)
 }
 b.box(gold,0,-.018,-.162,.042,.053,.011)
 b.box(leather,0,-.018,-.169,.027,.034,.006)
}
