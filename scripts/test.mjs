import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {createRequire} from 'node:module'

async function load(path) {
  const {outputFiles} = await build({
    entryPoints:[path], bundle:true, format:'esm', platform:'node', write:false, loader:{'.wasm':'dataurl'}
  })
  return import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'))
}
const {generateCells,buildVolume,affected,pack,uvAxes}=await load('src/volume.ts')
for (const world of [false,true]) {
  const m=buildVolume(generateCells(1,world,17),world)
  assert.equal(m.culling,world?4096:1536)
  assert.equal(m.quads.length,world?16:6)
  for(const sample of [0,2,3,4]){
    const v=buildVolume(generateCells(sample,world,17),world)
    assert.equal(v.culling,v.quads.reduce((a,q)=>a+q.w*q.h,0))
  }
}
assert.equal(affected([15,4,15],1,0).length,3)
assert.equal(affected([15,4,15],1,3).length,1)
const {frames,initial}=await load('src/traceSteps.ts')
const snippets=createRequire(import.meta.url)('../src/snippets.json')
const {runMesher,describe}=await load('src/greedyTrace.ts')
const platform=generateCells(5,false,17)
const top={axis:1,slice:1}
const t=runMesher(platform,top)
assert.deepEqual([buildVolume(platform,false).culling,t.total,t.start,t.added,t.visible],[26,10,5,2,7])
assert.deepEqual(t.frames.map(f=>f.line),[197,202,207,217,219,222,202,207,217,219,222,224])
assert.deepEqual(t.frames.map(f=>f.count),[5,5,5,5,6,6,6,6,6,7,7,7])
assert.deepEqual(t.frames.map(f=>f.mask.filter(Boolean).length),[7,7,7,7,7,1,1,1,1,1,0,0])
assert.deepEqual([...t.quads[4].indices],[16,17,18,16,18,19])
assert.deepEqual([...t.quads[4].vertices.slice(0,5)],[-.5,-.5,1.5,1,1])
assert.deepEqual([t.quads[5].w,t.quads[5].h],[3,2])
for(const f of t.frames){
  const step=describe(f,top,t.visible,t.added)
  for(const n of step.active) assert.equal(typeof snippets[step.source].lines[n],'string')
}
// Compare the C++ traversal with the independent binary mesher, including
// direction, layer boundaries, material keys and the complete triangle buffer.
for (const scene of [0,1,2,3,4,5,6]){
  const cells=generateCells(scene,false,17)
  const m=buildVolume(cells,false)
  const {quads,total}=runMesher(cells,top)
  assert.equal(total,m.quads.length)
  assert.equal(total,quads.length)
  const shape=(axis,slice,u,v,w,h,key)=>[axis,slice,u,v,w,h,key].join('/')
  assert.deepEqual(quads.map(q=>shape(q.axis,q.slice,q.u,q.v,q.w,q.h,q.key)).sort(),
    m.quads.map(q=>shape(q.axis,q.layer+Number(q.sign>0),q.u,q.v,q.w,q.h,q.sign*q.mat)).sort())
  quads.forEach((q,i)=>{
    assert.deepEqual([...q.indices],[0,1,2,0,2,3].map(n=>n+i*4))
    const [U,V]=uvAxes[q.axis]
    for(let j=0;j<32;j+=8){
      assert.equal(q.vertices[j+q.axis],q.slice-.5)
      assert.ok([q.u-.5,q.u+q.w-.5].includes(q.vertices[j+U]))
      assert.ok([q.v-.5,q.v+q.h-.5].includes(q.vertices[j+V]))
    }
  })
}
for(const axis of [0,1,2])for(let slice=0;slice<=16;slice++){
  const run=runMesher(platform,{axis,slice})
  const before=run.quads.filter(q=>q.axis<axis||q.axis===axis&&q.slice<slice)
  const here=run.quads.filter(q=>q.axis===axis&&q.slice===slice)
  assert.equal(run.start,before.length)
  assert.equal(run.added,here.length)
  assert.equal(run.visible,here.reduce((sum,q)=>sum+q.w*q.h,0))
  assert.equal(run.frames.length,2+5*here.length)
  assert.ok(run.frames.at(-1).mask.every(x=>x===0))
}
const edited=new Uint8Array(platform.length)
assert.equal(runMesher(edited,top).frames[0].line,166)
edited[pack(0,0,0)]=2
edited[pack(1,1,0)]=3
assert.deepEqual([...runMesher(edited,top).frames[0].mask.slice(0,2)],[2,-3])
edited[pack(0,1,0)]=3
assert.equal(runMesher(edited,top).frames[0].mask[0],0)
for(let i=0;i<6;i++)for(const st of frames(i,initial())){
  for(let n=st.from;n<=st.to;n++)assert.equal(typeof snippets[st.source].lines[n],'string')
}
const store=new Map()
Object.defineProperty(globalThis,'localStorage',{value:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)}})
const {writeRecord,readRecords,restore,storageKey}=await load('src/storage.ts')
const rec={id:'a',kind:'note',title:'Пример',body:'Запись',status:0,tag:'0',rev:0}
assert.equal(writeRecord(rec).rev,1)
assert.equal(writeRecord(rec),null)
const data=store.get(storageKey)
assert.equal(writeRecord({...rec,rev:1,deleted:true}).rev,2)
assert.equal(readRecords()[0].deleted,true)
globalThis.window={confirm:()=>true}
assert.throws(()=>restore('{}'))
assert.equal(restore(JSON.stringify({format:storageKey,records:JSON.parse(data)}))[0].rev,1)
assert.equal(readRecords()[0].title,'Пример')
console.log('OK: C++/Wasm greedy traces, meshing, chunks, code, records and backups')
