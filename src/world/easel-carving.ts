import * as T from 'three'
import { random, type Pair } from '../geo'
import { Brush, P, rgb, type Paint } from './mesh'
import type { Varnish } from './easel-ink'
import { lean, seat } from './easel-frame'

export const brass='#d99b51', light='#ffe29b', ink='#332337', bark='#734432', teal='#134a4b'
const {sin,cos,PI}=Math

// A stack of cut silhouettes with solid edges. The bevel of each strip
// catches the same light as its neighbour, including along interior corners.
export function cut(b:Brush,c:Paint,z:number,depth:number,outline:Pair[]){
  const points=outline.map(([x,y])=>new T.Vector2(x,y))
  const side=rgb(c,.56),face=rgb(c)
  for(const [i,j,k] of T.ShapeUtils.triangulateShape(points,[]))
    b.face(P(...outline[i],z),P(...outline[j],z),P(...outline[k],z),null,face)
  if(!depth)return
  for(let i=0;i<outline.length;i++){
    const p=outline[i],q=outline[(i+1)%outline.length]
    b.face(P(...p,z-depth),P(...q,z-depth),P(...q,z),P(...p,z),side,c)
  }
}

export function stripe(b:Brush,c:Paint,z:number,path:Pair[],width:number){
  for(let i=1;i<path.length;i++)b.bar(c,P(...path[i-1],z),P(...path[i],z),width,width)
}

export function leaf(b:Brush,c:Paint,x:number,y:number,z:number,dx:number,dy:number,size:number,puff=.001){
  const l=Math.hypot(dx,dy),u=-dy*size/l,v=dx*size/l
  const a=P(x,y,z),d=P(x+dx,y+dy,z)
  const center=P(x+dx*.53,y+dy*.53,z+puff)
  const c1=rgb(c,1.15),c2=rgb(c,.69)
  for(const sign of [-1,1]){
    const p=P(x+dx*.34+sign*u,y+dy*.34+sign*v,z)
    const q=P(x+dx*.70+sign*u*.69,y+dy*.70+sign*v*.69,z)
    const col=sign===1?c1:c2
    b.face(a,p,center,null,col)
    b.face(p,q,center,null,col)
    b.face(q,d,center,null,col)
  }
}

export function stud(b:Brush,c:Paint,x:number,y:number,z:number,r:number,n=14,d=.003){
  b.pole(c,x,y,z,r,d,n,[PI*.5,0,0])
}
export function rim(b:Brush,c:Paint,x:number,y:number,z:number,r:number,k:number,n=28){
  let a=P(x+r,y,z)
  for(let i=1;i<=n;i++){
    const rad=2*PI*i/n
    const p=P(x+r*cos(rad),y+r*sin(rad),z)
    b.bar(c,a,p,k,k)
    a=p
  }
}
export function group(parent:T.Object3D,name:string,x=0,y=0,z=0) {
  const o=new T.Group()
  o.position.set(x,y,z)
  o.name=name
  parent.add(o)
  return o
}
export function surround(parent:T.Object3D,mat:Varnish) {
  const wood=new Brush(),trim=new Brush(),r=random(491)
  const w=.393,h=.25
  // Stepped walnut, a blue-black shadow inside the reveal and two lines of
  // rubbed brass. The back plate meets the original angled mat on the desk.
  for(const i of [-1,1]){
    for(const [c,a,d,z] of [
      ['#532a23',.024,.062,.079],['#ad5b31',.031,.038,.149],['#683629',.025,.026,.157],
      ['#321d22',.004,.027,.144],[teal,.018,.03,.164],['#23726a',.022,.018,.165],
    ] as const){
      const b=c===teal||c==='#23726a'?trim:wood
      const depth=z<.1?.145:.013
      b.box(c,i*(w+a),0,z,d,2*(h+a)+d,depth)
      b.box(c,0,i*(h+a),z,2*(w+a)-d,d,depth)
    }
    for(const [a,t] of [[-.004,.0035],[.012,.001],[.036,.0032]]){
      trim.box(brass,(w+a)*i,0,.172,t,(h+a)*2+t,.0027)
      trim.box(brass,0,(h+a)*i,.172,(w+a)*2,t,.0027)
    }
    for(let j=-10;j<=10;j++){
      const x=.03*j
      if(j%2===0)stud(trim,'#a47a45',x,i*(h+.023),.174,.00162,6,.0015)
      else{
        leaf(trim,brass,x-.011,i*(h+.023),.172,.020,.004*i,.002)
        leaf(trim,'#d68940',x-.006,i*(h+.022),.172,.013,-.005*i,.0018)
      }
    }
    for(let j=-5;j<=5;j++){
      const y=j*.028
      leaf(trim,'#dda757',i*(w+.023),y-.011,.173,.005*i,.022,.003)
      leaf(trim,brass,i*(w+.022),y-.01,.173,-.004*i,.015,.0021)
    }
    for(const s of [-1,1]){
      const x=i*(w+.022), y=s*(h+.022)
      trim.box(brass,x,y,.174,.022,.022,.004,[0,0,PI/4])
      trim.box(teal,x,y,.177,.016,.016,.004,[0,0,PI/4])
      trim.rock(light,x,y,.179,.0048,.0048,.0025)
      for(const [a,b] of [[1,0],[0,1]]){
        const X=x-i*a*.018,Y=y-s*b*.018
        leaf(trim,brass,X,Y,.174,-.031*i*a,-.031*s*b,.003)
        leaf(trim,'#c88339',X,Y,.172,-.039*i*a-.005*i*b,-.039*s*b-.005*s*a,.002)
        stud(trim,light,X-.042*i*a,Y-.042*s*b,.174,.002,7)
      }
      for(let j=0;j<5;j++){
        const a=r.range(.043,.062)
        wood.box('#4f2b22',(w+a*.72)*i,s*(h-.071*j),.15,.0016,.048,.002)
      }
    }
  }
  wood.end(mat.fixed,parent,'Rebated walnut frame',false)
  trim.end(mat.gilt,parent,'Brass willow leaves on lacquer',false)

  // The metal jaws on the top rail grip the new, much deeper backing.
  wood.box(bark,0,.347,.081,.117,.05,.041)
  wood.box(teal,0,.347,.109,.127,.057,.021)
  for(const s of [-1,1]){
    trim.box(brass,0,.347+s*.021,.121,.119,.0025,.003)
    trim.box(brass,.059*s,.347,.121,.0035,.041,.003)
    stud(trim,light,.048*s,.347,.123,.0055,8)
    leaf(trim,brass,.006*s,.347,.124,.031*s,.006,.004)
    leaf(trim,brass,.011*s,.347,.124,.018*s,-.008,.004)
  }
  stud(trim,'#cb783a',0,.347,.124,.011,17,.01)
  stud(trim,light,0,.347,.132,.008,17,.004)
  trim.box(bark,0,.347,.135,.011,.0017,.001,[0,0,.64])
  wood.end(mat.fixed,parent,'Easel jaws',false)
  trim.end(mat.gilt,parent,'Brass thumbscrew',false)

  // Close the little tin of spare pans on the table. Its lid keeps the
  // original six rectangles from looking like a second playable palette.
  const box=group(parent,'Spare paints')
  const axis=P(1,0,0)
  box.position.set(1.791,.88,-4.61).sub(P(...seat)).applyAxisAngle(axis,-lean)
  box.quaternion.setFromAxisAngle(axis,-lean).multiply(new T.Quaternion().setFromAxisAngle(P(0,1,0),-.166))
  wood.box('#613a2e',0,-.007,0,.677,.037,.25)
  wood.box('#194047',0,.011,0,.67,.023,.242)
  wood.box('#236060',0,.023,0,.657,.003,.231)
  for(const s of [-1,1]){
    trim.box(brass,.317*s,.025,0,.003,.001,.194)
    trim.box(brass,0,.025,.097*s,.636,.001,.003)
    for(const v of [-1,1])trim.rock(light,.318*s,.025,.097*v,.005,.002,.005)
    trim.box(brass,.191*s,.007,.126,.038,.025,.003)
    trim.box(light,.191*s,.013,.13,.041,.004,.004)
  }
  for(let i=0;i<12;i++){
    const x=-.089+.016*i
    const s=i%2?1:-1
    trim.bar(brass,P(x,.026,.003),P(x+.028,.026,s*.032),.004)
  }
  trim.box(brass,0,.026,0,.226,.001,.003)
  wood.end(mat.fixed,box,'Enamelled lid',false)
  trim.end(mat.gilt,box,'Clasps',false)
}
