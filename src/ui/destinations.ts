import {places,isHouse} from '../geo'
import {glyph,type Icon} from './glyphs'
import type {Travel} from '../world/travel'
export const btn=(act:string,title:string,icon?:Icon)=>`<button data-do="${act}">${icon?glyph(icon):''}${title}</button>`
const smallBtn=(act:string,title:string,short:string)=>btn(act,`<span class="room-long">${title}</span><span class="room-short">${short}</span>`)
const link=(path:string,title:string)=>`<a href="#${path}">${title}</a>`
type Panel=[string,string,string?]
export function destination(t:Travel):Panel{
 const {id,room,rest,world:w}=t
 const title=places[id].title
 if(t.boat&&t.life)return t.life.boatPanel()
 if(t.life?.meadow.near)return t.life.meadow.panel()
 if(t.upper==='cellar'&&t.life)return t.life.underground.panel()
 if(t.life?.sluice.near)return t.life.sluice.panel()
 if(t.upper)return [t.inside.plan?.title??'',t.life?.upperActions()??'']
 if(!room&&!rest&&isHouse(id)&&w.missing.has(id))return [title,btn('retry-house','Try again')+btn('map','Open map'),'This building couldn’t load.']
 const enter=btn('enter','Go inside')
 const fish=btn('fish','Fish here')
 const tea=btn('tea','Brew tea')
 const sky=btn('sky','Use the telescope')
 const repair=btn('mill',w.repaired?'Turn the pipes':'Fix the pipes')
 const timeline=link('timeline','My timeline')
 const letter=link('contact','Write to me')
 if(rest){
  switch(rest){
   case 'bridge':return ['',fish,w.stars&&t.light>.64?'The moon koi follows the River Fish.':'']
   case 'river':return ['',btn('whistle','Whistle')+timeline]
   case 'observatory':return ['',sky]
   case 'tea':return ['',tea]
   case 'lake':return ['',btn('skip','Skip a stone')+fish,'Tap the water, or aim with the arrows and press Enter.']
  }
 }
 if(room){
  switch(room){
   case 'cottage':return ['By the fire',smallBtn('paint','Paint the brook','Paint')+btn('cat',w.moth.here?'Pet Moth':'Call Moth')+smallBtn('music','Gramophone','Music')]
   case 'library':return ['The reading room',link('projects','My projects')+link('contributions','Open source')+btn('chess','Play chess')+btn('nursery','Indoor nursery')]
   case 'mill':return ['At the workbench',repair+(w.structures.workbench?btn('arm','Try the arm'):'')+link('lab','Robotics')]
   case 'observatory':return ['Under the dome',sky+link('awards','Awards')+link('resume','Résumé')]
   case 'post':return ['The letter desk',letter+link('resume','Résumé')]
   case 'tree':return ['Inside the roots',btn('tree','Read the keepsake')+btn('room-crown','Climb the stairs')]
   case 'tea':return ['By the water',tea]
   case 'shrine':return ['The old stones',btn('shrine','Visit the guardian')]
  }
 }
 switch(id){
  case 'forest':return [title,t.mode==='walk'?btn('goto-bridge','Find the bridge'):'']
  case 'bridge':{
   const engine=link('projects/marveious-style-engine','chess engine')
   const welcome='I’m Marvel Harisson. I build household robots with Ri-one. I wrote the library’s '+engine+'.'
   const cat=btn('cat',!w.moth.here?'Call Moth':w.moth.trust?'Pet Moth':'Meet the cat')
   return [title,fish+cat+(w.sail.painted?btn('sail-boat',w.sail.sunk?'Relaunch boat':'Take the helm'):'')+(w.stars&&t.light>.64?btn('rest-bridge','River Fish'):''),t.mode==='tour'?welcome:'']
  }
  case 'signpost':return [title,link('about','About me')+btn('map','See the map')+btn('goto-cottage','Find the cottage')]
  case 'cottage':return [title,enter+btn('paint','Paint the brook')+link('about','About me')]
  case 'library':return [title,btn('garden','Tend the garden')+enter+link('projects','Projects')]
  case 'river':return [title,btn('rest-river','Take a seat')+timeline+(t.life?.has('paper-crane')||t.life?.has('river-post')?btn('follow-river','Follow the bank'):'')]
  case 'mill':return [title,btn('wheel','Play the wheel')+btn('enter',w.repaired?'Go inside':'Fix the pipes inside')+link('lab','Robotics')]
  case 'observatory':return [title,sky+enter+btn('rest-observatory','Valley view')]
  case 'post':return [title,letter+btn('enter','Visit the letter desk')]
  case 'outlook':return ['Across the brook',link('about','View portfolio')+btn('goto-cottage','Find the cottage')]
  case 'shrine':return [title,btn('shrine','Visit the guardian')+(w.restored?btn('goto-tree','Find the tree'):'')]
  case 'tree':return [title,w.restored?enter:btn('tree','Check the door')+btn('goto-shrine','Find the shrine')]
  case 'tea':return [title,tea+btn('rest-tea','Sit down')]
  case 'lake':return [title,fish+btn('rest-lake','Skip stones')+btn('row-boat','Row the boat'),w.stars&&t.light>.64?'A silver wake cuts across the water.':'']
 }
}
