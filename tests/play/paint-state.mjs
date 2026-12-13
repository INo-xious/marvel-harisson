import test from 'node:test'
import assert from 'node:assert/strict'
import { Painting, paintKey, parts, pigments } from '../../src/play/paintbox.ts'

function fresh(value) {
  const data = new Map(value ? [[paintKey,value]] : [])
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem: key=>data.get(key)??null,
    setItem: (key,value)=>data.set(key,value)
  }})
  return data
}
test('A coat goes under the lines and a later wash covers them until it is undone',()=>{
  const data=fresh()
  const p=new Painting()
  assert.equal(data.size,0)
  assert(!p.canUndo&&!p.canRedo&&!p.filled)
  for(const part of parts)assert.deepEqual(p.read(part),{colour:-1,marks:[]})
  p.add({part:'boat',colour:1})
  const line=[11,33,15,18,12,43]
  p.add({part:'boat',colour:0,line})
  line.length=0
  p.add({part:'water',colour:5})
  p.add({part:'boat',colour:1})
  assert(!p.add({part:'boat',colour:1}))
  assert.deepEqual(p.read('boat'),{colour:1,marks:[]})
  assert.equal(p.step(-1).part,'boat')
  const again=new Painting()
  assert.deepEqual(again.read('boat'),{colour:1,marks:[{part:'boat',colour:0,line:[11,33,15,18,12,43]}]})
  assert.equal(again.step(1).part,'boat')
  again.step(-1)
  again.add({part:'sky',colour:2})
  assert.equal(again.read('water').colour,5)
  assert(!again.canRedo)
  assert(again.saved&&again.canUndo)
  assert.deepEqual([...data.keys()],[paintKey])
})
test('Every accessible undo position survives pruning and fresh reads',()=>{
  fresh()
  const p=new Painting()
  const states=[]
  const sample=x=>parts.map(key=>x.read(key))
  for(let i=0;i<215;i++){
    const part=i%9===0?'boat':parts[i%4]
    const ok=p.add({part,colour:i%pigments.length,...(i%3!==0||part==='boat'?{line:[i,i+2]}:{})})
    if(ok)states.push(sample(p))
  }
  const q=new Painting()
  let count=0
  while(q.canUndo){
    assert.deepEqual(sample(q),states.pop())
    q.step(-1)
    count++
  }
  assert.equal(count,96)
  assert.deepEqual(sample(new Painting()),states.at(-1))
  while(q.canRedo)q.step(1)
  assert.deepEqual(sample(q),sample(p))
})
test('Another tab can add a stroke without replacing the other five carvings',()=>{
  fresh()
  const a=new Painting(),b=new Painting()
  a.add({part:'willow',colour:3})
  b.add({part:'bridge',colour:1})
  assert.equal(a.step(-1),undefined)
  assert.equal(a.read('bridge').colour,1)
  a.add({part:'willow',colour:4,line:[0,0,10,20]})
  assert(b.refresh())
  assert.deepEqual(b.read('willow'),a.read('willow'))
  assert.equal(new Painting().read('bridge').colour,1)
})
test('Malformed coordinates, missing pigments and corrupt history do not replace a clean panel',()=>{
  for(const value of ['{', 'null', '{}', '{"index":3,"marks":[]}', '{"index":0,"floor":2,"marks":[]}',
    ...[null, {part:'sky',colour:99}, {part:'constructor',colour:0}, {part:'sky',colour:0,line:[0]},
      {part:'water',colour:2,line:[1,9999]}, {part:'water',colour:2,line:[null,8]}]
      .map(mark=>JSON.stringify({index:1,marks:[mark]}))]){
    const data=fresh(value),p=new Painting()
    assert(!p.filled)
    assert.equal(data.get(paintKey),value)
    assert(p.add({part:'bridge',colour:1}))
    assert.equal(new Painting().read('bridge').colour,1)
  }
})
test('Unavailable browser storage leaves the painting and undo available for the visit',()=>{
  Object.defineProperty(globalThis,'localStorage',{configurable:true,get:()=>{throw Error('blocked')}})
  const p=new Painting()
  assert.equal(p.saved,false)
  assert(p.add({part:'sky',colour:4}))
  assert.equal(p.saved,false)
  p.step(-1)
  assert.equal(p.read('sky').colour,-1)
  assert(p.canRedo)
  p.step(1)
  assert.equal(p.read('sky').colour,4)
})
