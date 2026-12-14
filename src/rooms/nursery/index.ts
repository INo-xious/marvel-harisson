import { Box3, type Group, type Mesh, Ray, Vector3 } from 'three'
import { clamp } from '../../geo'
import type { HouseHost } from '../../living/contracts'
import { tap, type Tick } from '../fittings'
import { group } from '../timber'
import { freeCan } from './copper'
import { bouquet, plot, type Gesture, type Plot } from './flowers'
import { NurseryPanel, type Option } from './panel'
import { read, rows, save, sites, species, vase, view, type Plant, type Row, type Site } from './sites'
import { marker, water } from './watering'

const plurals:Record<Plant,string>={cosmos:'cosmos',marigold:'marigolds',moonflower:'moonflowers',crystal:'crystal lilies'}
const kind=(name:Plant)=>name==='crystal'?'Crystal lily':capital(name)
const capital=(text:string)=>text[0].toUpperCase()+text.slice(1)
const remove=(mesh?:Mesh)=>{mesh?.removeFromParent();mesh?.geometry.dispose()}

export function nursery(host:HouseHost,library:Group,ticks:Tick[]){
  const room=group('The indoor nursery',library)
  const state=read()
  const plots=new Map<Site,Plot>()
  const can=freeCan(library),pour=water(host,room,can)
  let jar=bouquet(host,room,state.flowers)
  let night=host.night
  let seated=false
  function plant(site:Site){
    remove(plots.get(site)?.mesh)
    const next=plot(host,room,site,state)
    if(next)plots.set(site,next)
    else plots.delete(site)
    return next
  }
  function arrange(){
    remove(jar)
    jar=bouquet(host,room,state.flowers)
  }
  for(const site of sites)plant(site)
  function updateLight(){
    if(night===host.night)return
    night=host.night
    for(const row of ['tray','pot'] as const)for(const site of rows[row]){
      if(state[row][site.slot]?.plant==='moonflower')plant(site)
    }
    if(state.flowers.includes('moonflower'))arrange()
  }
  ticks.push(()=>{if(!seated)updateLight()})

  const first=(row:Row,n:number)=>rows[row][Math.max(n,0)]
  const dryTray=()=>first('tray',state.tray.findIndex(p=>p&&!p.ready))
  const emptyPot=()=>{
    const empty=state.pot.indexOf(null)
    return first('pot',empty<0?state.pot.findIndex(p=>p?.ready):empty)
  }

  const hasCutting=()=>host.has('crystal-cutting')&&!state.pot.some(p=>p?.plant==='crystal')
  const windowsill=()=>hasCutting()&&state.pot.includes(null)
  function tend(start:Site,moon=false,vaseView=false){
    updateLight()
    let site=start
    let resow=false
    let panel:NurseryPanel
    let ring:Mesh|undefined
    let film:{time:number,duration:number,action:Gesture,plot?:Plot}|undefined
    let note=''
    const available=()=>host.has('moon-seeds')

    function choose(next:Site){
      if(film)return
      site=next
      note=''
      moon=resow=vaseView=false
      show()
    }
    function change(row:Row){
      if(row==='pot'&&(state.cutting||windowsill()))choose(emptyPot())
      else if(row==='tray')choose(dryTray())
      else choose(first(row,row==='pot'||row==='citrus'?2:0))
    }

    // Commit before the first frame. Closing a focus or hiding the tab
    // cannot leave a half-grown plant or a watering can over the walkway.
    function animate(action:Gesture,repeat=false){
      save(state)
      let plantArt:Plot|undefined
      if(!repeat)plantArt=(action==='cut'||action==='lift')?plots.get(site):plant(site)
      if(action==='water')pour.begin()
      else tap(host.audio(),action==='cut'?711:352,.115,.021)
      film={time:0,duration:action==='water'?1.672:action==='cut'?.821:.576,action,plot:plantArt}
      plantArt?.begin(action)
      panel.working(true)
      resow=moon=false
      advance(host.still?2:0)
    }
    function advance(dt:number,closing=false){
      if(!film)return
      const progress=clamp((film.time+=dt)/film.duration)
      const {action,plot}=film
      if(action==='water')pour.frame(site,progress)
      plot?.frame(action==='water'?clamp((progress-.37)/.629):progress)
      if(progress<1)return
      plot?.finish()
      if(action==='lift'||action==='cut')plant(site)
      if(action==='cut')arrange()
      pour.reset()
      film=undefined
      if(!closing){
        panel.working(false)
        show()
      }
    }
    function waterHere(){
      if(film)return
      const {row,slot}=site
      note=''
      let wet=false
      if(row==='tray'||row==='pot'){
        const patch=state[row][slot]
        if(!patch){
          note=row==='tray'?'Sow a tray first.':'Plant a seedling first.'
          show()
          return
        }
        wet=patch.ready
        patch.ready=true
        if(patch.plant==='crystal'&&!wet)host.collect('crystal-bloom','Crystal lily','A lily from the flooded garden opened in the greenhouse. The facets catch the light even after dusk.')
      }else{
        wet=state[row][slot]
        state[row][slot]=true
      }
      animate('water',wet)
    }

    function show(){
      const {row,slot}=site
      const options:Option[]=[]
      const add=(name:string,label:string,run:()=>void)=>options.push({name,label,run})
      let detail=''
      if(vaseView){
        remove(ring)
        ring=undefined
        const kinds=Array.from(new Set(state.flowers.map(p=>plurals[p])))
        const flowers=kinds.length?capital(kinds.join(' · ')):'Cut flowers from a window pot.'
        add('back','Return to the trays',()=>choose(rows.tray[0]))
        panel.display(site,{heading:'The vase',detail:flowers,options},true)
        host.redraw()
        return
      }
      if(row==='tray'){
        const bed=state.tray[slot]
        if(!bed||resow||moon&&bed.plant!=='moonflower'){
          const varieties=moon?['moonflower'] as const:species
          detail=bed?'Replace the '+plurals[bed.plant]+' in this tray?':'Choose seeds for the six cells.'
          for(const kind of varieties){
            if(kind==='moonflower'&&!available())continue
            add('sow-'+kind,'Sow '+plurals[kind],()=>{
              if(kind==='moonflower'&&!available())return
              state.tray[slot]={plant:kind,count:6,ready:false}
              note=''
              animate('sow')
            })
          }
          if(bed)add('cancel','Keep this tray',()=>choose(site))
        }else{
          const held=state.cutting
          const count=bed.count
          detail=bed.ready?count+' '+bed.plant+(count===1?' seedling':' seedlings'):capital(bed.plant)+' seeds'
          if(!bed.ready)add('water','Water the tray',waterHere)
          else if(!held)add('lift','Lift a seedling',()=>{
            state.cutting=bed.plant
            if(!--bed.count)state.tray[slot]=null
            note=''
            animate('lift')
          })
          if(held){
            detail=capital(held)+' seedling in hand'
            add('choose-pot','Choose a pot',()=>choose(emptyPot()))
          }
          if(!held)add('reseed','Change seeds',()=>{resow=true;note='';show()})
        }
        if(!bed&&state.cutting){
          detail=capital(state.cutting)+' seedling in hand'
          options.splice(0)
          add('choose-pot','Choose a pot',()=>choose(emptyPot()))
        }
      }else if(row==='pot'){
        const pot=state.pot[slot],held=state.cutting
        if(!pot&&held){
          detail=capital(held)+' seedling in hand'
          add('plant','Plant the seedling',()=>{
            state.pot[slot]={plant:held,ready:false,count:1}
            state.cutting=null
            note=''
            animate('plant')
          })
        }else if(!pot){
          detail='A pot of fresh soil.'
          if(hasCutting()){
            detail='The lily cutting is still damp from Mooncap Hollow.'
            add('root-lily','Plant the crystal lily',()=>{
              if(!hasCutting())return
              state.pot[slot]={plant:'crystal',ready:false,count:1}
              note=''
              animate('plant')
            })
          }
          if(state.flowers.length)add('view-vase','See the vase',()=>{vaseView=true;show()})
          add('get-seedling','Find a seedling',()=>{
            choose(first('tray',state.tray.findIndex(v=>v?.ready)))
          })
        }else if(!pot.ready){
          detail=pot.plant==='crystal'?'The cutting needs water.':kind(pot.plant)+' seedling'
          add('water','Water the roots',waterHere)
        }else{
          detail=pot.plant==='moonflower'&&!host.night?'Moonflower buds open at dusk.':kind(pot.plant)+' in bloom'
          add('cut','Cut for the vase',()=>{
            state.flowers=[...state.flowers,pot.plant].slice(-5)
            state.pot[slot]=null
            note='The flowers are in the vase on the bench.'
            animate('cut')
          })
        }
      }else{
        const wet=state[row][slot]
        detail=row==='basket'?(wet?'Pink flowers trail over the rim.':'A hanging vine under glass.'):
          (wet?'Fresh citrus blossom':'A young citrus tree')
        add('water',wet?'Water again':row==='basket'?'Water the vine':'Water the tree',waterHere)
      }
      remove(ring)
      ring=marker(host,room,site)
      panel.display(site,{heading:site.name,detail:note||detail,options})
      host.redraw()
    }

    host.focus({
      title:'Indoor nursery',
      pose:()=>view(site,vaseView),
      setup(root,close){
        seated=true
        panel=new NurseryPanel(host,room,root,site,{select:choose,change,can:waterHere,vase:()=>{vaseView=true;show()},close})
        show()
        panel.project()
        return ()=>{
          advance(2,true)
          remove(ring)
          panel.dispose()
          seated=false
        }
      },
      frame(dt){
        advance(host.still?2:dt)
        if(!film&&night!==host.night){updateLight();show()}
        panel.project()
      }
    })
  }
  host.prop({id:'nursery',floor:'library',label:'Indoor nursery',
    center:[2.935,.836,-4.382],pin:[2.791,1.242,-4.184],size:[2.42,.09,.91],reach:5.72,
    act:()=>tend(state.cutting||windowsill()?emptyPot():dryTray())})
  host.prop({id:'nursery-lily',floor:'library',label:'Crystal lily cutting',pin:false,
    center:[2.596,1.27,-1.059],size:[.032,.041,.031],surface:()=>Infinity,
    enabled:()=>host.has('crystal-cutting'),act:()=>{
      const slot=state.pot.findIndex(p=>p?.plant==='crystal')
      tend(slot<0?emptyPot():first('pot',slot))
    }})
  host.prop({id:'nursery-can',floor:'library',label:'Use the watering can',
    center:[3.929,1.099,-4.227],size:[.694,.51,.434],pin:false,act:()=>tend(dryTray())})
  host.prop({id:'nursery-vase',floor:'library',label:'View the cut flower vase',
    center:[vase[0],vase[1]+.232,vase[2]],size:[.242,.517,.291],pin:false,
    act:()=>tend(rows.tray[0],false,true)})
  host.prop({id:'nursery-moon',floor:'library',label:'Sow moonflowers',
    center:[2.794,.849,-4.057],size:[.038,.03,.04],pin:false,surface:()=>Infinity,
    enabled:()=>host.has('moon-seeds'),act:()=>{
      const slot=state.tray.findIndex(p=>p?.plant==='moonflower')
      tend(first('tray',slot<0?state.tray.indexOf(null):slot),true)
    }})
  // Split the tall tray targets at the pot labels. The viewer can reach
  // through the air above the left rim and touch the vase just behind it.
  library.updateWorldMatrix(true,false)
  const local=library.matrixWorld.clone().invert(),testRay=new Ray(),point=new Vector3()
  function trayHit(item:Site){
    const [x,,z]=item.at
    const volume=(cx:number,cy:number,cz:number,w:number,h:number,d:number)=>
      new Box3().setFromCenterAndSize(new Vector3(cx,cy,cz),new Vector3(w,h,d))
    const base=volume(x,.961,z,.838,.257,.631)
    const label=volume(x,1.163,z-.242,.211,.35,.068)
    const shoots=volume(x,1.123,z,.676,.276,.428)
    return (ray:Ray)=>{
      testRay.copy(ray).applyMatrix4(local)
      let distance=Infinity
      for(const box of [base,label,shoots]){
        if(box===shoots&&!state.tray[item.slot]?.ready)continue
        if(testRay.intersectBox(box,point))distance=Math.min(distance,testRay.origin.distanceTo(point))
      }
      return distance
    }
  }
  for(const item of sites){
    const {row,slot,center,size}=item
    const pin=row==='tray'||slot!==(row==='basket'?0:2)?false:center
    host.prop({
      id:'nursery-'+row+'-'+(slot+1),floor:'library',label:item.name,
      center,size,pin,reach:4.42,surface:row==='tray'?trayHit(item):undefined,act:()=>tend(item)
    })
  }
}
