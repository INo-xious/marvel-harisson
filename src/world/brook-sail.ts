import * as T from 'three'
import {clamp,smooth,mix,stream,type Vec} from '../geo'
import {Painting,paintKey} from '../play/paintbox'
import {Brush,P} from './mesh'
import {Varnish} from './easel-ink'
import {launch} from './easel-village'
import {Timbers} from './shipwreck'
import {surface} from './drift'
import type {Painter} from './shade'
import type {Casement} from './casement'

const {sin,cos,atan2,hypot,abs,PI}=Math
const beam=7.62
// The two reaches join into a loop. On the downstream tack the hull clears
// the south post of the jetty. Coming back it goes under the boards between
// the two posts. Leave a margin for the masthead beneath the bridge arch.
function bend(x:number,side:number){
  const lead=1-smooth(3.9,6.76,x)
  const middle=mix(stream(x),.924,smooth(-3.2,1,x)*lead)
  const width=mix(.85,1.112,smooth(-2.9,1.4,x))
  return middle+width*side
}

let sheet=0
if(typeof window!=='undefined')window.addEventListener('storage',event=>{
  if(event.key===paintKey||!event.key)sheet++
})

// Carry the same pigment and stroke texture uniforms as the model in
// the cottage. The woodcut map is in the boat's own coordinates. The light,
// haze, reflection and shadow are those of the river where it is sailing.
function lacquer(p:Painter,ink:Varnish,planks:boolean){
  const source=p.ink('PLAIN'),finish=ink.pieces.boat.mat.uniforms
  const uniforms={...source.uniforms,sailColour:finish.colour,sailLines:finish.lines,sailMarked:finish.paperLines,sailCoat:finish.coat}
  return new T.ShaderMaterial({
    name:planks?'Stained cedar':'Hand-painted linen',
    uniforms,side:T.DoubleSide,
    vertexShader:source.vertexShader.replace('vUv=uv;','vUv=position.xy;'),
    fragmentShader:`
      uniform sampler2D sailLines;
      uniform vec3 sailColour;
      uniform float sailMarked;
      uniform vec2 sailCoat;
    `+source.fragmentShader.replace('vec3 albedo=vColor;',`
      vec4 line=sailMarked>.0?texture2D(sailLines,vec2(.5)+vUv*vec2(640./528.,640./352.)):vec4(0.);
      ${planks?`
      float v=dot(vColor,vec3(.299,.587,.114));
      vec3 albedo=mix(vColor,sailColour*v*1.78,.19*sailCoat.x);
      albedo=mix(albedo,line.rgb*(.68+.57*v),line.a);
      `:`
      vec3 albedo=vColor*mix(sailColour,line.rgb,line.a);
      `}
    `).replace('col=mix(col,horizon(ray),f);',`
      col+=albedo*(.26+.13*night)*(.91-.4*f);
      col=mix(col,horizon(ray),f);
    `)
  })
}

function watermarks(parent:T.Group,p:Painter){
  // The two crests born at the bow follow the very same moving surface as
  // Brook. Each sheds smaller, intermittent ripples as it trails aft.
  const b=new Brush()
  for(const sign of [-1,1])for(let j=0;j<4;j++){
    const point=(s:number,v:number)=>{
      const at=s+.104*j
      return P(.49-at*1.16,0,sign*(.05+.237*Math.sqrt(at)+.13*at+.049*j+
         .018*sin(12*s+j)+.031*sin(s*PI)*v))
    }
    for(let i=0;i<19;i++){
      const a=i/19,d=(i+1)/19
      b.face(point(a,0),point(d,0),point(d,1),point(a,1),'#bff1ca','#fff4c2',P(0,1,0),[a,j,d,j])
    }
  }
  const strength={value:0}
  const mat=new T.ShaderMaterial({
    name:'Twin lines astern',depthWrite:false,transparent:true,side:T.DoubleSide,
    uniforms:{clock:p.uniforms.clock,night:p.uniforms.night,strength},
    vertexShader:`
      uniform float clock;
      varying vec2 crest;
      void main(){
        vec3 v=(modelMatrix*vec4(position,1.)).xyz;
        v.y=.013+.011*(sin(2.6*v.x-4.1*v.z-clock)+sin(v.z*5.9+v.x*1.1+clock*.81));
        crest=uv;
        gl_Position=projectionMatrix*viewMatrix*vec4(v,1.);
      }`,
    fragmentShader:`
      uniform float clock,strength,night;
      varying vec2 crest;
      void main(){
        float drop=sin(crest.x*27.+crest.y*11.-5.*clock);
        float edge=sin(3.14159*crest.x)*(.46+.19*drop)*strength/(1.+.58*crest.y);
        gl_FragColor=vec4(mix(vec3(.73,1.,.84),vec3(.21,.47,.54),night),edge);
      }`
  })
  const wake=b.end(mat,parent,'Through the water',false)!
  wake.renderOrder=3
  return strength
}

/** Root rides at water y=0, bow along +X. Pitch and roll are applied to the
 * child hull so the helmsman owns the heading, on the same boat throughout. */
export class BrookSail {
  readonly boat=new T.Group()
  painted=false
  helm=false
  sunk=false
  private broken?:Timbers
  private fall=0
  private reef=0
  private source=new Painting()
  private revision=-1
  private stamp=sheet
  private ink?:Varnish
  private ship?:ReturnType<typeof launch>
  private foam?:{value:number}
  private point=P()
  private start=P()
  private end=P()
  private last=P()
  private target=P()
  private area=new T.Box3(P(-.573,-.02,-.17),P(.573,.219,.17))
  private linen=new T.Box3(P(-.488,.14,-.076),P(.451,.851,.16))
  private inv=new T.Matrix4()
  private ray=new T.Ray()
  private lastTime=-1
  private phase=1.224
  private hand=false
  private returning=false
  private flow=0
  private tack=0
  constructor(private art:Painter){
    this.boat.name='The little brook · painted sail'
    this.boat.visible=false
    this.art.scene.add(this.boat)
  }

  get active(){return this.boat.visible}
  private get covered(){
    const {x,z}=this.boat.position
    return abs(x)<1.22||x>=1.22&&x<3.49&&abs(z)<1.27
  }
  get pin():Vec|undefined{
    if(this.active&&!this.helm&&!this.covered){
      const {x,z}=this.boat.position
      return [x,1.13,z]
    }
  }
  hit(ray:T.Ray){
    if(!this.active||this.helm||this.covered)return Infinity
    this.boat.updateWorldMatrix(true,false)
    this.ray.copy(ray).applyMatrix4(this.inv.copy(this.boat.matrixWorld).invert())
    let distance=Infinity
    for(const region of [this.area,this.linen]){
      if(this.ray.intersectBox(region,this.point))distance=Math.min(distance,this.point.distanceTo(this.ray.origin))
    }
    return distance
  }

  private build(source:Varnish){
    const ship=this.ship=launch(this.boat,source,true)
    ship.boat.name='On the brook'
    ship.mark.name='Swallowtail flag'
    ship.cloth.name='Linen on the brook'
    ship.cloth.material=lacquer(this.art,source,false)
    if(ship.mast)ship.mast.material=this.art.ink('PLAIN')
    if(ship.boom)ship.boom.material=this.art.ink('PLAIN')
    ship.hull.name='Planks on the brook'
    ship.hull.material=lacquer(this.art,source,true)
    ;(ship.mark.children[0] as T.Mesh).material=this.art.ink('PLAIN')
    ship.boat.scale.setScalar(6.86)
    this.foam=watermarks(this.boat,this.art)
    this.advance(0)
    this.last.copy(this.boat.position)
  }
  // A fresh launch uses the saved pigment and the original three meshes.
  // The wreck never edits the visitor's work on the cottage easel.
  launch(){
    this.broken?.restore()
    this.sunk=false;this.fall=0;this.foam!.value=0
    this.boat.visible=this.painted
    this.boat.position.set(5.884,0,.044)
    this.boat.rotation.set(0,0,0)
    this.last.copy(this.boat.position)
    this.phase=1.224;this.returning=false;this.tack=0;this.hand=false
  }
  wreck(progress:number){
    this.fall=progress
    if(progress>=1){
      this.sunk=true
      this.boat.visible=false
      this.hand=this.returning=false
    }
  }
  private check(stand?:Casement){
    if(stand&&this.source!==stand.book){
      this.source=stand.book
      this.revision=-1
    }
    if(this.stamp!==sheet){
      this.stamp=sheet
      if(!stand)this.source.refresh()
    }
    if(this.source.revision===this.revision)return
    this.revision=this.source.revision
    const face=this.source.read('boat')
    this.painted=face.colour>=0||face.marks.length>0
    this.boat.visible=this.painted||this.helm
    if(!this.active)return
    if(this.sunk&&this.painted&&!this.helm)this.launch()
    if(!this.ship)this.build(this.ink=stand?.art??new Varnish(new T.Matrix4(),this.art))
    // A returning visitor can already be on the bridge before opening the
    // cottage. Reuse the material in that case, without loading an interior.
    if(this.ink!==stand?.art)this.ink!.pieces.boat.load(face)
  }
  private path(angle:number,point:T.Vector3){
    const x=beam*cos(angle)
    return point.set(x,0,bend(x,sin(angle)))
  }
  private advance(dt:number){
    const {position,rotation}=this.boat
    if(this.hand){
      this.hand=false
      this.returning=true
      // Choose the closest reach, taking the side of the timber posts
      // into account. Keep following the channel if we were far afield.
      const a=Math.acos(clamp(position.x/beam,-1,1))
      this.phase=position.z>bend(position.x,0)?a:-a
    }
    if(this.returning){
      this.path(this.phase,this.target)
      if(abs(position.x)>beam+.24){
        const x=position.x-Math.sign(position.x)*Math.min(abs(position.x)-beam,1.42)
        this.target.set(x,0,stream(x))
      }
      if(abs(position.x-3.4)<1.36&&abs(position.z-1.11)<.39&&abs(this.target.z-1.11)>.42){
        this.target.x=position.x<3.4?Math.min(2.4,position.x):Math.max(4.34,position.x)
      }
      const dx=this.target.x-position.x,dz=this.target.z-position.z,r=hypot(dx,dz)
      if(r>.045){
        const face=atan2(-dz,dx)
        const turn=atan2(sin(face-rotation.y),cos(face-rotation.y))
        rotation.y+=clamp(turn,-2.92*dt,2.92*dt)
        const u=Math.min(r,dt*.89)*smooth(1.64,.34,abs(turn))
        position.x+=dx*u/r
        position.z+=dz*u/r
        return
      }
      this.returning=false
    }
    const segment=this.path(this.phase-.013,this.end).sub(this.path(this.phase+.013,this.start))
    this.phase-=dt*.026*.64/Math.max(.021,segment.length())
    this.path(this.phase,position)
    const base=atan2(-segment.z,segment.x),delta=base-rotation.y
    rotation.y+=dt?clamp(atan2(sin(delta),cos(delta)),-2.8*dt,2.8*dt):delta
  }
  step(t:number,still:boolean,stand?:Casement){
    this.check(stand)
    if(!this.active||!this.ship)return
    const dt=still||this.lastTime<0?0:clamp(t-this.lastTime,0,.07)
    this.lastTime=t
    if(this.helm)this.hand=true
    else if(!this.painted){this.boat.visible=false;return}
    else if(dt)this.advance(dt)
    const {position,rotation}=this.boat
    const x=position.x,z=position.z
    this.flow+=((dt?clamp(this.last.distanceTo(position)/dt/.64):0)-this.flow)*(dt?1-Math.exp(-7*dt):1)
    this.last.copy(position)
    this.foam!.value=this.flow
    const {boat,mark,cloth,boom,hinge,hull}=this.ship
    // The arch and landing are made separately. Reef before either
    // overhead beam, then raise the rig as the stern clears the timber.
    const bridge=1-smooth(1.903,3.882,abs(x))
    const boards=(1-smooth(3.993,5.33,x))*smooth(.09,1.271,x)*(1-smooth(1.596,2.045,abs(z)))
    this.reef=Math.max(bridge,boards)
    const folded=this.reef
    if(hinge){
      hinge.rotation.z=.543*folded
      hinge.scale.y=1-folded*.397
    }
    // Swing boom, seams and painted canvas together about the foot of
    // the mast. Keep pigment coordinates in the original artist's frame.
    const rig=this.helm?-.97-.083*sin(.87*t):-.166*sin(.76*t)
    this.tack+=(rig-this.tack)*(dt?1-Math.exp(-dt*5.45):1)
    const a=this.tack
    cloth.rotation.y=a
    cloth.position.set(.003-.003*cos(a)-.005*sin(a),0,.005+.003*sin(a)-.005*cos(a))
    // Gather the sail against the spar, retaining its freehand UVs.
    cloth.scale.x=1-.815*folded
    cloth.position.x+=.003*(1-cloth.scale.x)*cos(a)
    if(boom){boom.rotation.y=a;boom.position.copy(cloth.position);boom.scale.x=cloth.scale.x}
    const dx=cos(rotation.y)*.46,dz=-sin(rotation.y)*.46
    const fore=surface(x+dx,z+dz,t),aft=surface(x-dx,z-dz,t)
    boat.position.set(0,(fore+aft)*.5-.033,0)
    boat.rotation.z=atan2(fore-aft,.92)
    boat.rotation.x=.052*sin(1.47*t)+.16*(surface(x+dz,z-dx,t)-surface(x-dz,z+dx,t))
    mark.rotation.y=.36*sin(5.21*t)+.106*sin(11.43*t)
    mark.rotation.z=.061*cos(4.2*t)
    if(this.fall&&hinge){
      this.foam!.value=0
      this.broken??=new Timbers(hull,hinge)
      this.broken.fall(this.fall,this.reef)
    }
  }
}
