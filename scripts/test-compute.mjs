import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {readFile} from 'node:fs/promises'
import {createRequire} from 'node:module'

const {outputFiles}=await build({
  stdin:{contents:[
    ...['Paths','Fluid','Wind','Mesh','Motion'].map(name=>"export * from './src/compute"+name+"'"),
    "import {renderToStaticMarkup} from 'react-dom/server'",
    "import {ComputeWorkshop} from './src/computeWorkshop'",
    'export const render=path=>renderToStaticMarkup(<ComputeWorkshop path={path}/>)'
  ].join('\n'),loader:'tsx',resolveDir:process.cwd()},
  loader:{'.css':'empty','.wasm':'dataurl'},jsx:'automatic',platform:'node',bundle:true,format:'cjs',
  external:['react','react-dom/server'],write:false
})
const bundle={exports:{}}
new Function('module','require',outputFiles[0].text)(bundle,createRequire(import.meta.url))
const m=bundle.exports
const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-8,x+' != '+y)
const sum=arr=>arr.reduce((s,n)=>s+n,0)
const seq=n=>Array.from({length:n},(_,i)=>i)
for(const n of [31,32,63]){
  const plain=m.lodSample(n,0)
  assert.ok(plain.after.every(v=>v===(n<32?0:3)))
  for(const mode of [1,2]){
    const protectedRegion=m.lodSample(n,mode)
    assert.equal(protectedRegion.coarse,256)
    assert.deepEqual(protectedRegion.before,protectedRegion.after)
  }
}
assert.equal(m.lodSample(32,3).after[48],0)
assert.equal(m.lodSample(32,1).mask[1],1<<10)
for(let z=-1;z<=16;z++){
  const {word,at,halo}=m.haloSample(z,9)
  assert.equal((word>>>((at&3)*8))&255,z<0||z>=16?9:1+z%3)
  assert.equal(halo[0],0)
}
for(let a=1;a<=3;a++)for(let b=0;b<=3;b++){
  const raw=m.faceRows(a,b,false),merged=m.faceRows(a,b,true)
  assert.deepEqual(raw.slots.filter(i=>i>=0),seq(a>b?24:20))
  assert.equal(merged.count,a>b?1:3)
  assert.deepEqual(raw.slots.map(i=>i>=0),merged.slots.map(i=>i>=0))
}
const counts=seq(96).map(i=>[i%3,i%4,i%5])
const total=sum(counts.map(sum)),mesh=m.finishMesh(total,counts)
assert.equal(mesh.rounds.length,8)
assert.equal(mesh.overflow,false)
assert.deepEqual(m.finishMesh(total-1,counts).header,[0,0,0])
let cursor=0
for(let k=0;k<3;k++)for(let i=0;i<96;i++){
  assert.equal(mesh.first[i][k],cursor)
  cursor+=counts[i][k]
}
assert.equal(cursor,total)

assert.equal(m.cellHash(-25,-25,-25),0)
assert.equal(m.cellHash(25,-25,-25),15823)
assert.equal(m.cellHash(0,0,0),25+50*(25+50*25))
for(const n of [1,2,4,5,8,17,97,1025]){
  const keys=seq(n).map(i=>(i*i+4)%n)
  for(const reverse of [true,false]){
    const s=m.spatialSort(keys,reverse)
    assert.deepEqual(s.sorted,keys.slice().sort((x,y)=>x-y))
    assert.deepEqual(s.indices.map(i=>keys[i]),s.sorted)
    assert.equal(new Set(s.indices).size,n)
    for(const k of seq(n)){
      assert.equal(s.starts[k],sum(s.counts.slice(0,k)))
      assert.equal(s.offsets[k],s.counts[k]?s.sorted.indexOf(k):n)
    }
  }
}
assert.notDeepEqual(m.indexExample(2).indices,m.indexExample(2,true).indices)
for(const h of [.024,.04,.08,.145]){
  const a=m.fluidStep(h,.016,0,.4)
  near(a.predicted[1],a.pos[1]+a.vel[1]/120)
  // Brute force oracle independent of hashing and sorting.
  const distances=a.points.map(p=>Math.hypot(...p.predicted.map((v,k)=>v-a.predicted[k])))
  assert.deepEqual(a.ids.slice().sort((x,y)=>x-y),seq(97).filter(i=>distances[i]<=h))
  near(a.rho,sum(distances.map(d=>Math.max(0,h-d)**2))*15/(2*Math.PI*h**5))
  near(a.near,sum(distances.map(d=>Math.max(0,h-d)**3))*15/(Math.PI*h**6))
  assert.deepEqual(a.velocity,a.updated)
}
const bounced=m.fluidStep(.08,.032,.0005,.4)
assert.equal(bounced.resolved.pos[1],-.5)
near(bounced.resolved.vel[1],-bounced.updated[1]*.4)
assert.deepEqual(m.resolveBox([.7,.1,-.5],[1,2,-3],.5),{pos:[.5,.1,-.5],vel:[-.5,2,1.5]})
for(const wall of [true,false]){
  const w=m.windStep(16,wall,4,true)
  assert.ok(sum(w.after.map(Math.abs))<sum(w.div.map(Math.abs)))
  assert.ok(w.pressure.every(Number.isFinite))
  w.solid.forEach((s,i)=>{if(s)assert.deepEqual(w.projected[i],[0,0])})
  const first=m.windStep(1,wall,4,true)
  first.pressure.forEach((v,i)=>near(v,-w.div[i]/4))
}
for(const eye of [-3,0,5])for(const hide of [false,true]){
  const stages=m.grassSort(eye,hide)
  assert.equal(stages.length,7)
  const keys=stage=>stage.map(p=>p.key)
  assert.deepEqual(keys(stages[6]),keys(stages[0]).sort((a,b)=>a-b))
  assert.equal(new Set(stages[6].map(p=>p.id)).size,8)
}
assert.equal(m.grassWind(6,0).vertices,144)
assert.equal(m.grassWind(6,2).vertices,6)
for(const dt of [0,.1,.4,.8,1]){
  const pool=m.particlePool(4,dt)
  assert.equal(pool.count+pool.dead.length,8)
  assert.equal(pool.updated.filter(Boolean).length,pool.count)
  assert.equal(new Set(pool.dead).size,pool.dead.length)
}
const d=m.displacement(0,.4)
near(sum(d.weights),1)
assert.deepEqual(d.total,d.linear)
assert.notDeepEqual(m.displacement(6,.4).total,d.total)
const clouds=[0,.2,1].map(t=>m.cloudLayers(.25,.36,t))
assert.ok(clouds.every(c=>c.q===clouds[0].q&&c.cover>=0&&c.cover<=1))
assert.notEqual(clouds[0].r,clouds[1].r)

const snap=JSON.parse(await readFile('src/computeSources.json','utf8')),used=new Set()
assert.match(snap.sha,/^1b816f8[0-9a-f]{33}$/)
for(const file of ['Voxels','Fluid','Wind','Motion']){
  const text=await readFile('src/compute'+file+'Lab.tsx','utf8')
  for(const [,id,marks] of text.matchAll(/source\('([^']+)','[^']+',\[([\d,]+)\]/g)){
    const {from,lines}=snap.parts[id]
    for(const n of marks.split(',').map(Number))assert.ok(lines[n-from]?.trim(),id+' line '+n)
    used.add(id)
  }
}
assert.deepEqual(used,new Set(Object.keys(snap.parts)))
assert.equal(new Set(m.computeExperiments.map(e=>e.path)).size,26)
assert.match(m.render(''),/Вычисления на GPU/)
assert.equal(m.computeChapterFor('cpu-render'),undefined)
for(const {path,title} of m.computeExperiments){
  const [,group,id]=path.split('/'),items=m.gpuLabs[group]
  const index=items.findIndex(item=>item[0]===id)
  assert.equal(m.computeChapterFor(path).id,group)
  const html=m.render(group+'/'+id)
  assert.ok(html.includes('blob/'+snap.sha+'/')&&html.includes(title)&&html.includes((index+1)+' из '+items.length),path)
  assert.ok(!/undefined|NaN|Infinity/.test(html),path)
}
console.log('OK: '+m.computeExperiments.length+' GPU compute experiments, '+used.size+' source excerpts, voxels, scan, SPH, wind, grass, particles, animation, noise')
