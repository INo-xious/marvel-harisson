import type { Group } from 'three'
import { clamp, smooth, TAU, type House, type Vec } from '../geo'
import type { HouseHost } from '../living/contracts'
import { P } from '../world/mesh'
import { glyph } from '../ui/glyphs'
import { Fittings, tap } from './fittings'
import { brass, cedar, dark, maple, parchment, gilt, group, quarter, teal, Timber, walnut, berry, green, cream } from './timber'

type Find='music'|'maple'|'pencils'|'compass'|'seeds'|'gears'|'wax'|'stars'
type Desk={name:string,at:Vec,yaw?:number,w:number,contents:Find[]}
type Keepsake=[id:string,label:string,detail:string]
const objects:Record<Find,{line:string,find?:Keepsake}>={
  music:{line:'The lark’s song    C · E · G · A · G',find:['piano-page','The lark’s song','Play C, E, G, A, G on the attic piano. On a keyboard, use A, D, G, H, G.']},
  maple:{line:'A red maple seed with one wing.',find:['pressed-maple','Maple key','A little wing folded in the library desk. The ladder by the books leads to the roof garden.']},
  pencils:{line:'Worn down to their last inch.'},
  compass:{line:'A pocket compass. The bridge lies to the south.'},
  seeds:{line:'Moonflowers wait for night to open.'},
  gears:{line:'A gear from the workshop below the mill.'},
  wax:{line:'Sealing wax and a brass stamp.'},
  stars:{line:'Follow the River Fish to find the moon koi.'}
}

// Coordinates are along each tabletop's front edge, through the drawer pulls.
const desks:Partial<Record<House,Desk[]>>={
  cottage:[
    {name:'easel',at:[1.829,.637,-4.4405],w:2.214,contents:['music','pencils','wax']},
    {name:'side',at:[2.476,.469,-1.741],yaw:-quarter,w:1.773,contents:['seeds','pencils','compass']},
    {name:'gramophone',at:[-2.774+.374*Math.sin(1.011),.567,-3.322+.374*Math.cos(1.011)],yaw:1.011,w:1.057,contents:['wax','stars']}
  ],
  library:[
    {name:'reading',at:[-.386,.635,-4.305],w:1.98,contents:['wax','seeds','maple']},
    {name:'glasshouse',at:[2.945,.660,-3.9115],w:2.44,contents:['seeds','pencils','wax','seeds']}
  ],
  mill:[{name:'workbench',at:[1.769,.703,-4.153],w:2.673,contents:['gears','pencils','compass','wax']}],
  observatory:[{name:'astronomer',at:[.031,.682,-6.1285],w:2.598,contents:['pencils','stars','wax','compass']}]
}

function keepsake(b:Timber,what:Find,w:number){
  const y=-.052
  b.at(0,y,-.197,-.087,()=>{
    switch(what){
      case 'music':
      case 'maple':
      case 'stars':{
        const paper=what==='stars'?'#273458':parchment
        b.box(paper,0,0,0,.277,.004,.169)
        b.box(paper,0,.006,-.079,.267,.015,.01,[.333,0,0])
        if(what==='maple'){
          b.bar(walnut,P(-.088,.009,.078),P(.049,.011,-.028),.004)
          for(let i=-2;i<3;i++){
            const a=i*.562+.485
            const v=P(.026,.013,-.01)
            b.leaf(i%2?'#e9883f':berry,v,v.clone().add(P(.092*Math.sin(a),.02,-.061*Math.cos(a))),.015)
          }
          b.rock('#a8411e',-.028,.019,.03,.024,.015,.019)
          b.rock('#ed7a37',-.072,.019,.01,.045,.009,.02,[0,-.524,0])
        } else if(what==='stars'){
          const stars=[[-.098,-.013],[-.037,.031],[.006,.001],[.087,-.044],[.071,.027],[.006,.001],[-.038,-.037],[-.098,-.013]]
          for(const [j,[x,z]] of stars.entries()){
            b.rock(gilt,x,.007,z,.006)
            if(j>0)b.bar(cream,P(stars[j-1][0],.007,stars[j-1][1]),P(x,.007,z),.0021)
          }
        } else {
          for(let i=-2;i<=2;i++)b.box(walnut,0,.0031,i*.016,.232,.001,.0014)
          for(const [j,q] of [0,2,4,5,4].entries()){
            const x=-.088+j*.045,z=.048-.008*q
            b.rock(dark,x,.005,z,.011,.002,.007)
            b.box(dark,x+.008,.005,z-.024,.002,.002,.049)
            if(!q)b.box(dark,x,.004,z,.033,.002,.0014)
          }
        }
        return
      }
      case 'gears':
        for(const [x,z,r] of [[-.068,.009,.081],[.094,-.024,.05]]){
          b.pole(brass,x,.018,z,r,.018,16)
          b.pole(walnut,x,.02,z,r*.629,.021,16)
          b.pole(maple,x,.022,z,r*.28,.025,8)
          for(let j=0;j<14;j++){
            const a=TAU*j/14
            b.box(brass,x+Math.sin(a)*r,.018,z+Math.cos(a)*r,.014,.02,.026,[0,a,0])
          }
        }
        return
      case 'pencils':
        for(let i=-2;i<=2;i++){
          const x=i*w*.093,dz=.011*Math.sin(i*7.813)
          b.box([berry,gilt,teal,green,'#554075'][i+2],x,.012,dz,.021,.021,.179)
          b.rock(parchment,x,.012,dz-.101,.011,.009,.022)
          b.rock(dark,x,.011,dz-.12,.006,.005,.008)
          b.box(brass,x,.014,dz+.084,.021,.021,.006)
        }
        return
      case 'compass':
        b.pole(brass,0,.029,0,.104,.042,16)
        b.pole(green,0,.052,0,.089,.006,16)
        b.pole(cream,0,.056,0,.077,.004,24)
        for(let j=0;j<16;j++){
          const a=TAU*j/16
          b.box(walnut,.072*Math.sin(a),.06,.072*Math.cos(a),.003,.002,.009,[0,a,0])
        }
        for(const s of [-1,1]){
          b.face(P(-.013,.064,0),P(.013,.064,0),P(.014*s,.064,.068*s),null,s>0?teal:berry)
        }
        b.pole(brass,0,.064,0,.008,.008,8)
        return
      case 'wax':
        b.pole(brass,-.033,.021,.011,.049,.033,10)
        b.pole(walnut,-.033,.04,.011,.026,.051,9)
        b.rock(cedar,-.033,.072,.011,.036,.022,.036)
        for(let i=0;i<2;i++)b.box(i?berry:'#984037',.051+i*.038,.015,.019,.029,.029,.175)
        return
      case 'seeds':
        for(let i=-1;i<=1;i++){
          b.box(i?parchment:'#f7d39d',w*i*.208,.012-i*.003,0,w*.217,.006,.162)
          for(let j=0;j<7;j++)b.rock(i?berry:cream,w*i*.208+Math.cos(j*.898)*.021,.021,Math.sin(j*.898)*.022,.017,.004,.016)
          b.rock(brass,w*i*.208,.022,0,.014,.005,.015)
        }
    }
  })
}

export function drawers(host:HouseHost,id:House,room:Group,shell:Fittings) {
  for(const [k,{name,at:[x,y,z],yaw=0,w,contents}] of (desks[id]??[]).entries()){
    const n=contents.length,each=(w-.31)/n,span=each-.019,c=Math.cos(yaw),s=Math.sin(yaw)
    const loc=(i:number,h:number,d:number):Vec=>{
      const a=(i-(n-1)/2)*each
      return [x+a*c+d*s,y+h,z-a*s+d*c]
    }
    const rows=contents.map((what,i)=>{
      const center=loc(i,0,0)
      const face=shell.points(center,yaw,[span/2+.003,.078,.074],(u,v,d)=>Math.abs(u)<span/2+.001&&Math.abs(v)<.075&&d>=-.071&&d<=.034)
      const tray=group(name+' drawer '+(i+1),room,center,yaw)
      tray.visible=false
      const b=new Timber()
      b.box(maple,0,-.064,-.227,span-.032,.019,.323)
      for(const t of [-1,1])b.box(cedar,t*(span*.5-.018),-.003,-.216,.018,.106,.321)
      b.box(walnut,0,-.001,-.37,span-.025,.109,.018)
      b.done(host,tray,'Dovetailed runner','HOUSE INSIDE',false)
      keepsake(b,what,span)
      const piece=b.done(host,tray,what,'HOUSE INSIDE',false)
      return {piece,center,face,tray,entry:objects[what]}
    })
    const draw=(i:number,q:number)=>{
      const {tray,center,face}=rows[i],amount=.339*smooth(0,1,q)
      tray.visible=amount>.001
      tray.position.set(center[0]+s*amount,y,center[2]+c*amount)
      face.slide(amount)
      host.redraw()
    }
    function open(start:number){
      let i=start,progress=0
      const title='The '+name+' drawers'
      host.focus({
        title,
        pose:()=>{
          const aspect=innerWidth/innerHeight
          const fov=Math.max(46,2*Math.atan((span*.55+.025)/(.814*aspect))*180/Math.PI)
          return {eye:loc(i,.816,.334),target:loc(i,.024,.159),fov}
        },
        setup(root,close){
          const ui=document.createElement('section')
          ui.className='find-in-desk'
          ui.innerHTML='<button type="button" data-slide="back" aria-label="Previous drawer">'+glyph('prev')+'</button>'+
            '<div><p role="status"></p><button type="button" data-keep></button></div>'+
            '<button type="button" data-slide="next" aria-label="Next drawer">'+glyph('next')+'</button>'+
            '<button type="button" data-close>'+glyph('return')+'Close drawer</button>'
          root.appendChild(ui)
          const line=ui.querySelector('p')!,take=ui.querySelector<HTMLButtonElement>('[data-keep]')!
          const left=ui.querySelector<HTMLButtonElement>('[data-slide=back]')!
          const right=ui.querySelector<HTMLButtonElement>('[data-slide=next]')!
          const closeButton=ui.querySelector<HTMLButtonElement>('[data-close]')!
          function show(){
            const {entry,piece}=rows[i]
            const focused=document.activeElement===take
            const saved=entry.find&&host.has(entry.find[0])
            piece.visible=!saved
            take.hidden=!entry.find||!!saved
            if(take.hidden&&focused)closeButton.focus({preventScroll:true})
            take.textContent=entry.find?'Keep '+entry.find[1].toLowerCase():''
            line.textContent=saved?'In your satchel. '+entry.find![2]:entry.line
            line.setAttribute('aria-label','Drawer '+(i+1)+' of '+n+'. '+line.textContent)
          }
          function go(next:number){
            draw(i,0)
            i=(next+n)%n
            progress=host.still?1:0
            draw(i,progress)
            tap(host.audio(),163,.138,.069)
            tap(host.audio(),235,.092,.035,.083)
            show()
          }
          go(i)
          left.onclick=()=>go(i-1)
          right.onclick=()=>go(i+1)
          take.onclick=()=>{
            const item=rows[i].entry.find
            if(!item||host.has(item[0]))return
            host.collect(...item)
            tap(host.audio(),987.77,.35,.023)
            show()
            closeButton.focus({preventScroll:true})
            host.redraw()
          }
          const key=(e:KeyboardEvent)=>{
            if(e.metaKey||e.altKey||e.ctrlKey||e.repeat)return
            if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
              e.preventDefault()
              go(i+(e.key==='ArrowRight'?1:-1))
            }
          }
          closeButton.onclick=close
          root.addEventListener('keydown',key)
          closeButton.focus({preventScroll:true})
          return ()=>{
            root.removeEventListener('keydown',key)
            ui.remove()
          }
        },
        frame(dt){
          if(progress===1)return
          progress=host.still?1:clamp(progress+dt*2.657)
          draw(i,progress)
        },
        end(){draw(i,0);tap(host.audio(),136,.122,.047)}
      })
    }
    for(const [i,row] of rows.entries()){
      const d=.123
      host.prop({
        floor:id,id:'room-'+id+'-drawer-'+k+'-'+i,
        label:'Open '+name+' drawer '+(i+1),
        center:loc(i,0,.014),
        size:[Math.abs(c)*span+Math.abs(s)*d,.156,Math.abs(s)*span+Math.abs(c)*d],
        reach:3.24,
        pin:(!k&&row.entry.find)||(k===0&&!rows.some(r=>r.entry.find)&&i===0)?loc(i,0,.03):false,
        act:()=>open(i)
      })
    }
  }
}
