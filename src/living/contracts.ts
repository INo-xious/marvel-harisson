import type {Group,Ray} from 'three'
import type {House, Vec} from '../geo'
import type {Valley} from '../world/valley'
export type Upper='attic'|'gallery'|'cellar'|'crown'
export type Floor=House|Upper
export type Rect=[number,number,number,number]
/** All points are local to this floor. The host places and hides upstairs groups. */
export type Pose={eye:Vec,target:Vec,fov?:number}
export interface UpperFloor {
 house:House
 title:string
 height:number
 group:Group
 /** Overrides the downstairs eaves for open upper floors or underground rooms. */
 rainCover?:Rect|'all'
 /** Walkable, feet/padding already inset (union). Obstacles via block() are physical bounds. */
 areas:Rect[]
 spawn:Pose
 /** Where to look on pressing the exit direction button upstairs. */
 exit:Pose
 eyeHeight?:number
}
export interface Prop {
 floor:Floor|'outside'
 /** Unique short DOM-safe key */
 id:string
 label:string|(()=>string)
 center:Vec
 size:Vec
 /** Optional location of the diamond */
 pin?:Vec|false
 reach?:number
 /** Optional mesh intersection in world space after the bounds test. */
 surface?:(ray:Ray)=>number
 enabled?:()=>boolean
 act:()=>void
}
export interface Focus {
 title:string
 posture?:import('../world/posture').Posture
 pose:Pose|(()=>Pose)
 /** If omitted a plain return control will be added */
 setup?:(root:HTMLElement,close:()=>void)=>(()=>void)|void
 frame?:(dt:number)=>void
 end?:()=>void
 /** Pass through free look when seated */
 look?:boolean
 lookBounds?:Rect
}
export interface HouseHost {
 world:Valley
 readonly level:Floor|undefined
 readonly still:boolean
 readonly rain:number
 readonly night:boolean
 prop:(p:Prop)=>void
 block:(level:Floor,rect:Rect)=>void
 floor:(id:Upper,plan:UpperFloor)=>void
 go:(where:Upper|'down')=>void
 focus:(config:Focus)=>void
 close:()=>void
 notify:(message:string)=>void
 collect:(id:string,label:string,detail:string)=>boolean
 has:(id:string)=>boolean
 time:(phase:'morning'|'evening')=>void
 audio:()=>AudioContext|undefined
 sound:(enabled?:boolean)=>boolean
 redraw:()=>void
}
