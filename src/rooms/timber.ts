import { Group, Vector3 } from 'three'
import { TAU, random, type Vec } from '../geo'
import { Brush, P, rgb, type Paint } from '../world/mesh'
import type { HouseHost } from '../living/contracts'

// Like the house exports, everything is drawn at hand scale, with +z
// facing the player. Furniture is turned once, in its own local frame.
export const walnut='#52312e', dark='#36212a', cedar='#92472e', maple='#ba6a3d',
  brass='#d29641', gilt='#ffcd64', parchment='#f3dca3', cream='#ffedc6',
  teal='#337570', green='#1e4748', berry='#bf503b', rose='#e77a48'

export const quarter = Math.PI/2
const {sin,cos}=Math

export function group(name:string,parent?:Group, at:Vec=[0,0,0], yaw=0) {
  const node=new Group()
  node.name=name
  node.position.set(...at)
  node.rotation.y=yaw
  parent?.add(node)
  return node
}

export class Timber extends Brush {
  // A run of fittings, boards or leaves shares one draw even on a rotated wall.
  at(x:number,y:number,z:number,yaw:number,draw:()=>void){
    const i=this.pos.length
    draw()
    const c=cos(yaw),s=sin(yaw)
    for(let k=i;k<this.pos.length;k+=3) {
      const u=this.pos[k],w=this.pos[k+2],nx=this.nor[k],nz=this.nor[k+2]
      this.pos[k]=x+u*c+w*s
      this.pos[k+1]+=y
      this.pos[k+2]=z+w*c-u*s
      this.nor[k]=nx*c+nz*s
      this.nor[k+2]=nz*c-nx*s
    }
  }

  stud(c:Paint,x:number,y:number,z:number,r:number,d=.018,N=8) {
    this.pole(c,x,y,z,r,d,N,[quarter,0,0])
  }

  // The four-point stamps on the wardrobe, the score and the raised keys.
  star(c:Paint,x:number,y:number,z:number,w:number,h=w) {
    const mid=P(x,y,z+.005)
    for(let j=0;j<8;j++){
      const point=(i:number)=>P(x+cos(i*TAU/8)*w*(i%2?.255:1),y+sin(i*TAU/8)*h*(i%2?.255:1),z)
      this.face(point(j),point(j+1),mid,null,c,j%2?rgb(c,1.3):c)
    }
  }

  vault(c:Paint,x:number,y:number,z:number,r:number,thickness:number,d:number,a=0,b=TAU,n=24){
    for(let j=0;j<n;j++){
      const t=a+(b-a)*(j+.5)/n
      this.box(c,x+r*cos(t),y+r*sin(t),z,thickness,(2*r+thickness)*Math.tan((b-a)/(2*n)),d,[0,0,t])
    }
  }

  // One broad plane and two highlights instead of a spray of billboards.
  leaf(c:Paint,base:Vector3,tip:Vector3,w:number) {
    const mid=base.clone().lerp(tip,.54)
    const edge=tip.clone().sub(base).cross(P(.15,.25,1)).normalize().multiplyScalar(w)
    const ridge=mid.clone().add(P(0,.21*w,w*.4))
    this.face(base,mid.clone().add(edge),tip,ridge,c,rgb(c,1.14))
    this.face(base,ridge,tip,mid.clone().sub(edge),rgb(c,.77),rgb(c,1.2))
  }

  pot(x:number,y:number,z:number,r:number,c:Paint=teal){
    this.pole(rgb(c,.72),x,y+.57*r,z,r*.81,r*1.14,9)
    this.pole(c,x,y+.95*r,z,r,.77*r,9)
    this.pole(brass,x,y+1.29*r,z,r*1.03,.113*r,9)
    this.pole(cedar,x,y+1.36*r,z,.92*r,.09*r,9)
    for(let j=0;j<14;j++){
      const a=2.39*j
      this.leaf(['#538335','#669445','#b0c749','#317359'][j%4],P(x,y+r*1.41,z),
        P(x+cos(a)*r*1.91,y+(2.33+.59*sin(3*a))*r,z+sin(a)*r*1.62),.46*r)
    }
    for(let j=0;j<5;j++){
      const a=j*2.33
      const pos=P(x+cos(a)*r*.78,y+(3.2+.66*sin(4*a))*r,z+sin(a)*r*.71)
      this.bar('#598338',P(x,y+r*1.41,z),pos,r*.054)
      this.rock([cream,rose,berry,'#f9ac59',cream][j],pos.x,pos.y,pos.z,r*.38,r*.32,r*.41)
      this.rock(gilt,pos.x,pos.y+r*.17,pos.z+r*.25,r*.174)
    }
  }

  // Striped, hand-tied runner. Reuse the brass diamond on the bridge gates.
  rug(x:number,z:number,w:number,d:number,base:Paint,hem:Paint){
    this.box(base,x,.009,z,w,.014,d)
    for(const s of [-1,1]){
      for(const [offset,k,c] of [[.04,.019,hem],[.114,.009,cream]] as const) {
        this.box(c,x+s*(w/2-offset),.017,z,k,.003,d-offset*2)
        this.box(c,x,.017,z+s*(d/2-offset),w-offset*2,.003,k)
      }
      for(let i=0;i<28;i++)this.box(i%3?hem:cream,x+w*((i+.5)/28-.5),.009,z+s*(d/2+.032),w/42,.009,.063+.012*cos(i*5.51))
      for(let j=-1;j<2;j++)this.box(hem,x+j*w*.213,.019,z+s*(d/2-.202),.084,.003,.084,[0,TAU/8,0])
    }
    for(let i=0;i<8;i++){
      const a=TAU*i/8
      this.box(hem,x+.181*cos(a),.019,z+.181*sin(a),.213,.002,.044,[0,-a,0])
      this.rock(hem,x+.313*cos(a),.019,z+.313*sin(a),.038,.002,.04)
    }
  }

  // Face-out and shelved books have different spines, bands and widths.
  shelf(x:number,y:number,z:number,w:number,h:number,n:number,seed:number) {
    const rng=random(seed),bindings=['#276765','#a64830','#625178','#dd9546','#c15d36','#628049','#37608e']
    const d=.29
    this.box(dark,x,y+h/2,z,w,h,.033)
    for(const s of [-1,1])this.box(walnut,x+s*(w/2-.033),y+h/2,z+d/2,.066,h,d)
    for(let j=0;j<=n;j++){
      const Y=y+j*h/n
      this.box(j===n?cedar:walnut,x,Y,z+d/2,w+.048,.067,d+.037)
      this.box(maple,x,Y+.026,z+d+.019,w+.077,.013,.009)
      if(j===n)break
      let at=x-w/2+.079,i=0
      while(at<x+w/2-.14){
        const wid=Math.min(x+w/2-at-.067,rng.range(.044,.087))
        const hue=rng.pick(bindings),height=rng.range(.59,.97)*(h/n-.062)
        const center=at+wid/2,Z=z+rng.range(.223,.278)
        this.box(hue,center,Y+.034+height/2,Z-.099,wid-.002,height,.198)
        for(const t of [.16,.84])this.box(brass,center,Y+.034+height*t,Z+.001,wid*.94,.008,.005)
        if(++i%3===0)this.box(gilt,center,Y+.034+height*.58,Z+.001,wid*.42,wid*.42,.009,[0,0,.785])
        at+=wid
      }
    }
  }

  done(host:HouseHost,parent:Group,name:string,ink='HOUSE INSIDE',shadows=true) {
    return this.end(host.world.art.ink(ink),parent,name,shadows)!
  }
}
