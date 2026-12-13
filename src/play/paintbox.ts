// Pigments and parts are kept in their original order in a saved painting.
export const pigments = [
  ['Vermilion', '#e54832'],
  ['Marigold', '#ffb62e'],
  ['Leaf green', '#83b73e'],
  ['Kingfisher', '#00abac'],
  ['Indigo', '#2854b7'],
  ['Wisteria', '#9165c7'],
  ['Rose', '#ec6894'],
  ['Porcelain', '#fff7dc'],
] as const

export const parts = ['sky', 'willow', 'roofs', 'bridge', 'water', 'boat'] as const
export type Part = typeof parts[number]

export const titles: Record<Part,string> = {
  sky: 'Sky',
  willow: 'Willow leaves',
  roofs: 'Cottage roofs',
  bridge: 'Bridge',
  water: 'Brook',
  boat: 'Sailboat',
}

export const original: Record<Part,string> = {
  sky: '#77b2cd',
  willow: '#83a44a',
  roofs: '#be6954',
  bridge: '#c28556',
  water: '#459da7',
  boat: '#ffe7bc',
}

// Lines stay attached to the piece in its own coordinates, even if the boat
// sails away from the place where the visitor marked it. Values are 0.25 mm.
export type Mark = { part: Part; colour: number; line?: number[] }
export type Finish = { colour: number; marks: Mark[] }
export const paintKey = 'willow.brook.easel.1'
export const precision = 4000
const isIndex = (n:unknown, max:number):n is number =>
  typeof n === 'number' && Number.isInteger(n) && n >= 0 && n < max

function valid(mark: Mark) {
  if (!mark || !parts.includes(mark.part) || !isIndex(mark.colour,pigments.length)) return false
  if (mark.line === undefined) return true
  const l = mark.line
  return Array.isArray(l) && l.length >= 2 && !(l.length % 2) &&
    l.every(n => Number.isInteger(n) && Math.abs(n) <= precision)
}

function parse(value:string|null):{marks:Mark[];index:number;floor:number}|undefined {
  if (!value) return
  try {
    const parsed = JSON.parse(value)
    const marks:Mark[] = parsed.marks
    const floor = parsed.floor ?? 0
    if (Array.isArray(marks) && isIndex(parsed.index, marks.length + 1) && isIndex(floor,parsed.index+1) && marks.every(valid))
      return { marks, index: parsed.index, floor }
  } catch { /* A damaged drawing must never keep the cottage from opening. */ }
}

// Keep the most recent edits undoable across visits. Older strokes can be
// dropped only when an opaque wash covers them on every reachable page.
function compact(marks:Mark[],floor:number) {
  const cut=Math.max(floor,marks.length-96)
  if(cut===floor)return {marks,floor}
  const covered = new Set<Part>(), keep:Mark[] = []
  for (let i=cut-1;i>=0;i--) {
    const mark=marks[i]
    if (!covered.has(mark.part)) keep.push(mark)
    if (!mark.line) covered.add(mark.part)
  }
  return {marks:keep.reverse().concat(marks.slice(cut)),floor:keep.length}
}

export class Painting {
  private marks:Mark[] = []
  private index = 0
  private floor = 0
  private written:string|null = null
  private local = true
  revision = 0
  constructor(){ this.refresh() }

  get saved(){return this.local}
  get canUndo(){return this.index>this.floor}
  get canRedo(){return this.index<this.marks.length}
  get last(){return this.marks[this.index-1] as Mark|undefined}
  get filled(){return this.index>0}
  read(part:Part):Finish {
    const marks:Mark[]=[]
    let colour=-1
    for(let i=this.index-1;i>=0;i--){
      const m=this.marks[i]
      if(m.part!==part)continue
      if(!m.line){colour=m.colour;break}
      marks.push(m)
    }
    return {colour,marks:marks.reverse()}
  }

  refresh() {
    if(!this.local)return false
    try{
      const value=localStorage.getItem(paintKey)
      if(value===this.written)return false
      this.written=value
      const page=parse(value)
      if(!page)return false
      this.marks=page.marks
      this.index=page.index
      this.floor=page.floor
      this.revision++
      return true
    }catch{this.local=false;return false}
  }
  private keep(){
    this.revision++
    try{
      this.written=JSON.stringify({marks:this.marks,index:this.index,floor:this.floor})
      localStorage.setItem(paintKey,this.written)
      this.local=true
    }catch{this.local=false}
  }
  add(mark:Mark) {
    if(!valid(mark))return false
    this.refresh()
    const prior=this.read(mark.part)
    if(!mark.line&&!prior.marks.length&&prior.colour===mark.colour)return false
    const copy=mark.line?{...mark,line:mark.line.slice()}:{...mark}
    const next=compact([...this.marks.slice(0,this.index),copy],this.floor)
    this.marks=next.marks
    this.floor=next.floor
    this.index=this.marks.length
    this.keep()
    return true
  }
  step(direction:-1|1) {
    if(this.refresh())return
    if(direction===-1?!this.canUndo:!this.canRedo)return
    const mark=this.marks[this.index+(direction===-1?-1:0)]
    this.index+=direction
    this.keep()
    return mark
  }
}
