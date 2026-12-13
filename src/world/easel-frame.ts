import { smooth, toWorld, type Vec } from '../geo'
import type { Lens } from './valley'

// The centre and lean of the wooden easel in cottage-inside.glb.
export const seat: Vec = [1.817, 1.188, -4.932]
export const lean = -.226
const cos = Math.cos(lean), sin = Math.sin(lean)
const inRoom = (x: number, y: number, z: number): Vec =>
  [seat[0] + x, seat[1] + y*cos - z*sin, seat[2] + y*sin + z*cos]

export function beside(width: number, height: number) {
  return width / height >= 1.26
}

export function easelFrame(width: number, height: number) {
  const ratio = width / height, side = beside(width, height)
  const x = side ? .172 : 0, y = side ? 0 : -.193
  const depth = side ? 1.28 : .955
  const span = side ? Math.max(height < 485 ? .867 : .801, 1.361 / ratio) : Math.max(1.332, .963 / ratio)
  return {
    eye: inRoom(x, y, depth + .135),
    target: inRoom(x, y, .135),
    fov: 360 / Math.PI * Math.atan(.5 * span / depth),
  }
}

// Move in from the near end of the desk. Once a hand reaches the board
// the camera stays still, including while drawing along a fine cut edge.
export function approach(lens:Lens,progress:number):Lens {
  const side=beside(innerWidth,innerHeight)
  const f=1-smooth(0,1,progress)
  const focus:[number,number]=[(side?1.294:1.004)+f*.072,.011]
  if(!f)return {...lens,focus}
  const a=toWorld('cottage',[0,0,0])
  const b=toWorld('cottage',[side?-.231:-.134,.053,.093])
  const eye=lens.eye.map((v,i)=>v+(b[i]-a[i])*f) as Vec
  return {...lens,eye,focus,fov:lens.fov+f*1.97}
}
