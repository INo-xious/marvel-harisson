import { BufferAttribute, BufferGeometry, Group, Mesh } from 'three'
import type { Vec } from '../geo'

// The house exports batch moving and fixed timber into just two indexed
// meshes. Read their quantised coordinates once in the local joiner's frame.
// An open window moves its own glazing bars, never a second set pasted on top.
export class Fittings {
  private source:Mesh
  private positions:number[]=[]
  private normals:number[]=[]
  private colors:number[]=[]
  private index:number[]=[]
  private faces:Uint8Array
  private vertices?:Float64Array
  private marks?:Int32Array
  private pos!:BufferAttribute
  private norm!:BufferAttribute

  constructor(private room: Group, name: 'Glow'|'Shell'='Shell') {
    this.source=room.getObjectByName(name) as Mesh
    const g=this.source.geometry,p=g.attributes.position,s=this.source.scale.x
    this.faces=new Uint8Array(g.index!.count)
    // Decode each packed point once, even on walls with several windows.
    this.vertices=new Float64Array(p.count*3)
    this.marks=new Int32Array(p.count)
    for(let i=0;i<p.count;i++){
      this.vertices[i*3]=p.getX(i)*s
      this.vertices[i*3+1]=p.getY(i)*s
      this.vertices[i*3+2]=p.getZ(i)*s
    }
  }

  finish() {
    this.vertices=this.marks=undefined
    if(!this.index.length)return
    const g=this.source.geometry
    // Keep the installation's 16-bit packing. Moving parts alone need a
    // wider range, e.g. where an open rear window swings past the gable.
    const keep=g.index!.array.filter((_,i)=>!this.faces[i])
    g.setIndex(new BufferAttribute(keep,1))
    const out=new BufferGeometry()
    this.pos=new BufferAttribute(new Float32Array(this.positions),3)
    this.norm=new BufferAttribute(new Float32Array(this.normals),3)
    out.setAttribute('position',this.pos)
    out.setAttribute('normal',this.norm)
    out.setAttribute('color',new BufferAttribute(new Float32Array(this.colors),3))
    out.setIndex(this.index)
    out.computeBoundingSphere()
    out.boundingSphere!.radius+=1.5
    const mesh=new Mesh(out,this.source.material)
    mesh.name='Moving joinery · '+this.source.name
    mesh.castShadow=this.source.castShadow
    this.room.add(mesh)
    this.positions=[];this.normals=[];this.colors=[];this.index=[]
    this.faces=new Uint8Array()
  }

  points([x,y,z]:Vec,yaw:number,[width,height,depth]:Vec,test:(u:number,v:number,n:number)=>boolean) {
    const g=this.source.geometry,c=Math.cos(yaw),s=Math.sin(yaw)
    const {normal:norm,color:col}=g.attributes
    const data:number[]=[],indices:number[]=[]
    const points=this.vertices!,selected=this.marks!
    selected.fill(0)
    const dx=Math.abs(c)*width+Math.abs(s)*depth,dz=Math.abs(s)*width+Math.abs(c)*depth
    for(let i=0,q=0;i<selected.length;i++,q+=3){
      const a=points[q]-x
      if(Math.abs(a)>dx)continue
      const b=points[q+2]-z,v=points[q+1]-y
      if(Math.abs(b)>dz||Math.abs(v)>height)continue
      if(test(c*a-s*b,v,s*a+c*b))selected[i]=-1
    }
    // The wall shares an edge with its rail. Move whole triangles to the
    // floating batch and remap shared vertices, leaving the reveals intact.
    const idx=g.index!.array
    for(let k=0;k<idx.length;k+=3){
      if(this.faces[k]||!selected[idx[k]]||!selected[idx[k+1]]||!selected[idx[k+2]])continue
      this.faces[k]=this.faces[k+1]=this.faces[k+2]=1
      for(let j=k;j<k+3;j++){
        const i=idx[j]
        if(selected[i]<0){
          const X=points[i*3],Y=points[i*3+1],Z=points[i*3+2]
          const nx=norm.getX(i),ny=norm.getY(i),nz=norm.getZ(i)
          selected[i]=this.positions.length/3+1
          this.positions.push(X,Y,Z)
          this.normals.push(nx,ny,nz)
          this.colors.push(col.getX(i),col.getY(i),col.getZ(i))
          indices.push(selected[i]-1)
          data.push(c*(X-x)-s*(Z-z),Y-y,s*(X-x)+c*(Z-z),c*nx-s*nz,ny,s*nx+c*nz)
        }
        this.index.push(selected[i]-1)
      }
    }
    const p=(i:number,u:number,v:number,n:number)=>
      this.pos.setXYZ(i,x+c*u+s*n,y+v,z+c*n-s*u)
    const fitting=this
    return {
      count:indices.length,
      hinge(top:number,depth:number,angle:number) {
        const C=Math.cos(angle),S=Math.sin(angle)
        for(let i=0,q=0;i<indices.length;i++,q+=6){
          const v=data[q+1]-top,n=data[q+2]-depth,V=data[q+4],N=data[q+5],U=data[q+3],w=V*S+N*C
          p(indices[i],data[q],top+v*C-n*S,depth+v*S+n*C)
          fitting.norm.setXYZ(indices[i],U*c+w*s,V*C-N*S,w*c-U*s)
        }
        if(indices.length)fitting.pos.needsUpdate=fitting.norm.needsUpdate=true
      },
      slide(offset:number) {
        for(let i=0,q=0;i<indices.length;i++,q+=6)p(indices[i],data[q],data[q+1],data[q+2]+offset)
        if(indices.length)fitting.pos.needsUpdate=true
      },
      flutter(t:number,hem:number,f:number) {
        for(let i=0,q=0;i<indices.length;i++,q+=6){
          const u=data[q],v=data[q+1],n=data[q+2]
          const arc=f*(.63+.34*Math.sin(4*t+u*7.02)+.16*Math.sin(1.57*t-3*u))
          const d=Math.max(0,1-(v-hem)*2.9)*arc
          p(indices[i],u+Math.sin(t*2.4)*d*.055,v+d*d*.071,n-.177*d)
        }
        if(indices.length)fitting.pos.needsUpdate=true
      }
    }
  }
}

export type Tick=(dt:number)=>void

// Wood and brass clicks fade downward. A hanging bell keeps its pitch.
export function tap(ctx:AudioContext|undefined,hz:number,duration=.095,level=.034,delay=0) {
  if(!ctx||ctx.state==='closed')return
  const now=ctx.currentTime+delay
  const tone=ctx.createOscillator(),vol=ctx.createGain()
  tone.frequency.setValueAtTime(hz,now)
  if(duration<.3)tone.frequency.exponentialRampToValueAtTime(hz*.75,now+duration)
  vol.gain.value=0
  vol.gain.setValueAtTime(0,now)
  vol.gain.linearRampToValueAtTime(level,now+.004)
  vol.gain.exponentialRampToValueAtTime(.00001,now+duration)
  tone.connect(vol).connect(ctx.destination)
  tone.onended=()=>{tone.disconnect();vol.disconnect()}
  tone.start(now)
  tone.stop(now+duration+.012)
}
