import * as T from 'three'
import type { Finish } from './finish'
import type { Brook } from './water'

export const levels = {
  high:     { pixels:2200000, ratio:1.58, samples:4, shadow:3072, water:576, stride:2, detail:1, glow:.36 },
  balanced: { pixels:1420000, ratio:1.38, samples:2, shadow:2048, water:448, stride:2, detail:.85, glow:.32 },
  low:      { pixels: 780000, ratio:1.15, samples:0, shadow:1280, water:320, stride:3, detail:.67, glow:.26 },
}
export type Level=keyof typeof levels
export type Preference=Level|'auto'
const label=(value:unknown):value is Preference=>value==='auto'||value==='high'||value==='balanced'||value==='low'

export class Quality {
  mode:Preference='auto'
  tier:Level='high'
  private samples:number[]=[]
  private start:Level='high'
  private frames=0
  private long=0
  private elapsed=0
  private skip=38
  constructor(renderer:T.WebGLRenderer,private finish:Finish,private brook:Brook){
    let choice:string|null=null
    const q=new URLSearchParams(location.search)
    if(q.has('review'))choice=q.get('quality')
    if(!choice)try{choice=localStorage.getItem('willow.graphics')}catch{/* Optional. */}
    this.inspect(renderer)
    this.choose(label(choice)?choice:'auto')
  }
  get setup(){return levels[this.tier]}
  inspect(renderer:T.WebGLRenderer){
    const g=renderer.getContext() as WebGL2RenderingContext
    const extended=g.getExtension('EXT_color_buffer_float')
    const half=extended||g.getExtension('EXT_color_buffer_half_float')
    // HDR without an unused alpha channel where the hardware supports it.
    // Never attach a floating-point color target to an unsupported device.
    const format=extended?T.RGBFormat:T.RGBAFormat
    const type=extended?T.UnsignedInt101111Type:half?T.HalfFloatType:T.UnsignedByteType
    const color=extended?g.R11F_G11F_B10F:half?g.RGBA16F:g.RGBA8
    for(const rt of [this.finish.frame,this.brook.map]){
      rt.texture.format=format
      rt.texture.type=type
    }
    for(const rt of [this.finish.a,this.finish.b])rt.texture.type=half?T.HalfFloatType:T.UnsignedByteType
    const supported=(format:number):number[]=>Array.from(g.getInternalformatParameter(g.RENDERBUFFER,format,g.SAMPLES)??[])
    const depth=supported(g.DEPTH_COMPONENT24)
    this.samples=supported(color).filter(n=>depth.includes(n))
    const memory=(navigator as Navigator & {deviceMemory?:number}).deviceMemory
    this.start=!half||memory&&memory<=2?'low':navigator.hardwareConcurrency<=4||memory&&memory<=4?'balanced':'high'
  }
  choose(mode:Preference){
    this.mode=mode
    this.apply(mode==='auto'?this.start:mode)
  }
  private apply(tier:Level){
    this.tier=tier
    const q=this.setup
    const frame=this.finish.frame
    const samples=Math.max(0,...this.samples.filter(n=>n<=q.samples))
    if(samples!==frame.samples){frame.dispose();frame.samples=samples}
    this.brook.map.setSize(q.water,Math.round(q.water*330/576))
    const defines=this.finish.pass[2].defines
    if((tier==='low')===!!defines.CONTACT){
      if(tier==='low')delete defines.CONTACT
      else defines.CONTACT=1
      this.finish.pass[2].needsUpdate=true
    }
    this.elapsed=this.long=this.frames=0
    this.skip=38
  }
  // Only count uninterrupted frames in the landscape. A single long asset
  // upload or a pause on the map shouldn't change the visitor's preference.
  measure(dt:number){
    if(this.mode!=='auto'||this.tier==='low'||dt<=0)return false
    if(this.skip>0){this.skip--;return false}
    this.elapsed+=dt;this.frames++
    if(dt>.025)this.long++
    if(this.elapsed<2.8||this.frames<48)return false
    const slow=this.long>this.frames*.37&&this.elapsed/this.frames>.024
    this.elapsed=this.frames=this.long=0
    if(!slow)return false
    this.apply(this.tier==='high'?'balanced':'low')
    return true
  }
}
