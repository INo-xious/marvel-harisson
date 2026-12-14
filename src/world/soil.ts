import {clamp,smooth,path,noise,crossesBore,height,stream,halfWidth,houseEdge,foundations,distance,pond,shore} from '../geo'
const {sin,min,max,abs}=Math
export type Trunk={x:number;z:number;r:number}
type Pigment={r:number;g:number;b:number}
export type GroundInput={roots:Trunk[];palette:Pigment[]}
export type SoilTile={verts:Float32Array;colors:Float32Array;normals:Float32Array;indices:Uint16Array}
export const soilSpacing=.264
export const squares=Array.from({length:36},(_,i)=>[Math.floor(i/6)-3,i%6-4] as const)

// Both the one-use worker and the fallback renderer sample this same grid.
// There is no canvas or renderer in the worker. Only four buffers per tile
// change hands, with no structured clone of a scene or a second mesh copy.
export function sampleGround({roots,palette}:GroundInput){
 const out:SoilTile[]=[]
 const [soil,dirt,sand,clay,wet,silt,moss,grass,newLeaf,damp,hill]=palette
 // Interpolate in linear light. Keep renderer code out of the worker.
 let red=0,green=0,blue=0
 const blend=(t:Pigment,w:number)=>{
  red+=(t.r-red)*w
  green+=(t.g-green)*w
  blue+=(t.b-blue)*w
 }
 const occlusion=roots.filter(t=>t.x>-46&&t.x<46&&t.z>-48&&t.z<34)
 const unit=soilSpacing, N=56
 // Draw a continuous sampled grid in tiles. Differentiating the same height field avoids seams.
 for(const [xx,zz] of squares){
  const near=zz>-4&&zz<2
  const count=near?N:28
  // Trees rise as far as 32 m on the south side. Continue the six
  // boundary tiles under the last roots at the same sampling interval.
  const rows=count+(zz===1?24:0)
  const delta=unit*N/count,L=count+3
  const len=(count+1)*(rows+1)*3,area=L*(rows+3)
  const verts=new Float32Array(len),colors=new Float32Array(len),indices=new Uint16Array(count*rows*6),normals=new Float32Array(len)
  const ys=new Float32Array(area)
  const paths=new Float64Array(area),banks=new Float64Array(area)
  const margin=(e:number)=>e*unit*N
  const trunks=occlusion.filter(t=>t.x>margin(xx)-4&&t.x<margin(xx+1)+4&&t.z>margin(zz)-4&&t.z<margin(zz+1)+4)
  for(let i=-1;i<=count+1;i++){
   const x=margin(xx)+i*delta,mid=stream(x),half=halfWidth(x)
   for(let j=-1;j<=rows+1;j++){
    const z=margin(zz)+j*delta,k=i+1+(j+1)*L
    const e=paths[k]=path(x,z),side=shore(x,z,mid,half)
    const bank=banks[k]=min(side,pond(x,z))
    ys[k]=height(x,z,e,side,bank)
   }
  }
  let offset=0
  for(let j=0;j<=rows;j++)for(let i=0;i<=count;i++){
   const x=margin(xx)+i*delta,z=margin(zz)+j*delta,k=i+1+(j+1)*L
   const y=ys[k],edge=paths[k],bank=banks[k]
   const n1=noise(x*.4,z*.49),n2=noise(x*1.36,z*1.38),n3=noise(x*4.12,z*3.89)
   const far=smooth(27,45,max(abs(x),abs(z)*.85))
   const a=clamp(.48+.36*n1+.22*n2+.079*n3+.11*sin(.72*z+x*.4))
   red=moss.r;green=moss.g;blue=moss.b
   blend(grass,smooth(.11,.73,a))
   blend(newLeaf,smooth(.55,1,a)*.74)
   blend(hill,far*.86)
   if(bank<2)blend(damp,.42*(1-smooth(.45,2,bank)))
   const vein=edge+.106*n3
   if(vein<.53){
    blend(soil,(1-smooth(.05,.38,vein))*.82)
    blend(dirt,1-smooth(-.23,.13,vein))
    blend(sand,(1-smooth(-.89,-.15,vein))*(.69+.25*n1+.24*n2))
   }
   const b=bank+.13*n2+.079*n3
   if(b<1.32){
    blend(clay,1-smooth(.33,.86,b))
    blend(sand,(1-smooth(-.1,.32,b))*.72)
    blend(wet,1-smooth(-.62,-.05,b))
    blend(silt,1-smooth(-.96,-.44,b))
    if(x>17&&z<-7.5){
     blend(wet,.74*(1-smooth(.06,.86,b))*(.88+n2*.16))
     blend(damp,.49*smooth(-.28,.31,b)*(1-smooth(.36,1.16,b)))
    }
   }
   let factor=1+.10*n2+.078*n3+.065*n1
   if(z>22&&z<27&&x>-4&&x<1.5){
    const h=distance(x,z,min(.05,x),23.96-.751*min(0,x))
    const shade=1-smooth(.24,1.05,h+n3*.041)
    blend(soil,.89*shade)
    factor*=1-.67*shade
   }
   for(const tree of trunks){
    const gap=distance(x,z,tree.x,tree.z)-tree.r
    if(gap>2.9)continue
    factor*=.59+.41*smooth(-.31,2.6,gap)
    blend(soil,.58*(1-smooth(.02,.84,gap)))
   }
   for(const {id,x:X,z:Z} of foundations){
    if(abs(X-x)>11||abs(Z-z)>12)continue
    const h=houseEdge(id,x,z)
    factor*=.46+.54*smooth(-.23,1.47,h)
   }
   const m=i+j*(count+1),t=3*m
   verts[t]=x;verts[t+1]=y;verts[t+2]=z
   colors[t]=red*factor;colors[t+1]=green*factor;colors[t+2]=blue*factor
   const ax=ys[k-1]-ys[k+1],ay=2*delta,az=ys[k-L]-ys[k+L]
   const inv=1/Math.sqrt(ax*ax+ay*ay+az*az)
   normals[t]=ax*inv;normals[t+1]=ay*inv;normals[t+2]=az*inv
   if(i<count&&j<rows&&!crossesBore(x+delta*.5,z+delta*.5)){
    indices[offset++]=m;indices[offset++]=m+count+1;indices[offset++]=m+1
    indices[offset++]=m+1;indices[offset++]=m+count+1;indices[offset++]=m+count+2
   }
  }
  out.push({verts,colors,normals,indices:indices.subarray(0,offset)})
 }
 return out
}
