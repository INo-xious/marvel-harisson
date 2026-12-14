import { portraitFrame } from './framing'
import { easelFrame } from './easel-frame'
import {clamp,smooth,walkY,mix,toWorld,isHouse,plans,type House,type Place,type Vec} from '../geo'
import type {Lens} from './valley'
import type {Activity} from '../play'
const {sin,cos,PI,atan2,hypot}=Math
const look=(eye:Vec,target:Vec,fov=57,day=0,mist=0):Lens=>({eye,target,fov,day,mist})
export const stops:Place[]=['forest','bridge','signpost','library','river','mill','observatory','post','outlook']
export const maximum=stops.length-1

export function angles({eye:a,target:b}:Lens){
 const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2]
 return [atan2(x,-z),atan2(y,hypot(x,z))] as const
}
export function point(eye:Vec,yaw:number,pitch:number):Vec{
 const c=cos(pitch)
 return [eye[0]+sin(yaw)*c,eye[1]+sin(pitch),eye[2]-cos(yaw)*c]
}
export function spin(from:number,to:number,t:number){return from+atan2(sin(to-from),cos(to-from))*t}
export function between(A:Lens,B:Lens,f:number):Lens{
 const eye=A.eye.map((a,i)=>mix(a,B.eye[i],f)) as Vec
 const [a,b]=angles(A),[c,d]=angles(B)
 return look(eye,point(eye,spin(a,c,f),mix(b,d,f)),mix(A.fov,B.fov,f),mix(A.day,B.day,f),mix(A.mist,B.mist,f))
}
export function activityView(id:Activity,place:Place,current:Lens,inHouse?:House,skyTilt=0,azimuth=0){
 const n=portraitFrame(),day=current.day
 if(id==='paint'){
  const {eye,target,fov}=easelFrame(innerWidth,innerHeight)
  return localLens('cottage',eye,target,fov,day)
 }
 if(id==='fish'){
  if(place==='lake')return look([24.72,2.04,-8.94],[24.73,.28,-13.4],n?64:52,day)
  return look([3.48,2.81,.38],[8.35,.46,.25],n?59:49,day)
 }
 if(id==='garden'){
  // This view belongs to the three pots on the exterior sill.
  const aspect=innerWidth/innerHeight
  // The swallowtail pulls up just before its legs reach the copper leaf.
  // Reserve that sweep on wide displays even before the first harvest so
  // a newly occupied perch never shifts the camera under a visitor's hand.
  const eye=[3.16,1.67,2.61],at=[3.01,.675+.092*smooth(1.14,1.338,aspect),.31]
  const width=3.85,dist=hypot(eye[1]-at[1],eye[2]-at[2])
  const fov=2*Math.atan(Math.max(1.452,width/(2*aspect))/dist)*180/PI
  return localLens('library',eye,at,fov,day)
 }
 if(id==='wheel'){
  const aspect=innerWidth/innerHeight
  const size=Math.max(2.856,2.106/aspect,innerHeight<464?3.487:0)
  return localLens('mill',[-3.68,1.959,5.47],[-3.68,1.206,1.43],Math.atan(size/4.04)*360/PI,day)
 }
 if(id==='mill'&&inHouse==='mill')return localLens('mill',n?[-2.07,1.92,-2.19]:[-2.11,1.75,-2.75],[-1.92,1.33,-4.36],n?63:50,day)
 if(id==='arm'&&inHouse==='mill'){
  const aspect=innerWidth/innerHeight
  const fov=Math.max(innerHeight<504?57:49,2*Math.atan(.46/aspect)*180/PI)
  return localLens('mill',[3.236,2.467,-3.148],[1.623,1.466,-4.614],fov,day)
 }
 if(id==='sky'){
  const target=plans.observatory.inside!.anchors.Telescope
  const first=localLens('observatory',n?[-.86,1.8,-1.88]:[-1.12,1.82,-2.6],target,n?79:54,day)
  const top=look([1.89,18.72,-33.38],[1.89+sin(azimuth)*6.2,22.82,-33.38-cos(azimuth)*6.2],n?76:64,day)
  if(skyTilt===0)return first
  if(skyTilt>=.59)return {...top,fov:top.fov+14*(1-smooth(.615,.983,skyTilt))}
  // Approach the ocular through the air in front of the brass support. Align
  // with the raised barrel as the field stop closes over the eye.
  const shoulder=localLens('observatory',[-2.98,1.11,-3.77],[-2.44,1.28,-4.721],n?71:52,day)
  const ocular=localLens('observatory',[-2.694,1.008,-4.747],[-1.59,1.742,-4.747],n?62:49,day)
  if(skyTilt<.28)return between(first,shoulder,smooth(0,.28,skyTilt))
  return between(shoulder,ocular,smooth(.28,.555,skyTilt))
 }
 if(id==='shrine')return localLens('shrine',n?[0,2.10,4.12]:[-.42,2.02,3.32],[0,1.52,-.43],n?73:55,day)
 if(id==='tree'&&inHouse==='tree')return localLens('tree',n?[.16,1.435,-2.27]:[.24,1.384,-2.57],[.07,1.27,-3.93],n?64:43,day)
 if(id==='tree'&&!inHouse)return localLens('tree',n?[0,1.69,4.31]:[-1.24,1.74,4.34],n?[0,.78,-.3]:[1.45,.99,-.22],n?75:56,day)
 if(id==='tea'){
  // Keep the near rim of the tray in frame, even on a very tall phone.
  const fov=2*Math.atan(Math.max(.488,.376*innerHeight/innerWidth))*180/PI
  return n?localLens('tea',[.71,1.87,-.471],[.624,.825,-1.616],fov,day)
    :localLens('tea',[.75,1.29,-.55],[.63,.75,-1.6],Math.max(56,2*Math.atan(.695*innerHeight/innerWidth)*180/PI),day)
 }
 if(id==='cat'&&inHouse==='cottage')return localLens(inHouse,[-.47,1.28,-2.47],n?[-1.08,.18,-3.65]:[-.77,.29,-3.76],n?54:46,day)
 if(id==='cat'&&!inHouse)return n?look([1.08,2.65,2.46],[2.78,1.59,.49],52,day):look([1.1,2.72,2.28],[3.19,1.8,.94],45,day)
 return current
}
export type Rest='river'|'observatory'|'tea'|'lake'|'bridge'
/** Stand just inside the curved brass rail. Negative travel looks left past
 * the cottage. To the west the library's glasshouse comes first. Wide
 * views go a little farther around the rail to include the mill. */
export function balcony(arc:number,day:number,tilt=0){
 const [cx,cy,cz]=toWorld('observatory',[0,0,-3.86])
 const n=portraitFrame()
 if(n&&arc>0)arc*=.704
 const turn=Math.abs(arc)
 const angle=-.078-arc*(arc>0?1.14:.592)
 const radius=3.843+.203*turn
 const eye:Vec=[cx+sin(angle)*radius,cy+6.308+.229*turn,cz+cos(angle)*radius]
 const end=arc>0?[-16.2,4.37,-20.21]:[13.06,4.1,-10.78]
 const aim:Vec=[mix(.02,end[0],turn),mix(3.09,end[1],turn),mix(-2.3,end[2],turn)]
 const frame=look(eye,aim,n?51+turn*3:36+turn*7,day)
 if(tilt){
  const [yaw,pitch]=angles(frame)
  frame.target=point(eye,yaw,pitch+tilt)
 }
 return frame
}
export function vista(spot:Rest,day:number){
 const n=portraitFrame()
 switch(spot){
  case 'bridge':return look([3.39,3.01,.58],[8.16,-.12,.56],n?87:47,day)
  case 'river':return look([-19.19,2.29,-4.48],n?[-24.38,1.22,-1.49]:[-24.38,1.4,-.85],n?66:57,day)
  case 'observatory':return balcony(0,day)
  case 'tea':return localLens('tea',[.38,1.53,-.21],[-1.75,.25,7.02],n?71:55,day)
  case 'lake':return look([24.09,1.49,-8.1],[24.63,.37,-14.3],n?68:59,day)
 }
}
export function localLens(id:House,eye:number[],goal:number[],fov:number,day:number){
 return look(toWorld(id,eye),toWorld(id,goal),fov,day)
}
export type Side='middle'|'left'|'right'|'exit'
export function roomLens(id:House,side:Side,day:number){
 const g=plans[id].inside!,n=portraitFrame()
 const eye=side==='exit'?g.exitEye:g.eye
 let aim=side==='exit'?g.exitFocus:side==='middle'?g.focus:g[side]
 if(n&&id==='post'&&side==='middle')aim=[-.15,1.16,-3.34]
 if(id==='library'&&side==='left'){
  return localLens(id,[eye[0],n?1.824:1.699,eye[2]],n?[-2.61,1.203,-2.057]:aim,n?73:52,day)
 }
 if(id==='cottage'&&!n&&side==='middle'){
  aim=innerHeight<540?[-1.43,.188,-4.81]:[-.61,.83,-4.97]
 }
 if(id==='cottage'&&side==='left'){
  if(n)aim=[-1.776,innerHeight<681?.384:.698,-4.76]
  else if(innerHeight<540)aim=[-2.11,.196,-4.57]
 }
 return localLens(id,eye,aim,n?73:side==='middle'?58:52,day)
}
export function postcard(id:Place):Lens{
 const n=portraitFrame()
 const include=(minimum:number,half:number)=>clamp(360/PI*Math.atan(half*innerHeight/innerWidth),minimum,99)
 switch(id){
  case 'forest':return look(n?[1.29,2.71,20.95]:[1.18,2.64,21.43],n?[1.06,2.996,6.7]:[-2.04,2.57,6.44],n?65:55,0,.83)
  case 'bridge':return look(n?[2.02,3.12,9.31]:[3.97,3.65,10.22],n?[1.8,.66,-4.6]:[1.13,2.21,-1.95],n?66:51,.043,.065)
  case 'signpost':return look(n?[.57,2.47,-5.28]:[.53,2.45,-5.38],n?[-2.27,2.47,-8.65]:[-3.67,2.31,-8.63],n?71:58,.12)
  case 'cottage':return look(n?[2.74,2.65,-5.57]:[2.58,2.68,-5.36],n?[6.02,3.79,-10.88]:[4.55,3.98,-10.58],n?82:73,.17)
  case 'library':return look(n?[-5.19,3.16,-4.74]:[-5.41,3.45,-5.05],n?[-7.02,3.28,-12.45]:[-9.32,3.93,-12.68],n?include(78,.417):60,.202)
  case 'river':return look(n?[-15.43,3.06,-6.22]:[-15.56,3.09,-5.63],n?[-19.70,1.85,-4.37]:[-19.97,1.69,-3.48],n?include(72,.336):54,.295)
  case 'mill':return look(n?[-17.45,5.02,-11.75]:[-17.13,4.84,-12.25],n?[-19.97,5.12,-23.14]:[-19.62,5.14,-23.33],n?75:55,.436)
  case 'observatory':return look(n?[-4.34,6.5,-21.13]:[-5.56,6.39,-21.53],n?[1.02,9.96,-30.95]:[.12,10.98,-31.25],n?80:60,.641)
  case 'post':return look(n?[12.16,3.75,-3.78]:[12.48,3.68,-3.85],n?[15.46,4.79,-10.85]:[15.02,4.94,-10.81],n?89:71,.853)
  case 'tea':return look(n?[20.58,2.65,-17.42]:[19.84,2.77,-17.5],n?[25.49,3.1,-21.11]:[24.63,3.08,-20.59],n?77:61,.41)
  case 'shrine':return look([-26.64,5.08,-22.48],[-28.59,5.01,-28.2],n?79:58,.576)
  case 'tree':return look(n?[-16.61,6.52,-30.33]:[-16.45,6.38,-31.21],n?[-14.86,7.62,-36.54]:[-14.28,6.88,-36.19],n?76:68,.58)
  case 'lake':return look([24.12,2.24,-7.45],n?[25.12,.91,-14.44]:[25.51,1.43,-14.44],n?64:56,.42)
  case 'outlook':return look(n?[4.36,3.59,10.14]:[7.81,4.27,10.72],n?[1.44,3.07,-2.71]:[.23,3.06,-3.88],n?68:54,1)
 }
}
// A tour position is a named viewpoint. The valley between successive
// points is explored on foot. The tour never flies over the roofs.
export function journey(pos:number):Lens{
 return postcard(stops[clamp(Math.round(pos),0,maximum)])
}

export function chessLens(day:number){
 const [x,y,z]=plans.library.inside!.pivots.ChessBoard
 const yaw=.217,aspect=innerWidth/innerHeight
 const offset=(v:number,h:number)=>[x+sin(yaw)*v,y+h,z+cos(yaw)*v]
 const fov=2*Math.atan(Math.max(.566,.558/aspect)/1.766)*180/PI
 return localLens('library',offset(.732,1.953),offset(.044,.062),fov,day)
}

// Follow the arc of the table edge as the view lifts above the pieces.
// The look point moves onto the wood first. On a return both endpoints
// are exact, including a visitor's own choice of azimuth in the room.
export function overBoard(from:Lens,day:number,u:number){
 const to=chessLens(day)
 if(u>=1)return to
 if(u<=0)return {...from,day}
 const f=smooth(0,1,u),rise=sin(PI*f)
 const eye=from.eye.map((v,i)=>mix(v,to.eye[i],f)) as Vec
 const a=plans.library.inside!.pivots.ChessBoard
 const arc=toWorld('library',[a[0]+.16,a[1],a[2]+.78])
 eye[0]+=rise*(arc[0]-to.target[0])*.56
 eye[1]+=rise*.19
 eye[2]+=rise*(arc[2]-to.target[2])*.56
 const target=from.target.map((v,i)=>mix(v,to.target[i],smooth(0,.79,u))) as Vec
 return look(eye,target,mix(from.fov,to.fov,f)+rise*3,day)
}
