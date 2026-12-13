import type {House, Place} from '../geo'
export type ReadingSpot = {place:Place, room?:House, upstairs:boolean}
export { mountFolio } from './reader'

export type Actions = {
  spot?: ReadingSpot
  find: (id:Place)=>void
  navigate: (path:string)=>void
  close:()=>void
  touch:(e?:MouseEvent)=>string|undefined
  point:()=>void
}
