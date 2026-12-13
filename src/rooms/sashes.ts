import { DoubleSide, Group, Mesh, MeshBasicMaterial, PlaneGeometry } from 'three'
import { clamp, smooth, type House, type Vec } from '../geo'
import type { HouseHost } from '../living/contracts'
import { Fittings, tap, type Tick } from './fittings'
import { brass, dark, gilt, group, quarter as Q, teal, Timber } from './timber'

// Local frames follow the exterior normal of each wall. The lintels and
// tiebacks are left fixed. Only the lower sash opens on an arched light.
type Opening=[name:string,at:Vec,yaw:number,w:number,h:number,drape?:number,arch?:boolean]
const openings:Partial<Record<House,Opening[]>>={
  cottage:[
    ['porch',[1.84,1.53,0],0,1.31,1.18,.338],
    ['bridge',[-2.14,1.525,0],0,1.32,1.35,.338],
    ['easel',[1.77,1.84,-5.82],Math.PI,1.66,1.39,.343],
    ['bench',[-3.36,1.6,-1.52],-Q,1.23,1.29,.338],
    ['gramophone',[-3.36,1.62,-3.55],-Q,1.19,1.15,.338],
    ['book pile',[3.36,1.62,-1.52],Q,1.23,1.31,.338],
    ['trunk',[3.36,1.54,-3.66],Q,1.34,1.24,.338]
  ],
  library:[
    ['reading desk',[-.278,1.889,-5.783],Math.PI,1.268,1.516,.379],
    ['hill',[-4.866,1.651,-2.381],-Q,1.67,1.396],
    ['chess table',[-2.153,1.4585,0],0,1.174,1.229,0,true],
    ['west arch',[-3.814,1.4585,0],0,1.174,1.229,0,true]
  ],
  mill:[
    ['yard',[3.331,1.318,0],0,1.015,1.293,.340],
    ['workbench',[1.438,2.016,-5.861],Math.PI,1.906,1.497],
    ['waterwheel',[-3.549,2.088,-3.535],-Q,1.474,1.392],
    ['east',[4.173,1.596,-1.481],Q,1.322,1.437],
    ['north',[4.173,1.596,-4.259],Q,1.268,1.437]
  ],
  post:[
    ['letter box',[-1.863,1.563,-1.767],-Q,1.521,1.194,.327],
    ['post road',[1.863,1.563,-1.767],Q,1.521,1.194,.327]
  ]
}

const glass=new MeshBasicMaterial({color:'#ade4e7',side:DoubleSide,transparent:true,depthWrite:false,opacity:.089})

export function sashes(host:HouseHost,id:House,room:Group,shell:Fittings,ticks:Tick[]){
  const available=openings[id]
  if(!available)return
  const glow=new Fittings(room,'Glow')
  for(const [i,[name,at,yaw,w,h,drape,arch]] of available.entries()){
    const [x,y,z]=at,top=h/2-.057,depth=-.045
    const u=Math.cos(yaw),v=Math.sin(yaw)
    const center:Vec=[x-.126*v,y-.032,z-.126*u]
    const sash=group('Sash · '+name,room,[x+depth*v,y+top,z+depth*u],yaw)
    const leaf=group('Latch',sash)
    // Both sashes use the original gold glass motifs in the glow mesh.
    // A small tolerance covers 16-bit quantization at the edges of the rail.
    const bars=(a:number,b:number,n:number)=>{
      if(Math.abs(a)>w*.5+.001||Math.abs(b)>h*.5+.001)return false
      if(Math.abs(a)>w*.5-.004&&Math.abs(b)>h*.5-.004)return false
      if(arch)return n>=-.107&&n<=.009&&(
        Math.abs(a)<.0275||Math.abs(b+.06*h)<.024||
        Math.abs(Math.abs(a)-w*.24)<.135&&b>.5*h-.417&&b<.5*h-.017
      )
      return n>=-.079&&n<=.009
    }
    const panel:Vec=[w*.5+.002,h*.5+.002,.112]
    const wood=shell.points(at,yaw,panel,bars),jewels=glow.points(at,yaw,panel,bars)
    const glassPane=new Mesh(new PlaneGeometry(w-.13,h-.125),glass)
    glassPane.name='Rain glass'
    glassPane.position.set(0,-top,-.006)
    leaf.add(glassPane)
    const b=new Timber()
    for(const s of [-1,1]){
      b.box(teal,s*(w/2-.066),-top,.001,.038,2*top,.048)
      b.box(dark,0,-top+s*top,0,w-.102,.039,.052)
      b.box(brass,s*(w*.5-.146),.001,-.013,.109,.041,.071)
    }
    b.box(brass,0,-2*top+.032,-.041,.098,.079,.048)
    b.stud(gilt,0,-2*top+.033,-.078,.027,.046)
    b.box(gilt,.049,-2*top+.033,-.094,.144,.021,.023)
    b.done(host,leaf,'Sash joinery','HOUSE INSIDE',false)
    // Authoring grid of the hem and its gold cord in furniture.py. The
    // weights go to zero at the tied waist, so wind never dislodges a peg.
    const hem=-h/2-.137
    const fabric=drape?shell.points(at,yaw,[w*.5+.25,h*.5+.17,drape+.21],(a,b,n)=>
      (Math.abs(Math.abs(a)-.5*w-.043)<.194&&b>=hem-.023&&b<=hem+.049&&
        n>=-drape-.200&&n<=-drape-.124)||
      (Math.abs(Math.abs(a)-.5*w-.071)<.070&&Math.abs(b+h*.24)<.001&&
        n>=-drape-.063&&n<=-drape-.013)):null
    let open=false,amount=0,t=i*.5
    host.prop({
      id:'room-'+id+'-sash-'+i, floor:id, center,
      label:()=> (open?'Close':'Open')+' the '+name+' window',
      size:Math.abs(u)>.5?[w-.19,h-.18,.225]:[.225,h-.18,w-.19],
      reach:id==='post'?2.66:3.18,
      pin:[center[0],y+(id==='mill'&&i===1?.484:.007),center[2]],
      act(){
        open=!open
        tap(host.audio(),open?920:571,.082,.04)
        tap(host.audio(),open?386:230,.069,.053,.035)
        update(host.still?1:0)
        host.redraw()
      }
    })
    function update(dt:number){
      const before=amount
      const next=Number(open)
      if(amount!==next){
        amount=host.level!==id||host.still?next:clamp(amount+(open?1:-1)*dt/.59)
        const angle=-.973*smooth(0,1,amount)
        leaf.rotation.x=angle
        wood.hinge(top,depth,angle)
        jewels.hinge(top,depth,angle)
        if(amount===0)tap(host.audio(),163,.116,.055)
        host.redraw()
      }
      if(fabric&&fabric.count&&(before||amount)){
        t+=dt
        fabric.flutter(host.still?i:t,hem,smooth(0,1,amount)*(.62+.36*host.rain))
      }
    }
    ticks.push(update)
  }
  glow.finish()
}
