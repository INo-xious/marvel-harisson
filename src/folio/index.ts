export { mountFolio } from './reader'

export type Actions = {
  navigate: (path:string)=>void
  close:()=>void
  touch:(e?:MouseEvent)=>string|undefined
  point:()=>void
}
