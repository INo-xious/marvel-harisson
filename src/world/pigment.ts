import * as T from 'three'
import {clamp, noise, random,TAU} from '../geo'
/**
 * Purpose-drawn alpha stamps in a 2 × 2 atlas.
 * Top row: small broad leaves, individual willow. Bottom: a cut fern and a spray of grasses.
 * Canvas coordinates run down the page, texture coordinates run up.
 */
export function leafPrint(){
 const s=384,c=document.createElement('canvas')
 c.width=c.height=s*2
 const g=c.getContext('2d')!
 const {range:u,pick}=random(331)
 function leaf(x:number,y:number,a:number,h:number,w:number,k:number,vein=true){
  g.save();g.translate(x,y);g.rotate(a)
  const bend=u(-.21,.2)*h
  g.beginPath();g.moveTo(0,0);g.quadraticCurveTo(bend-w,-h*.27,bend,-h)
  g.quadraticCurveTo(bend+w*1.17,-h*.39,0,0)
  g.fillStyle='rgb('+[k,k,k].join(',')+')';g.fill()
  if(vein){
   g.save();g.clip();g.beginPath();g.moveTo(0,0);g.quadraticCurveTo(bend,-h*.31,bend,-h)
   g.lineTo(w+bend,-h);g.lineTo(w,0);g.fillStyle='#ffffff30';g.fill();g.restore()
   g.beginPath();g.moveTo(0,0);g.quadraticCurveTo(bend,-h*.29,bend,-h*.75)
   g.strokeStyle='#fffffd39';g.lineWidth=Math.max(.86,h*.011);g.stroke()
  }
  g.restore()
 }
 function stem(x:number,y:number,X:number,Y:number,w:number){
  g.beginPath();g.moveTo(x,y);g.lineTo(X,Y);g.strokeStyle='#878787';g.lineWidth=w;g.stroke()
 }
 for(let i=0;i<13;i++){
  const theta=u(-1.02,1.02),h=u(128,176),x=188+h*Math.sin(theta),y=248-h*Math.cos(theta)
  stem(192,341,x,y,3.1)
  for(let j=0;j<7;j++){
   const f=j/7, l=1-j%2*2
   leaf(192+(x-192)*f,317+(y-317)*f,theta*.68+l*u(.47,1.18),u(42,74),u(17,33),Math.floor(u(128,206)+35*f))
  }
  leaf(x,y,theta*.51,u(42,67),25,Math.floor(u(199,247)))
 }
 g.save();g.translate(s,0)
 for(let k=0;k<2;k++){
  g.beginPath();g.moveTo(190+k*8,4);g.quadraticCurveTo(174,172,206,341);g.lineWidth=4;g.strokeStyle='#bdbdbd';g.stroke()
 }
 for(let j=0;j<14;j++){
  const y=14+j*18,x=194+Math.sin(y*.016+3)*7
  leaf(x,y,Math.PI+(j%2-0.5)*u(.54,1.48),u(92,132)*(1-j/62),u(18,33),Math.floor(u(158,245)))
 }
 g.restore();g.save();g.translate(0,s)
 for(let i=-12;i<=12;i++){
  const f=Math.abs(i)/12,l=(i<0?-1:1)
  leaf(184,334,l*f*1.63,u(105,154),u(18,34),Math.floor(u(134,221)))
 }
 g.restore();g.save();g.translate(s,s)
 for(let i=0;i<60;i++){
  const x=u(36,s-36),a=(x-s*.5)*.002+u(-.22,.22),h=u(75,305)
  const dx=clamp(x+Math.sin(a)*h,12,s-12)
  g.beginPath();g.moveTo(x-6,s-4);g.quadraticCurveTo(x+4,s-h*.6,dx,s-h);g.quadraticCurveTo(x+21,s-h*.5,x+8,s-4)
  const k=Math.floor(u(112,236))
  g.fillStyle='rgb('+[k,k,k].join(',')+')';g.fill()
 }
 g.restore()
 const texture=new T.CanvasTexture(c)
 texture.anisotropy=4
 return texture
}
export function pigment(){
 const n=256,d=new Uint8Array(n*n*4)
 const {next:r}=random(61)
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const i=(y*n+x)*4,a=x/n,b=y/n
  const periodic=(f:number)=>noise(f*a,f*b)*(1-a)*(1-b)+noise(f*(a-1),f*b)*a*(1-b)+noise(f*a,f*(b-1))*(1-a)*b+noise(f*(a-1),f*(b-1))*a*b
  const m=periodic(6),v=periodic(18),w=periodic(43),s=r()-.5
  d[i]=clamp(.52+m*.32+v*.21+w*.12+s*.13)*255
  d[i+1]=clamp(.51+v*.43+w*.11+s*.051)*255
  d[i+2]=clamp(.51+w*.35+s*.32)*255
  d[i+3]=r()*255
 }
 const tx=new T.DataTexture(d,n,n)
 tx.wrapS=tx.wrapT=T.RepeatWrapping
 tx.minFilter=T.LinearMipMapLinearFilter;tx.magFilter=T.LinearFilter;tx.generateMipmaps=true;tx.needsUpdate=true
 return tx
}
