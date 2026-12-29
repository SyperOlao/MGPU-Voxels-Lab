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
const {runMesher,describe,runBinary,runCulling}=await load('src/greedyTrace.ts')
const {neighbours,binarySteps,cullingStep}=await load('src/meshSteps.ts')
const {assemblyCounts,assemblyStep,sliceCounts,faces,triangles}=await load('src/assembly.ts')
const platform=generateCells(5,false,17)
const patch=buildVolume(platform,false)
const binaryTop=runBinary(platform,5)
assert.deepEqual([...binaryTop.rows[89].slice(0,3)],[7,7,1])
assert.deepEqual([...binaryTop.rows[95].slice(0,3)],[0,0,1])
assert.deepEqual(binarySteps(patch.quads[5],5,binaryTop.rows).map(s=>[s.w,s.h]).slice(3,6),[[1,1],[3,1],[3,2]])
const culling=runCulling(platform)
assert.deepEqual(culling.blocks.map(b=>b.first),[0,4,7,12,15,18,22])
const directions=neighbours(platform,[0,0,0],culling.quads.slice(0,4))
assert.deepEqual(directions.map(n=>n.visible),[true,false,true,true,true,false])
for(let i=0;i<8;i++){
  for(const s of [cullingStep([0,0,0],directions,i,0),binarySteps(patch.quads[5],5,binaryTop.rows)[i].step]){
    for(const n of s.active)assert.equal(typeof snippets[1].lines[n],'string')
  }
}
const totals=assemblyCounts(patch)
assert.deepEqual(assemblyStep(totals,0),{final:false,before:0,after:1,from:26,to:24})
assert.deepEqual(assemblyStep(totals,1),{final:false,before:1,after:2,from:24,to:24})
assert.deepEqual(assemblyStep(totals,10),{final:true,before:0,after:10,from:26,to:10})
assert.deepEqual(sliceCounts(patch.quads,5),{from:7,to:2})
assert.deepEqual(sliceCounts(patch.quads,6),{from:2,to:2})
assert.deepEqual(assemblyCounts(buildVolume(new Uint8Array(platform.length),false)),[0])
assert.deepEqual([faces(1),faces(3),faces(26),triangles(12),triangles(52)],
  ['1 грань','3 грани','26 граней','12 треугольников','52 треугольника'])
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
  const c=runCulling(cells)
  assert.equal(c.total,m.culling)
  assert.equal(c.quads.length,c.total)
  assert.equal(c.blocks.length,m.solid)
  c.blocks.forEach(({point,first},i)=>{
    const output=c.quads.slice(first,c.blocks[i+1]?.first??c.total)
    const sides=neighbours(cells,point,output)
    assert.deepEqual(sides.filter(s=>s.visible).map(s=>s.name),output.map(q=>(q.key>0?'+':'−')+'XYZ'[q.axis]))
    for(const side of sides)assert.equal(side.visible,!side.mat)
  })
  const b=runBinary(cells,0)
  assert.equal(b.total,total)
  assert.equal(b.quads.length,total)
  b.quads.forEach(({axis,slice,u,v,w,h,key,indices},i)=>{
    const q=m.quads[i]
    assert.deepEqual([axis,slice,u,v,w,h,key],[q.axis,q.layer+Number(q.sign>0),q.u,q.v,q.w,q.h,q.sign*q.mat])
    assert.deepEqual([...indices],[0,1,2,0,2,3].map(n=>n+i*4))
  })
  for(const i of new Set([0,Math.floor(total/2),total-1])){
    const q=m.quads[i],{rows}=runBinary(cells,i)
    assert.equal(rows[266][q.v],q.mask)
    assert.equal(rows[277][q.v],q.blocked)
    for(let v=0;v<16;v++){
      const removed=v>=q.v&&v<q.v+q.h?((1<<q.w)-1)<<q.u:0
      assert.equal(rows[89][v]^rows[95][v],removed)
    }
  }
  assert.equal(total,m.quads.length)
  assert.equal(total,quads.length)
  const counts=assemblyCounts(m)
  assert.equal(counts.at(-1),total)
  let processed=0
  for(const [i,q] of m.quads.entries()){
    const step=assemblyStep(counts,i)
    assert.equal(step.from,m.culling-processed+i)
    processed+=q.w*q.h
    assert.equal(step.to,m.culling-processed+i+1)
  }
  const shape=(axis,slice,u,v,w,h,key)=>[axis,slice,u,v,w,h,key].join('/')
  assert.deepEqual(quads.map(q=>shape(q.axis,q.slice,q.u,q.v,q.w,q.h,q.key)).sort(),
    m.quads.map(q=>shape(q.axis,q.layer+Number(q.sign>0),q.u,q.v,q.w,q.h,q.sign*q.mat)).sort())
  quads.forEach((q,i)=>{
    assert.deepEqual([...q.indices],[0,1,2,0,2,3].map(n=>n+i*4))
    const [U,V]=uvAxes[q.axis]
    // The 3D comparison draws the same diagonal as corners 0 and 2 in C++.
    const reversed=q.axis===0&&q.key<0
    assert.equal(q.vertices[U],q.u-.5+(reversed?q.w:0))
    assert.equal(q.vertices[V],q.v-.5)
    assert.equal(q.vertices[16+U],q.u-.5+(reversed?0:q.w))
    assert.equal(q.vertices[16+V],q.v-.5+q.h)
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
assert.equal(runCulling(edited).total,0)
assert.equal(runBinary(edited,0).total,0)
const checker=new Uint8Array(platform.length)
for(let x=0;x<16;x++)for(let y=0;y<16;y++)for(let z=0;z<16;z++)checker[pack(x,y,z)]=(x+y+z)%2
assert.equal(runBinary(checker,12287).total,12288)
assert.equal(runCulling(checker).total,12288)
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
console.log('OK: C++/Wasm greedy traces, mesh assembly, chunks, code, records and backups')
