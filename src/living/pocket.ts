export type Token={id:string,label:string,detail:string}
const prefix='willow.brook.satchel.1.'
const glass='willow.brook.glass.1'
const valid=(value:unknown):value is Token=>{
 if(!value||typeof value!=='object')return false
 const t=value as Token
 return typeof t.id==='string'&&/^[a-z0-9-]{1,64}$/.test(t.id)&&
     typeof t.label==='string'&&t.label.length<90&&typeof t.detail==='string'&&t.detail.length<800
}
/** Separate records keep a find in one tab from undoing a find in another.
 * The items are descriptions only, never actions or injected markup. */
export class Pocket{
 readonly items=new Map<string,Token>()
 light=false
 private jade=false
 private lenses=true
 get goggles(){return this.lenses&&this.items.has('glassfin-goggles')}
 set goggles(on:boolean){
  this.lenses=on
  try{localStorage.setItem('willow.mooncap.goggles.1',on?'on':'off')}catch{}
 }
 get mint(){return this.jade&&this.items.has('moon-leaf')}
 set mint(use:boolean){
  this.jade=use&&this.items.has('moon-leaf')
  try{localStorage.setItem(glass,this.jade?'jade':'amber')}catch{/* available until the tab closes */}
 }
 constructor(){
  this.items.set('lantern',{id:'lantern',label:'Hand lantern',detail:'Light the path at dusk. Its amber glow reveals a trail of small brass leaves.'})
  try{
   this.lenses=localStorage.getItem('willow.mooncap.goggles.1')!=='off'
   this.jade=localStorage.getItem(glass)==='jade'
   for(let i=0;i<localStorage.length;i++){
    const key=localStorage.key(i)
    if(key?.startsWith(prefix))this.load(key,localStorage.getItem(key))
   }
  }catch{/* Private visits retain finds in memory. */}
  addEventListener('storage',e=>{
   if(e.key?.startsWith(prefix))this.load(e.key,e.newValue)
  })
 }
 private load(key:string,value:string|null){
  if(!value||value.length>1300)return
  try{
   const data:unknown=JSON.parse(value)
   if(valid(data)&&prefix+data.id===key&&data.id!=='lantern')this.items.set(data.id,data)
  }catch{/* Ignore one damaged keepsake. */}
 }
 find(id:string,label:string,detail:string){
  if(this.items.has(id))return false
  const item={id,label,detail}
  if(!valid(item))return false
  this.items.set(id,item)
  try{localStorage.setItem(prefix+id,JSON.stringify(item))}catch{/* keep for this visit */}
  return true
 }
}
