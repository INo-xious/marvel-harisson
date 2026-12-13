import * as T from 'three'
import { clamp, random, type Pair } from '../geo'
import { Brush, P, rgb } from './mesh'
import { brass, cut, group, ink, leaf, light, stripe, stud, teal } from './easel-carving'
import type { Varnish } from './easel-ink'

const {sin,cos,PI}=Math

export function village(parent:T.Object3D,paint:Varnish) {
  const r=random(76292),b=new Brush(),tiles=new Brush(),fire=new Brush()
  function windowAt(x:number,y:number,z:number,w:number,h:number,diamond=false){
    const a=diamond?PI/4:0
    b.box(ink,x,y,z,w+.005,h+.004,.005,[0,0,a])
    fire.box('#ffbc54',x,y,z+.0029,w,h,.002,[0,0,a])
    b.box('#683830',x,y,z+.0045,w+.001,.002,.001,[0,0,a])
    b.box('#683830',x,y,z+.0045,.002,h+.001,.001,[0,0,a])
    if(!diamond)b.box(light,x,y-h*.61,z+.005,w+.009,.003,.003)
  }
  function gable(x:number,eaves:number,z:number,w:number,h:number) {
    cut(b,'#fabd78',z,.019,[[x-w,eaves],[x+w,eaves],[x,eaves+h]])
    b.box('#f4bb78',x,eaves-.052,z-.011,w*2,.104,.022)
    const trim:Pair[]=[[x-w-.007,eaves-.009],[x,eaves+h],[x+w+.007,eaves-.009]]
    stripe(b,ink,z+.002,trim,.012)
    stripe(tiles,'#fffadf',z+.008,trim,.009)
    for(const s of [-1,1])b.box('#734330',x+s*(w-.006),eaves-.051,z+.001,.005,.102,.006)
    b.box('#794731',x,eaves-.009,z+.001,2*w,.005,.006)
  }
  // The high house at the edge of the frame has a little glazed turret.
  b.box('#e0a063',.332,.012,.071,.066,.142,.049)
  b.box(ink,.332,.093,.079,.086,.042,.043)
  b.box('#e5ad69',.332,.098,.104,.077,.027,.012)
  for(const x of [.311,.331,.351])windowAt(x,.099,.109,.011,.017)
  cut(tiles,'#f0d8ca',.117,.044,[[.277,.111],[.301,.124],[.317,.154],[.329,.19],[.339,.146],[.354,.117],[.385,.111]])
  for(let j=0;j<4;j++) {
    const i=j*.0063
    tiles.box('#ccafa5',.332,.117+i,.118,.066-.0074*j,.0027,.004)
  }
  b.bar(brass,P(.329,.174,.119),P(.329,.214,.119),.002)
  b.rock(light,.329,.195,.119,.005)
  cut(b,'#dc5438',.12,.001,[[.329,.213],[.355,.207],[.344,.203],[.355,.199],[.329,.197]])
  // Split stone chimney, eaves, individual shingles and a copper ridge.
  b.box('#a05c48',.216,.113,.078,.024,.089,.02)
  b.box(ink,.216,.157,.078,.031,.009,.023)
  for(let j=0;j<3;j++)b.box('#efc68d',.213,.131+.009*j,.089,.015,.002,.003)
  b.box('#e89e5d',.231,-.011,.082,.177,.114,.048)
  b.box('#4d3734',.227,.039,.096,.211,.012,.036)
  cut(tiles,'#d1aaa2',.113,.02,[[.124,.044],[.167,.117],[.271,.117],[.321,.044]])
  for(let j=0;j<7;j++) {
    const y=.042+j*.01
    let x=.126+j*.006
    const end=.317-j*.006
    for(let i=0;i<13&&x<end;i++){
      const w=Math.min(end-x,r.range(.014,.024))
      tiles.box(rgb('#ffede2',r.range(.55,1.14)),x+w*.5,y,.117,w-.0005,.0098,.008,[.342,0,0])
      x+=w
    }
    tiles.box('#a38a7b',(end+.125+j*.006)/2,y-.004,.119,end-.124-j*.006,.001,.002)
  }
  b.box(brass,.219,.116,.119,.116,.004,.004)
  b.box('#4e322e',.229,.039,.122,.21,.005,.004)
  for(let i=0;i<6;i++)b.box('#805135',.157+i*.031,-.013,.107,.005,.101,.004)
  for(const x of [.173,.207,.304])windowAt(x,.016,.109,.016,.023)
  for(const x of [.174,.206,.303])windowAt(x,-.028,.109,.018,.022)
  gable(.264,.051,.131,.045,.068)
  for(const s of [-1,1]){
    stripe(b,'#7f422e',.134,[[.264+s*.039,.043],[.264+s*.008,.043],[.264+s*.035,.015]],.004)
    stripe(b,'#914736',.134,[[.264+s*.002,.11],[.264+s*.002,.087]],.0035)
    b.bar('#7a4b36',P(.264+s*.005,.097,.135),P(.264+s*.016,.085,.135),.002)
  }
  windowAt(.264,.068,.136,.017,.017,true)
  b.box(teal,.263,-.026,.134,.038,.065,.004)
  for(const x of [.255,.272])windowAt(x,-.012,.136,.01,.012)
  b.rock(brass,.274,-.035,.14,.0023)
  for(let j=0;j<5;j++)b.box('#bea47f',.264,-.057-j*.005,.138+j*.001,.049+.004*j,.004,.009)
  // A tiny third roof to catch a thrown colour on either side of the tower.
  gable(.37,.016,.122,.031,.031)
  windowAt(.37,-.011,.125,.022,.024)
  for(let i=0;i<9;i++){
    const x=.212+.013*i
    if(Math.abs(x-.264)<.022)continue
    b.bar('#eec683',P(x,-.087,.148),P(x,-.051,.148),.0033)
  }
  for(const s of [-1,1])b.box('#e3aa69',.264+s*.041,-.059,.149,.04,.004,.004)
  const roof=tiles.end(paint.pieces.roofs.mat,parent,'Glazed roofs',false)!
  const walls=b.end(paint.detail('roofs'),parent,'Cottage, gallery and turret',false)!
  fire.end(paint.flame,parent,'Lit windows',false)
  const smoke=group(parent,'Hearth steam',.216,.162,.104)
  // Tiny tapered ribbons curl from the chimney, each wound by a quarter turn.
  for(let j=0;j<4;j++){
    const d=j%2?1:-1
    b.limb(j%2?'#ffe9c7':'#fff7eb',[
      P(0,-.005,0),P(.003*d,.001,0),P(.004*d,.007,0),P(.002*d,.011,0),
      P(-.003*d,.013,0),P(-.007*d,.011,0),P(-.008*d,.007,0),P(-.006*d,.005,0),P(-.003*d,.006,0),
    ],[.0005,.0016,.0024,.0028,.0032,.0027,.002,.001,.0004],6)
    b.end(paint.fixed,smoke,'A curl of smoke',false)
  }
  return {roof,walls,smoke}
}

export const middle=-.043, span=.198
export const deck=(u:number)=>-.003-.071*u*u

export function arch(parent:T.Object3D,paint:Varnish) {
  const b=new Brush(),rails=new Brush(),lamps=new Brush()
  const wood='#68382e', edge='#c1804c'
  const at=(u:number,dy:number,z:number)=>P(middle+span*u,deck(u)+dy,z)
  const curve=(u:number,z:number)=>P(middle+span*u,-.102+.075*Math.sqrt(Math.max(0,1-u*u)),z)
  const count=32
  for(let i=0;i<count;i++){
    const t=i*2/count-1,u=t+2/count
    rails.face(at(t,.008,.157),at(u,.008,.157),at(u,.008,.119),at(t,.008,.119),'#efc6a9','#fff1ce')
    rails.face(curve(t,.155),curve(u,.155),at(u,.006,.155),at(t,.006,.155),'#997977','#f9ecda')
    b.face(curve(t,.154),curve(u,.154),curve(u,.124),curve(t,.124),ink,wood)
    rails.bar('#fff1de',at(t,.041,.156),at(u,.041,.156),.008,.009)
    rails.bar('#d6ded2',at(t,.018,.156),at(u,.018,.156),.003)
    rails.bar('#ffdeba',at(t,.006,.157),at(u,.006,.157),.006)
    b.bar('#723933',at(t,.002,.157),at(u,.002,.157),.0019)
    b.bar(i%2?edge:wood,at(t,.009,.157),at(t,.008,.12),.0015)
    b.bar(brass,curve(t,.156),curve(u,.156),.003)
    if(i%2===0)b.bar('#d49a56',at(t,-.007,.156),at(t+.02,-.007,.156),.0018)
  }
  for(let i=-12;i<=12;i++){
    const k=i/12
    const bold=i%4===0
    rails.bar('#fde3c9',at(k,0,.152),at(k,bold?.055:.04,.152),bold?.009:.0044,bold?.011:.006)
    rails.bar('#bea59c',at(k,.009,.121),at(k,.035,.121),.0033)
    if(i<12)rails.bar('#bea59c',at(k,.035,.121),at(k+1/12,.035,.121),.0045)
    if(bold){
      const {x,y}=at(k,.051,.153)
      b.box(ink,x,y,.154,.014,.004,.014)
      b.rock(brass,x,y+.005,.153,.004)
      if(Math.abs(i)===8){
        b.box(ink,x,y+.017,.152,.003,.037,.003)
        b.box(brass,x,y+.029,.154,.023,.004,.014)
        lamps.box('#ffcd67',x,y+.043,.154,.017,.024,.011)
        for(const s of [-1,1])b.box(ink,x+s*.009,y+.043,.161,.002,.025,.002)
        cut(b,teal,.163,.018,[[x-.018,y+.055],[x,y+.067],[x+.018,y+.055]])
        stud(b,light,x,y+.068,.163,.0028,8)
      }
    }
  }
  for(const s of [-1,1]){
    const x=middle+s*.192
    b.box('#694933',x,-.1,.143,.047,.028,.035)
    for(let j=0;j<4;j++){
      b.box(j%2?'#cea071':'#a68362',x,-.114+j*.008,.155,.043,.007,.021)
      b.box('#796655',x+s*(j%2?.007:-.006),-.114+j*.008,.166,.002,.008,.001)
    }
  }
  const arch=rails.end(paint.pieces.bridge.mat,parent,'Arc of the bridge',false)!
  const trim=b.end(paint.detail('bridge'),parent,'Lanterns and copper fastenings',false)!
  lamps.end(paint.flame,parent,'Bridge lantern glass',false)
  return [arch,trim]
}

export function launch(parent:T.Object3D,paint:Varnish,afloat=false) {
  const boat=group(parent,'A sailing boat',.092,-.179,.18)
  const b=new Brush(),sail=new Brush(),rig=afloat?new Brush():b,spar=afloat?new Brush():b
  // Bow and stern sweep upwards. Four courses form a clinker-built hull.
  for(let i=0;i<14;i++){
    const t=i/7-1,u=t+1/7
    const keel=(v:number,f:number)=>P(.083*v*(.72+.28*f),.007*v*v+.022*f,Math.sqrt(Math.max(0,1-v*v))*(.009+.012*f))
    for(let j=0;j<4;j++){
      const a=j/4,d=(j+1)/4
      const strake=['#743427','#9e3927','#ed7140','#ffd394'][j]
      b.face(keel(t,a),keel(u,a),keel(u,d),keel(t,d),strake)
      if(afloat){
        const far=(v:number,f:number)=>keel(v,f).multiply(P(1,1,-1))
        b.face(far(t,d),far(u,d),far(u,a),far(t,a),strake)
      }
    }
    b.bar('#613329',keel(t,1),keel(u,1),.003)
    if(afloat){
      const far=(v:number)=>keel(v,1).multiply(P(1,1,-1))
      b.bar('#613329',far(t),far(u),.003)
      b.face(keel(t,1),keel(u,1),far(u),far(t),i%2?'#b3774f':'#bf8054')
      b.bar('#e7ab65',keel(t,1),far(t),.0006)
    }else b.face(keel(t,1),keel(u,1),P(.083*u,.028,-.01),P(.083*t,.028,-.01),'#835036')
  }
  if(afloat){
    // The small relief is shallow at the back. Give the free boat a second
    // wale, a tiller and standing rigging, keeping the artist's coordinates.
    for(const s of [-1,1]){
      const foot=P(-.012,.023,.0202*s)
      spar.bar('#f6d291',foot,P(.003,.106,.005),.00086)
      b.rock(brass,foot.x,foot.y+.002,foot.z,.0024)
      b.bar('#ffc66e',P(-.055,.017,.014*s),P(.055,.017,.014*s),.0011)
    }
    b.box('#762e1c',-.078,.011,0,.009,.031,.002,[-.06,0,-.11])
    b.bar('#7a4527',P(-.081,.021,0),P(-.064,.021,0),.0041)
    b.bar(brass,P(-.08,.025,-.003),P(-.08,.025,.003),.003)
    b.bar('#cd844b',P(-.08,.027,0),P(-.048,.03,-.004),.0031)
    b.box('#523126',-.031,.024,0,.017,.005,.017)
    b.box('#924725',-.031,.027,0,.015,.002,.015)
    for(let j=0;j<4;j++)b.box('#d9a765',-.037+.004*j,.028,0,.0014,.0007,.013)
  }
  spar.bar(ink,P(.003,.017,.005),P(.003,.127,.003),.0035)
  rig.bar('#633d32',P(-.066,.033,.006),P(.004,.033,.006),.0028)
  for(const x of [-.046,-.026,-.006,.014,.034,.054]){
    if(!afloat)stud(b,'#472e2a',x,.014,.021,.0024)
    else{
      const v=x/.083,y=.007*v*v+.015,z=.0173*Math.sqrt(1-v*v)
      for(const s of [-1,1]){
        stud(b,brass,x*.914,y,z*s,.00221,8,.0026)
        stud(b,'#3a2632',x*.914,y,(z+.0012)*s,.00161,8,.0011)
      }
    }
  }
  // A bow in each cloth panel gives a white seam and a dark luff.
  const point=(f:number,v:number,s:number)=>{
    const w=s>0?.061:.071,h=s>0?.071:.086
    return P(.003+s*(.004+f*w*(1-v)),.035+v*h+f*.003*(1-v),.008+.013*sin(PI*f)*(1-v*v))
  }
  for(const s of [-1,1]){
    for(let j=0;j<9;j++){
      const a=j/9,d=(j+1)/9
      for(let i=0;i<10;i++){
        const v=i/10,w=(i+1)/10
        const c=rgb('#fff1da',(.92+.12*sin(PI*d))*(s<0?1.08:.81))
        sail.face(point(a,v,s),point(d,v,s),point(d,w,s),i===9?null:point(a,w,s),c)
        if(j===1||j===7)rig.bar('#d8ad72',point(a,v,s),point(a,w,s),.00072)
      }
      rig.bar(brass,point(a,0,s),point(d,0,s),.0013)
      rig.bar('#854734',point(1,a,s),point(1,d,s),.0013)
    }
  }
  const mark=group(boat,'The pennant',.003,.126,.009)
  const flag=new Brush()
  cut(flag,'#db492a',.001,.001,[[0,.003],[-.029,.002],[-.035,-.001],[-.03,-.007],[-.028,-.005],[0,-.01]])
  flag.bar(light,P(-.024,0,.002),P(0,-.002,.002),.0013)
  flag.end(paint.fixed,mark,'Flag',false)
  spar.rock(light,.003,.132,.009,.0036)
  spar.bar('#805533',P(.006,.115,.005),P(.076,.026,.003),.0012)
  const cloth=sail.end(paint.pieces.boat.mat,boat,'Linen sails',false)!
  const hull=b.end(paint.detail('boat'),boat,'Hull, luff and mast',false)!
  const wake=group(boat,'Rings behind the keel',0,0,-.008)
  if(afloat){
    const boom=rig.end(paint.fixed,boat,'Swinging boom and sail edging',false)!
    const mast=spar.end(paint.fixed,boat,'Mast and stays',false)!
    const hinge=group(boat,'Lowering the mast',.003,.022,.005)
    const rigging=group(hinge,'Rigging',-.003,-.022,-.005)
    rigging.add(cloth,mark,boom,mast)
    return {boat,cloth,hull,mark,wake,boom,hinge,mast}
  }
  for(const s of [-1,1]){
    for(let j=0;j<3;j++){
      const x=s*(.006+j*.021),y=-.0035*j
      b.face(P(x-.034,y,0),P(x-.018,y-.0015,0),P(x+.046,y,0),P(x+.018,y+.001,0),j===0?'#302939':'#ffda99')
    }
  }
  b.end(paint.fixed,wake,'Painted wake',false)
  return {boat,cloth,hull,mark,wake}
}

// One tiny passenger steps across the deck, white paw first.
export function moth(parent:T.Object3D,paint:Varnish) {
  const cat=group(parent,'Moth on the miniature bridge')
  cat.rotation.order='ZYX'
  const body=group(cat,'Fur',0,.018,0)
  const b=new Brush(),black='#221e2a'
  b.rock(black,0,0,0,.019,.008,.007,[0,0,-.03],1)
  const head=group(body,'Whiskers',.014,.009,0)
  b.end(paint.fixed,body,'Black back',false)
  b.rock(black,0,0,0,.0109,.0095,.0094,[0,0,.1],1)
  for(const s of [-1,1]){
    cut(b,black,.004,.004,[[s*.001,.004],[s*.009,.015],[s*.009,.004]])
    for(const side of [-1,1])stud(b,'#efc571',s*.004+.003,.001,side*.009,.0017,7,.0006)
  }
  b.box('#e78339',-.003,-.005,0,.013,.0019,.014)
  b.end(paint.fixed,head,'Ears and collar',false)
  const tail=group(body,'Tail',-.014,0,0)
  b.limb(black,[P(),P(-.008,.002,0),P(-.015,.01,0),P(-.016,.02,0),P(-.02,.025,0),P(-.025,.025,0)],[.0025,.0036,.0034,.003,.0022,.0018],6)
  b.end(paint.fixed,tail,'Tail tip',false)
  const legs=[-1,1,-1,1].map((s,i)=>{
    const leg=group(body,'Stepping',s*.011,0,i>1?.004:-.004)
    b.bar(black,P(),P(-.001*s,-.008,0),.004)
    b.bar(black,P(-.001*s,-.008,0),P(s*.002,-.016,0),.0035)
    b.rock(i===3?'#fff5de':black,s*.002+.001,-.016,0,.0032,.002,.002)
    b.end(paint.fixed,leg,'Paw',false)
    return leg
  })
  return {cat,body,head,tail,legs}
}

export function bird(parent:T.Object3D,paint:Varnish,id:number) {
  const gull=group(parent,'Gull in flight')
  gull.scale.setScalar(1-id*.21)
  const wings=[-1,1].map(s=>{
    const wing=group(gull,'Wing')
    const b=new Brush()
    cut(b,'#604251',.002,.001,[[0,-.001],[s*.004,.005],[s*.013,.006],[s*.021,.003],[s*.014,.003],[s*.009,.002],[s*.004,-.001],[0,-.003]])
    b.end(paint.fixed,wing,'Pinions',false)
    return wing
  })
  return {gull,wings}
}
