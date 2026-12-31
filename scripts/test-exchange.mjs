import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {readFile} from 'node:fs/promises'
import {createRequire} from 'node:module'

const {outputFiles}=await build({
  stdin:{contents:[
    "export * from './src/exchangeModel'",
    "export * from './src/exchangePaths'",
    "export {sections} from './src/sectionTests'",
    "export {extraQuestions} from './src/extraQuestions'",
    "import {renderToStaticMarkup} from 'react-dom/server'",
    "import {ExchangeWorkshop} from './src/exchangeWorkshop'",
    'export const render=(group,selected)=>renderToStaticMarkup(<ExchangeWorkshop group={group} selected={selected}/>)'
  ].join('\n'),loader:'tsx',resolveDir:process.cwd()},
  loader:{'.css':'empty','.wasm':'dataurl'},jsx:'automatic',platform:'node',bundle:true,format:'cjs',
  external:['react','react-dom/server'],write:false
})
const bundle={exports:{}}
new Function('module','require',outputFiles[0].text)(bundle,createRequire(import.meta.url))
const m=bundle.exports

for(const n of [1,255,256,257,511,512,513,1536,2051])for(const unit of [16,256,512]){
  const p=m.uploadPage(n,unit)
  assert.equal(p.offset%unit,0)
  assert.equal(p.reserved%unit,0)
  assert.ok(p.end<=p.size&&p.reserved>=n&&p.reserved-n<unit)
}
assert.equal(m.uploadPage(512,256).index,0)
assert.equal(m.uploadPage(513,256).index,1)
assert.ok(m.uploadPage(2049,512).created)
assert.equal(m.constants(272,1).offset,512)
assert.equal(m.constants(256,2).padding,0)
assert.equal(m.objectCapacity(1,0),1)
assert.equal(m.objectCapacity(1,128),128)
assert.equal(m.objectCapacity(65,64),128)
assert.equal(m.objectCapacity(129,128),192)
assert.deepEqual(m.meshReserve(9,2,1,64),{reserve:48,released:4,remaining:60})
assert.deepEqual(m.meshReserve(9,2,2,64),{reserve:0,released:64,remaining:0})
assert.deepEqual(m.meshReserve(50,5,1,100),{reserve:128,released:0,remaining:100})
assert.deepEqual(m.meshReserve(9,2,0,13),{reserve:12,released:1,remaining:12})
assert.equal(m.texture(65,1080).pitch,512)
assert.equal(m.texture(64,1080).pad,0)
assert.deepEqual(m.chunkTransfer(1,false,true),{generation:4608,mesh:1600,copy:64,returnIds:4096,saved:4296})
assert.deepEqual(m.chunkTransfer(1,true,false),{generation:8704,mesh:5896,copy:5896,returnIds:8192,saved:0})

for(let t=1;t<=14;t++){
  const host=m.dependency(t,'event'),queue=m.dependency(t,'queue'),poll=m.dependency(t,'poll')
  assert.equal(host.gpu,Math.max(2,t))
  assert.equal(queue.gpu,host.gpu)
  assert.equal(host.waitCpu,queue.waitGpu)
  assert.equal(queue.waitCpu,0)
  assert.equal(poll.gpu,t<=2?2:null)
}
assert.deepEqual(m.submissions([true,false],11),{lists:['B0','L0','L1'],recycled:0,held:4})
assert.equal(m.submissions([false,false],12).recycled,4)
assert.equal(m.frameReuse(9,6,0).wait,true)
assert.deepEqual(m.frameReuse(9,7,24),{slot:0,target:7,wait:false,freed:8,remaining:21})
assert.equal(m.independent(3,8).elapsed,8)
for(let n=1;n<=16;n++){
  const batch=m.batchState(n,false),done=m.batchState(n,true)
  assert.equal(batch.recorded+batch.deferred,n)
  assert.equal(batch.ready,2)
  assert.equal(done.ready,2+Math.min(n,14))
  assert.equal(done.remaining,0)
  assert.ok(!done.slots.includes(14)&&!done.slots.includes(15))
}
const good=m.waterReadback(10,12,100,6,18,false)
assert.deepEqual(good,{limit:60,valid:true,copied:304,read:112,publish:true})
assert.equal(m.waterReadback(10,0,50,0,60,true).publish,false)
assert.equal(m.waterReadback(1,7,100,3,10,false).valid,false)
assert.equal(m.waterReadback(4,4,100,2,7,false).valid,false)
assert.deepEqual(m.publishBatch(7,2,true),['stale','publish','pending'])
assert.deepEqual(m.publishBatch(9,2,false),['stale','stale','stale'])
assert.equal(m.readTicks(9,10,37500,25000000,true).status,'pending')
assert.equal(m.readTicks(10,10,37500,25000000,false).status,'unresolved')
assert.equal(m.readTicks(10,10,37500,25000000,true).us,1500)

for(let fail=0;fail<=3;fail++){
  const opened=m.openShared(fail)
  assert.equal(opened.installed,!fail)
  assert.equal(opened.closed,opened.handle)
}
assert.equal(m.splitCopy(50,false).bytes,960*1080*4)
assert.equal(m.splitCopy(10,true).bytes,1920*1080*4)
assert.equal(m.simpleSample(2,7,1).stall,0)
assert.equal(m.simpleSample(9,7,2).finish,13)
assert.equal(m.grassPoll(8,false).version,null)
assert.equal(m.grassPoll(8,true).version,8)
assert.equal(m.grassPoll(9,false).version,9)
assert.deepEqual(m.animationSlot(5,5),{slot:2,next:0,fence:6,ready:false})
assert.equal(m.ssrTransfer(100,true,false).texels,300)
assert.equal(m.ssrTransfer(100,false,false).texels,400)
assert.equal(m.ssrTransfer(100,true,true).submitted,false)

for(let i=3;i<=12;i++){
  assert.equal(m.particleSignal(i,true).early,0)
  assert.equal(m.particleSignal(i,false).early,i-3)
  assert.equal(m.dofReturn(i,true,false).early,0)
  assert.equal(m.dofReturn(i,false,false).early,Math.max(i-5,0))
  assert.equal(m.dofReturn(i,false,true).read,null)
  assert.equal(m.wrongFence(i,true).safe,true)
  assert.equal(m.wrongFence(i,false).safe,i>=9)
  assert.equal(m.reuseShared(i,1,true).early,0)
  assert.equal(m.reuseShared(i,2,false).early,Math.max(9-i*2,0))
}
assert.equal(m.fluidTransfer(7,0).carry,32)
assert.equal(m.fluidTransfer(7,1).early,4)
assert.equal(m.fluidTransfer(3,2).early,0)
assert.equal(m.fluidTransfer(3,2).start,m.fluidTransfer(3,2).finish)

const snap=JSON.parse(await readFile('src/exchangeSources.json','utf8')),used=new Set()
assert.equal(snap.sha,'a327d7d6b947e537e9dba46c42059254da41f93e')
for(const file of ['Upload','Readback','Shared','Async','Risks']){
  const text=await readFile('src/exchange'+file+'.tsx','utf8')
  for(const [,id,marks] of text.matchAll(/src\('([^']+)','[^']+',\[([\d,]+)\]/g)){
    const {from,lines}=snap.parts[id]
    for(const n of marks.split(',').map(Number))assert.ok(lines[n-from]?.trim(),id+' line '+n)
    used.add(id)
  }
}
assert.deepEqual(used,new Set(Object.keys(snap.parts)))
const routes=new Set(m.exchangeExperiments.map(e=>e.path))
assert.equal(routes.size,32)
assert.equal(m.exchangeChapterFor('exchange').id,'upload')
assert.equal(m.exchangeChapterFor('compute'),undefined)
for(const {path,title} of m.exchangeExperiments){
  const [,group,id]=path.split('/'),items=m.exchangeLabs[group]
  const index=items.findIndex(item=>item[0]===id)
  assert.equal(m.exchangeChapterFor(path).id,group)
  const html=m.render(group,id)
  assert.ok(html.includes('blob/'+snap.sha+'/')&&html.includes(title)&&html.includes((index+1)+' из '+items.length),path)
  assert.ok(!/undefined|NaN|Infinity/.test(html),path)
}
const questions=Object.values({...m.sections.exchange.bank,...m.extraQuestions.exchange})
assert.equal(questions.length,12)
for(const q of questions)assert.ok(routes.has(q.lesson),q.lesson)
console.log('OK: '+routes.size+' transfer experiments, '+used.size+' C++ excerpts, '+questions.length+' questions, upload, readback, queues, shared resources and synchronization')
