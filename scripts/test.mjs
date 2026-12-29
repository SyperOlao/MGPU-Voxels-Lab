import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {createRequire} from 'node:module'

async function load(path) {
  const {outputFiles} = await build({
    entryPoints:[path], bundle:true, format:'esm', platform:'node', write:false
  })
  return import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'))
}
const {generateCells,buildVolume,affected}=await load('src/volume.ts')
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
console.log('OK: meshing, chunks, code, records and backups')
