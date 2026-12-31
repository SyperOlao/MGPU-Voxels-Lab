import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {readFile} from 'node:fs/promises'
import {createRequire} from 'node:module'

const {outputFiles}=await build({
  stdin:{contents:`
    export * from './src/cpuWork'
    export * from './src/cpuWater'
    export * from './src/cpuPrepare'
    export * from './src/cpuPaths'
    export * from './src/cpuCourseModel'
    import {renderToStaticMarkup} from 'react-dom/server'
    import {CpuWorkshop} from './src/cpuWorkshop'
    export const render=(group,selected)=>renderToStaticMarkup(<CpuWorkshop group={group} selected={selected}/>)
  `,loader:'tsx',resolveDir:process.cwd()},
  loader:{'.css':'empty','.wasm':'dataurl'},jsx:'automatic',platform:'node',bundle:true,format:'cjs',
  external:['react','react-dom/server'],write:false
})
const bundle={exports:{}}
new Function('module','require',outputFiles[0].text)(bundle,createRequire(import.meta.url))
const m=bundle.exports
const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-8,x+' != '+y)
const mixed=['prepared','cache','stale',...Array(15).fill('active')]
assert.deepEqual(m.pump(mixed,25),{active:10,cache:1,stale:1,prepared:1,elapsed:325,left:5})
assert.equal(m.pump(mixed,110).elapsed,1100)
assert.equal(m.pump(mixed,100).elapsed,1000)
assert.equal(m.generation(5,32,6,false).background,4)
assert.equal(m.generation(5,32,6,true).started,0)
assert.equal(m.generation(10,48,6,false).started,0)
assert.equal(m.generation(14,32,12,false).started,2)
const ready=[2048,3072,1024,512,256].map((kib,i)=>({kib,stale:i===1}))
assert.deepEqual(m.collectMeshes(ready),{kib:3584,accepted:3,stale:1,finished:4,left:1})
ready[1].kib++
assert.equal(m.collectMeshes(ready).finished,1)
for(let t=0;t<=18;t++){
  const loads=[0,10,20,30,40].map(start=>m.workerLoad(t,start))
  assert.equal(loads.reduce((n,r)=>n+r.total,0),41)
  assert.ok(loads.every(l=>l.load<=1&&l.count>=1&&l.count<=4))
}
assert.equal(m.history([0,48,...Array(99).fill(12)]).p99,12)
assert.equal(m.history([48,48,...Array(98).fill(12)]).p99,48)
assert.equal(m.history(Array(250).fill(12)).valid.length,240)
assert.deepEqual(m.travel(80,true),m.travel(50,true))
assert.deepEqual(m.travel(25,true,12,false),{speed:0,distance:0})
const once=m.travel(40,false),half=m.travel(20,false)
near(once.distance,half.distance+m.travel(20,false,half.speed).distance)
for(const local of [-160,-129,-128,-127,127,128,129,160]){
  const r=m.rebase(local,16000000)
  assert.equal(r.absolute,r.next+r.local)
  assert.equal(r.next===16000000,Math.abs(local)<128)
}
assert.equal(m.rebase(-129).next,-144)
assert.equal(m.chunkVisibility([100],true,0).packed,m.chunkVisibility([50],true,0).packed)
assert.equal(m.chunkVisibility([20],false,1).removed,false)
assert.equal(m.chunkVisibility([20],false,2).removed,true)
assert.equal(m.chunkVisibility([20],false,1,false).removed,true)
assert.equal(m.chunkVisibility(Array(12).fill(20),true,0).packed,255)
assert.equal(m.raySteps(4,4,4)[0].previous,null)
assert.equal(m.raySteps(4,0,4)[3].x,4)
assert.equal(m.raySteps(0,0,1).length,0)
assert.deepEqual(m.seam([[0,0],[1,1]]).path,[0,0])
const error=[[0,10,12],[0,9,3],[20,12,0]]
const seam=m.seam(error)
assert.deepEqual(seam.path,[0,1,2])
assert.equal(seam.total,9)
assert.deepEqual(m.boxGeometry(1),{triangles:48,indices:144,vertices:72})
near(m.bonePose(100,270).x,2)
near(m.bonePose(100,270).y,-1)
assert.equal(m.waterfallPatch(0).changed,0)
assert.equal(m.waterfallPatch(1).occupancy,false)
assert.equal(m.waterfallPatch(2).levels.some(Boolean),false)
assert.equal(m.waterfallPatch(3).levels[3],0)
assert.equal(m.waterfallPatch(4).traced,0)
assert.deepEqual(m.waterfallPatch(4).levels,m.waterfallPatch(1).levels)
assert.equal(m.touchedChunks(0,0,0).length,8)
assert.equal(m.touchedChunks(15,15,15).length,5)
assert.equal(m.touchedChunks(7,7,7).length,1)
for(let i=1;i<=16;i++){
  assert.deepEqual(m.streamFaces(i,false),{visited:i,faces:4*i+2})
  assert.deepEqual(m.streamFaces(i,true),{visited:4096,faces:4*i+6})
}
assert.equal(m.shapeRows(2,32).faces,1)
assert.equal(m.shapeRows(2,16).faces,20)
assert.equal(m.shapeRows(5,16).faces,13)
assert.equal(m.visibleEffect(12,true).visible,true)
assert.equal(m.visibleEffect(12,false).visible,false)
assert.deepEqual(m.transparentKeys(6).map(r=>r.name),['Вода Б','Дождь','Вода А'])
assert.deepEqual(m.waterBatches(513),{capacity:768,bytes:12312,sizes:[256,256,1]})
assert.equal(m.waterBatches(0).sizes.length,0)
assert.deepEqual(m.partition(['Л','К','В','К','Л']).indices,[2,4,1,5])
assert.equal(m.meshCost(0).ram,0)
assert.equal(m.meshCost(373).vram-m.meshCost(372).vram,65536)
assert.equal(m.meshCost(373,746).ram,223800)
assert.equal(m.shadowView(20,88).up,'X')
assert.equal(m.shadowView(20,85).up,'Y')
for(let i=5;i<=25;i++){
  const k=m.kernel(i/10)
  near(k.packed.reduce((a,b)=>a+b,0),1)
  assert.equal(k.packed.length,12)
  assert.equal(k.packed.at(-1),0)
}
const candidates=[true,false,false,false].map((uma,i)=>({uma,id:String(i),mib:256*(i+1),supported:i<3}))
candidates.push(candidates[1])
assert.deepEqual(m.adapters(candidates,false,false).sorted.map(a=>a.id),['1','2','0'])
assert.equal(m.adapters(candidates,true,false).first,'2')
assert.equal(m.adapters(candidates,true,true).second,'2')
candidates[0].mib=12288
assert.equal(m.adapters(candidates,true,false).first,'0')
assert.equal(m.adapters(candidates,false,false).first,'1')
assert.equal(m.adapters([candidates[1]],true,false).second,'1')
assert.equal(m.allocate(5,7).offset,undefined)
assert.equal(m.allocate(5,8).offset,0)
assert.equal(m.allocate(3,8).offset,9)
assert.deepEqual(m.barriers('COPY_DEST',['COPY_DEST','SRV','SRV']).map(s=>s.barrier),[false,true,false])
const snap=JSON.parse(await readFile('src/cpuSources.json','utf8'))
assert.match(snap.sha,/^1b816f8[0-9a-f]{33}$/)
const used=new Set()
for(const file of ['Workers','Scene','Prepare','Water']){
  const text=await readFile('src/cpu'+file+'Lab.tsx','utf8')
  for(const [,id,marks] of text.matchAll(/cpp\('([^']+)','[^']+',\[([\d,]+)\]/g)){
    const {from,lines}=snap.parts[id]
    for(const n of marks.split(',').map(Number))assert.ok(lines[n-from]?.trim(),id+' line '+n)
    used.add(id)
  }
}
assert.deepEqual(used,new Set(Object.keys(snap.parts)))
assert.equal(m.cpuExperiments.length,25)
assert.equal(new Set(m.cpuExperiments.map(e=>e.path)).size,m.cpuExperiments.length)
const groups=Object.values(m.cpuLabs).flat()
assert.equal(new Set(groups.map(item=>item[0])).size,groups.length)
for(const {path,title} of m.cpuExperiments){
  const [,group,id]=path.split('/')
  assert.equal(m.cpuChapterFor(path).id,group)
  const html=m.render(group,id)
  const index=m.cpuLabs[group].findIndex(item=>item[0]===id)
  assert.ok(html.includes('blob/'+snap.sha+'/')&&html.includes(title)&&html.includes((index+1)+' из '+m.cpuLabs[group].length),path)
  assert.doesNotMatch(html,/undefined|NaN|Infinity/)
}
console.log('OK: '+m.cpuExperiments.length+' CPU experiments, '+used.size+' C++ excerpts, streaming, workers, camera, textures, animation, water and DX12')
