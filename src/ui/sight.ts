import {Box3,Matrix4,Ray,Raycaster,Vector2,Vector3,type Object3D} from 'three'
import {places,plans,pond,shore,type Vec,type House} from '../geo'
import type {Travel} from '../world/travel'
import {lamps} from '../world/lanterns'

type Hit={box:Box3,action:string}
type Zone={local:Matrix4,room?:House,building?:House,span:number,hits:Hit[]}

const v=(p:Vec)=>new Vector3(...p)
const box=(action:string,center:Vec,size:Vec):Hit=>({action,box:new Box3().setFromCenterAndSize(v(center),v(size))})

/**
 * Intersect the ray with the object in its own coordinate system. The shape
 * the visitor can touch is independent of the small accessible marker. These
 * simple volumes also keep pointer hover cheap on high-poly buildings.
 */
export class Sight {
 private zones:Zone[]=[]
 private bench:Zone
 private bridge?:Object3D
 private cast=new Raycaster()
 private cursor=new Vector2()
 private local=new Ray()
 private point=new Vector3()

 constructor(private t:Travel){
  const add=(frame:Object3D,hits:Hit[],span:number,building?:House,room?:House)=>{
   frame.updateWorldMatrix(true,false)
   const zone={local:frame.matrixWorld.clone().invert(),hits,span,building,room}
   this.zones.push(zone)
   return zone
  }
  const {scene,moth}=t.world
  this.bridge=scene.getObjectByName('Lantern Bridge')
  const sign=scene.getObjectByName('Willow fork')!
  const boards=sign.children.slice(0,3).map((label,i)=>{
   const s=i===1?1:-1
   return box('goto-'+['library','cottage','mill'][i],[label.position.x+s*.088,label.position.y,.173],[i===1?1.23:1.41,.35,.18])
  })
  add(sign,[...boards,box('map',[0,2.58,0],[.66,.88,.57]),box('map',[0,.55,0],[.25,1.15,.25])],10)
  const seat=scene.getObjectByName('In memory of three cities')!
  this.bench=add(seat,[
   box('read-timeline',[0,.86,-.398],[1.54,.214,.125]),
   box('read-timeline',[.48,.54,.02],[.39,.13,.4]),
   box('rest-river',[0,.59,0],[2.2,1.15,.76])
  ],10)
  add(scene,lamps.map((at,i)=>box('chime-'+i,at,i<4?[.885,1.51,.69]:[.5,.79,.5])),17.5)

  const exteriors:Partial<Record<House,Hit[]>>={
   library:[1,2,3].map(i=>{
    const [x,,z]=plans.library.anchors!['Planter'+i]
    return box('garden',[x,.61,z],[1.05,1.36,.87])
   }),
   post:[box('read-contact',[-1.38,1,.59],[1.04,2,.91])],
   mill:[box('wheel',plans.mill.pivots!.Wheel,[3.64,3.58,1.14])],
   tea:[box('tea',plans.tea.anchors!.Tea,[2.1,1.2,1.5])],
   shrine:[box('shrine',[0,1.63,-.66],[2.71,2.95,2.32])],
   tree:[box('door-tree',plans.tree.anchors!.Seal,[1.45,1.08,.62])]
  }
  const interiors:Partial<Record<House,Hit[]>>={
   cottage:[
    box('bellows',[-2.42,.465,-4.473],[.72,.571,.44]),
    box('bellows',[-1.72,.737,-4.80],[1.1,.899,.558]),
    box('paint',[1.82,1.01,-4.65],[2.36,1.45,1.35]),
    box('music',[-2.63,1.39,-3.1],[1.08,1.52,1.01])
   ],
   library:[
    box('read-contributions',[-2.65,1.61,-5.16],[4.01,3.1,1.15]),
    box('read-projects',[-.38,.83,-4.66],[1.75,.85,1.22]),
    box('chess',[-2.62,.86,-2.12],[1.8,.59,1.8])
   ],
   mill:[
    box('mill',[-1.92,1.56,-4.58],[2.73,2.5,1.43]),
    box('arm',[1.525,1.669,-4.681],[1.67,1.63,.65]),
    box('read-lab',[2.46,.889,-4.4],[.79,.27,.61])
   ],
   observatory:[
    box('sky',[-1.55,1.65,-4.75],[2.75,2.03,1.06]),
    box('read-awards',[1.78,1.59,-4.61],[2.24,2.35,1.53])
   ],
   post:[box('read-contact',[-.22,1.05,-3.12],[2.58,.84,1.48])],
   tree:[box('tree',[.07,1.22,-3.94],[1.83,1.44,1.31])]
  }
  for(const id of Object.keys(plans) as House[]){
   const [x,z,y,rotation]=places[id].house
   const local=new Matrix4().makeRotationY(rotation).setPosition(x,y,z).invert()
   if(id==='observatory'){
    // Same tilt and position as the large exterior instrument. A narrow
    // oriented box follows its projecting end without covering the dome.
    const pivot=plans.observatory.pivots!.Telescope
    const tube=new Matrix4().makeRotationZ(.46).setPosition(...pivot).invert().multiply(local)
    this.zones.push({local:tube,building:id,span:24,hits:[box('sky',[2.69,0,0],[3.96,2,2.02])]})
   }
   const hits=exteriors[id]??[]
   if(plans[id].inside){
    hits.push(box('door-'+id,[0,1.14,.04],[1.56,2.36,.53]))
    this.zones.push({local,room:id,hits:[...(interiors[id]??[]),box('through',[0,1.14,0],[1.36,2.39,.28])],span:8})
   }
   this.zones.push({local,building:id,hits,span:15})
  }
 }

 at(x:number,y:number,precise:boolean){
  const t=this.t
  this.cast.far=Infinity
  this.cast.setFromCamera(this.cursor.set(x/innerWidth*2-1,1-y/innerHeight*2),t.world.camera)
  let key:string|undefined
  let distance=Infinity
  const ray=this.cast.ray
  const prop=t.life?.pick(ray)
  if(t.upper)return prop?.id
  if(prop){key=prop.id;distance=prop.distance}
  const moth=t.world.moth.hit(ray)
  if(moth<Math.min(10,distance)){distance=moth;key='cat'}
  if(!t.room&&!t.rest){
   const sail=t.world.sail.hit(ray)
   if(sail<Math.min(11,distance)){key='sail-boat';distance=sail}
  }
  if(t.room){
   // The leaf swings almost perpendicular to the opening. Intersect the
   // actual hinges, planks, brass studs and handle in their open pose.
   const door=t.world.structures.inside.get(t.room)?.getObjectByName('Door')
   if(door){
    const hit=this.cast.intersectObject(door,true)[0]
    if(hit)return 'through'
   }
  }
  if(!t.room&&!t.rest&&(t.id==='lake'||t.id==='bridge')&&ray.direction.y<-.03){
   const d=-ray.origin.y/ray.direction.y
   const {x,z}=ray.at(d,this.point)
   if(d<Math.min(distance,16)&&(t.id==='lake'?pond(x,z)<-.12:x>1.04&&x<10.8&&shore(x,z)<-.1)){
    key='fish';distance=d
   }
  }
  if(!t.room&&t.world.stars&&t.light>.64&&ray.direction.y<-.001&&(t.id==='bridge'||t.id==='lake')){
   const d=-ray.origin.y/ray.direction.y
   const {x,z}=ray.at(d,this.point)
   const lake=t.id==='lake'
   const dx=lake?x-24.62:z-.53,dz=lake?z+12.94:8.31-x
   if(d<Math.min(distance,16)&&Math.abs(dx)<3.31&&Math.abs(dz)<2.68){
    key='fish-reflection';distance=d
   }
  }
  for(const zone of this.zones){
   if(t.room!==zone.room)continue
   const ray=this.local.copy(this.cast.ray).applyMatrix4(zone.local)
   if(zone.building&&(ray.origin.z<.05||!t.world.structures.outside.has(zone.building)))continue
   if(ray.origin.length()>zone.span+6)continue
   for(const {box,action} of zone.hits){
    // At the fork the portrait lens is just under the far bell. A ray
    // leaving its padded volume belongs to the sign visible beyond it.
    if(action.startsWith('chime-')&&box.containsPoint(ray.origin))continue
    const p=ray.intersectBox(box,this.point)
    if(!p)continue
    // A padded desk target can come right up to the camera when we
    // turn. An unobstructed view through the arch always belongs to it.
    if(action==='through'&&ray.direction.z>0)return action
    const d=p.distanceTo(ray.origin)
    if(t.room&&t.facingDoor&&d<.46)continue
    if(d>zone.span||d>=distance||(prop&&d+.5>=prop.distance))continue
    distance=d
    key=zone.building&&zone.building!==t.id&&d>5.5?'goto-'+zone.building:action
   }
  }
  // The geometric seat can hide its own little book and plaques.
  if(key==='rest-river'){
   const seat=this.bench,ray=this.local.copy(this.cast.ray).applyMatrix4(seat.local)
   if(ray.intersectsBox(seat.hits[0].box)||(ray.origin.z>0&&ray.intersectsBox(seat.hits[1].box)))key='read-timeline'
  }
  // The walking surface goes all the way down under the pier. A visitor
  // can still see the brook between its legs. Test the real timber before
  // offering the water, including on hover. Lamps and Moth win up close.
  const pier=t.id==='bridge'&&(key==='fish'||key==='fish-reflection')
  if(pier&&this.bridge){
   this.cast.far=distance
   if(this.cast.intersectObject(this.bridge,true).length)return
  }
  if(!precise||t.room)return key
  // Never pathfind to a point seen through a solid façade. Only do this
  // per-triangle query for a click or tap, never during movement or hover.
  this.cast.far=Math.min(42,distance+.38)
  for(const [id,group] of t.world.structures.outside){
   if(!group.visible||group.position.distanceTo(this.cast.ray.origin)>this.cast.far+12)continue
   const hit=this.cast.intersectObject(group,true).find(h=>{
    for(let n:Object3D|null=h.object;n;n=n.parent)if(!n.visible)return false
    return true
   })
   if(!hit||hit.distance>=distance-.29)continue
   // A stone sill, lamp or glazed pane on the object itself shouldn't
   // steal a click from the door, planter or teapot immediately behind it.
   if(key&&distance-hit.distance<1.26)continue
   distance=hit.distance
   key=t.id===id||distance>17?'blocked':'goto-'+id
   if(hit.object.name==='Door')key=id!==t.id&&distance>5.5?'goto-'+id:'door-'+id
   if(id==='observatory'&&hit.object.name==='Telescope')key=t.id===id?'sky':'goto-observatory'
  }
  if(key){
   const floor=t.paths.ground(this.cast.ray,distance-.55,pier)
   if(floor)return
  }
  return key
 }
}
