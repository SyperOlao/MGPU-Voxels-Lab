import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {readFile} from 'node:fs/promises'
import {createRequire} from 'node:module'

const {outputFiles}=await build({
  stdin:{contents:`
    export * from './src/shadingModel'
    export {prepareScene,revealPass} from './src/motionScene'
    export * from './src/singleFundamentals'
    export {pixelAddress,rgba,columns,rows} from './src/bufferModel'
    export * from './src/effectModel'
    export {singleCoursePath} from './src/singleCourseModel'
    import {renderToStaticMarkup} from 'react-dom/server'
    import {EffectLesson} from './src/effectLesson'
    import {ShadingLesson} from './src/shadingLesson'
    import {passes,passFrame,PassExplanation} from './src/frameLesson'
    export const framePasses=()=>passes.map((_,i)=>({
      code:passFrame(i,()=>{}).code,
      html:renderToStaticMarkup(<PassExplanation pass={i}/>)
    }))
    import {SharedPass} from './src/sharedPass'
    import {Guest} from './src/study'
    import {base} from './src/content'
    import {Roadmap} from './src/roadmap'
    import {VolumeView} from './src/volumeView'
    const tasks=base.filter(r=>r.kind==='task')
    export const lab=()=>renderToStaticMarkup(<Guest>
      {location.hash.startsWith('#greedy')?<VolumeView standalone/>:
        <Roadmap tasks={tasks} selected={location.hash.split('/')[1]} seed={17}/>}
    </Guest>)
    export const shared=()=>renderToStaticMarkup(<SharedPass/>)
    export const render=(dual,selected)=>renderToStaticMarkup(<EffectLesson dual={dual} selected={selected}/>)
    export const shading=()=>renderToStaticMarkup(<ShadingLesson/>)
  `,loader:'tsx',resolveDir:process.cwd()},
  loader:{'.css':'empty','.wasm':'dataurl'},jsx:'automatic',platform:'node',bundle:true,format:'cjs',
  external:['react','react-dom/server'],write:false
})
const bundle={exports:{}}
new Function('module','require',outputFiles[0].text)(bundle,createRequire(import.meta.url))
const m=bundle.exports
// Scrub one canvas after out-of-order selections, then redraw the same pass
// from a new viewpoint. Both images must belong to the current view.
{
  const layers=[]
  const ctx={save(){},restore(){},resetTransform(){},fillRect(){},clearRect(){},
    drawImage(surface){layers.push(surface.frame)}}
  const canvas={ownerDocument:{createElement:()=>({width:200,height:100})},closest:()=>null,getContext:()=>ctx}
  const scope={querySelector:()=>null,querySelectorAll:s=>s==='canvas'?[canvas]:[]}
  const cue={start:0,lines:[]}
  const scene=m.prepareScene(scope,scope,[cue])
  for(const [view,[pass,before]] of [[4,3],[0,'geometry'],[3,2],[1,0],[2,1],[2,1]].entries()){
    const draws=[]
    const release=m.revealPass(canvas,pass,(surface,stage)=>{
      draws.push(stage)
      surface.frame=[view,stage===4?3:stage]
    })
    const seek=time=>{layers.length=0;scene.paint(time,cue);return layers}
    const after=pass===4?3:pass
    assert.deepEqual(draws,[pass])
    assert.deepEqual(seek(0),[[view,before]])
    assert.deepEqual(seek(.5),[[view,before],[view,after]])
    assert.deepEqual(seek(1),[[view,after]])
    assert.deepEqual(draws,pass===4?[pass]:[pass,before])
    release()
  }
  scene.dispose()
}
// A direct link or a reload must open the example named by the URL.
for(const [hash,label] of [
  ['#greedy','По шагам'],['#greedy/culling','Culling'],['#greedy/binary','Greedy'],['#greedy/assembly','Сборка меша'],
  ...['step-1','step-2'].flatMap(id=>[['#roadmap/'+id,'3D-модель'],['#roadmap/'+id+'/code','Срез и код C++']]),
  ['#roadmap/world-6/code','По шагам'],['#roadmap/world-7/slice','Срез 2D']
]){
  globalThis.location={hash}
  const active=[...m.lab().matchAll(/<button[^>]*aria-pressed="true"[^>]*>(.*?)<\/button>/g)]
    .map(match=>match[1].replace(/<[^>]*>/g,''))
  assert.ok(active.includes(label),hash+' → '+label)
}
delete globalThis.location
const close=(v,target)=>assert.ok(Math.abs(v-target)<1e-8,v+' != '+target)
{
  const view=m.projectSign(1,4,90)
  close(view.center,500)
  close(view.visible,200)
  close(m.projectSign(1,8,90).visible,100)
  const clipped=m.projectSign(4.5,4,90)
  assert.equal(clipped.state,'partial')
  assert.deepEqual([clipped.cutLeft,clipped.cutRight],[false,true])
  close(clipped.visible,50)
  const both=m.projectSign(0,2,45)
  assert.deepEqual([both.state,both.cutLeft,both.cutRight],['partial',true,true])
  close(both.visible,800)
  assert.equal(m.projectSign(3,4,90).state,'full')
  close(m.projectSign(-4.5,4,90).visible,50)
  assert.equal(m.projectSign(-5,4,90).state,'outside')
  assert.equal(m.projectSign(0,11,45).state,'depth')
  assert.equal(m.projectSign(0,10,45).state,'full')
  assert.ok(m.projectSign(0,4,45).visible>view.visible)
  for(const z of [1,2]){
    for(let i=0;i<=m.divisions;i++)for(let j=0;j<=m.divisions-i;j++){
      const {weights,rgb}=m.vertexSample(i,j,z)
      close(weights.reduce((a,b)=>a+b),1)
      assert.ok(weights.every(w=>w>=0&&w<=1))
      assert.ok(rgb.every(c=>Number.isInteger(c)&&c>=0&&c<=255))
    }
    assert.deepEqual(m.vertexSample(12,0,z).rgb,m.vertexColors[0])
    assert.deepEqual(m.vertexSample(0,12,z).rgb,m.vertexColors[1])
    assert.deepEqual(m.vertexSample(0,0,z).rgb,m.vertexColors[2])
    close(m.vertexSample(6,6,z).weights[2],0)
  }
  close(m.vertexSample(4,4,1).weights[2],1/3)
  close(m.vertexSample(4,4,2).weights[2],.2)
  assert.equal(m.sailPixel(6,4,0,1).covered,0)
  assert.equal(m.sailPixel(6,4,0,4).covered,1)
  assert.equal(m.sailPixel(6,4,.35,4).covered,3)
  assert.deepEqual(m.sailPixel(0,7,0,4).rgb,m.sailColor)
  assert.deepEqual(m.sailPixel(11,0,0,4).rgb,m.skyColor)
  const allCounts=new Set()
  for(let n=-75;n<=75;n+=5){
    const {covered,rgb}=m.sailPixel(6,4,n/100,4)
    allCounts.add(covered)
    assert.equal(rgb[0],Math.round((covered*255+(4-covered)*42)/4))
  }
  assert.deepEqual([...allCounts],[0,1,2,3,4])
  for(const aligned of [true,false]){
    const {pitch,rowBytes,padding}=m.pixelAddress(0,aligned)
    assert.equal(rowBytes,m.columns*4)
    assert.equal(pitch,aligned?512:384)
    assert.equal(padding,pitch-rowBytes)
    assert.equal(m.pixelAddress(m.columns*2+3,aligned).offset,pitch*2+12)
    assert.equal(m.pixelAddress(m.columns*m.rows-1,aligned).offset+4,pitch*m.rows-padding)
  }
}
assert.deepEqual(m.nextMip([0,1,1,0],2),[.5])
assert.deepEqual(m.nextMip([1,1,0,0,1,1,0,0],4),[1,0])
const n=m.mappedNormal([.8,.5,.9],90)
close(n[0],0);close(n[1],.6);close(n[2],.8)
for(const a of [0,30,120,240]){
  const tree=m.treeBasis(a)
  close(tree.x*tree.rightX+tree.z*tree.rightZ,0)
  close(Math.hypot(tree.rightX,tree.rightZ),1)
}
assert.equal(m.visibility(20,15,false).inView,true)
assert.equal(m.visibility(69,12,false).keep,false)
assert.equal(m.visibility(69,12,true).keep,true)
assert.equal(m.visibility(0,81,true).inView,false)
assert.equal(m.pcf(.5).light,5/9)
assert.equal(m.pcf(.63).light,1/9)
assert.equal(m.pcf(0).light,1)
assert.equal(m.pcf(1).light,0)
assert.equal(m.occlusion(.05,1),0)
assert.equal(m.occlusion(.2,1),1)
assert.equal(m.occlusion(1,1),0)
close(m.ambient([1,0]),1/64)
assert.deepEqual(m.blur([0,1],[0,.21],[0,0],2,false),[0,1])
assert.deepEqual(m.blur([0,1],[0,.1],[0,Math.PI/2],2,false),[0,1])
assert.ok(m.blur([0,1],[0,.2],[0,0],2,false)[0]>0)
assert.equal(m.filterAO(.2,.3,0,6).length,192)
assert.ok(m.shade(40,-40,1,1).highlight>m.shade(40,40,1,1).highlight)
assert.equal(m.shade(40,40,0,1).direct,0)
assert.equal(m.coverage(1,2,.49,255),false)
assert.equal(m.coverage(1,2,.5,255),true)
assert.equal(m.coverage(0,0,1,0),false)
assert.equal(m.terrainUV(1,0,0,.92,.95,'side')[1],.95)
close(m.terrainUV(17,0,0,.92,.95,'stone')[0],m.terrainUV(1,0,0,.92,.95,'stone')[0])
close(m.snowThreshold(-.25,1.5),m.snowThreshold(15.75,1.5))
assert.equal(m.waterPixel(0,false,48,1,1).reflection,0)
close(m.waterPixel(0,true,48,1,1).reflection,.68)
assert.equal(m.waterPixel(.5,true,74,1,1).alpha,0)
assert.equal(m.outline(.5,.5,16,12),0)
assert.equal(m.outline(0,.5,16,12),1)
assert.equal(m.screenRay(.24).hit,null)
assert.equal(m.screenRay(.25).hit,3.75)
assert.equal(m.horizon([2,1],8)[1],0)
assert.equal(m.depthMip([2,2,2,5]).depth,5)
assert.equal(m.circleOfConfusion(12,12,8,12),0)
assert.equal(m.circleOfConfusion(24,12,8,12),12)
assert.deepEqual(m.tileMotion(0),{x:16,y:0})
assert.deepEqual(m.tileMotion(24),{x:0,y:24})
assert.equal(m.particleStep(.35),null)
close(m.particleStep(.2).y,1)
assert.equal(m.grassLod(300,true).vertices,144)
assert.equal(m.grassLod(301,true).vertices,12)
assert.equal(m.grassLod(901,false).vertices,6)
assert.equal(m.densityAt([0,1,2],2).density,5)
close(m.boneOffset(0,2).x,0)
assert.ok(Number.isFinite(m.cloud(-1,4,7)))
const snapshot=JSON.parse(await readFile('src/renderSources.json','utf8'))
assert.match(snapshot.sha,/^603ceb9[0-9a-f]{33}$/)
const used=new Set()
for(const file of ['src/effectLesson.tsx','src/shadingLesson.tsx','src/sharedPass.tsx','src/frameLesson.tsx']){
  const text=await readFile(file,'utf8')
  for(const [,id,marks] of text.matchAll(/snippet\('([^']+)','[^']+',\[([\d,\[\]]+)\]/g)){
    const {from,lines}=snapshot.parts[id]
    for(const n of marks.match(/\d+/g).map(Number))assert.ok(lines[n-from]?.trim(),id+' line '+n)
    used.add(id)
  }
}
assert.deepEqual(used,new Set(Object.keys(snapshot.parts)))
const calls=['RecordShadow','RecordNormals','ComputeSsao','RecordMain','RecordOutput']
const frame=m.framePasses()
assert.equal(frame.length,calls.length)
const marked=part=>part.active.map(n=>part.local.lines[n-part.from]).join('\n')
for(const [i,{code,html}] of frame.entries()){
  assert.ok(html.includes('passComparison'),calls[i])
  assert.ok(marked(code[0]).includes(calls[i]+'('),calls[i])
  for(const part of code)assert.equal(part.local.revision,snapshot.sha)
}
assert.match(marked(frame[1].code[1]),/NormalMap\(\)[\s\S]*NormalDepthMap\(\)/)
assert.match(marked(frame[3].code.find(s=>s.local.path.endsWith('Default.hlsl'))),/ambient \+ directLight/)
assert.match(marked(frame[4].code.at(-1)),/ExecuteCommandList[\s\S]*->Present\(/)
assert.ok(m.shared().includes('GCrossAdapterResource.cpp#L21-L35'))
assert.equal(m.sharedFootprint(960,1080).pitch,3840)
assert.equal(m.sharedFootprint(961,1080).pitch,4096)
assert.equal(m.sharedFootprint(1024,1024).padding,0)
assert.ok(m.shading().includes('ChunkVisibility.h#L44-L58'))
const find=id=>m.effects.find(e=>e.id===id)
assert.equal(m.routing(find('ssr'),true,true).back,'')
assert.equal(m.routing(find('ssr'),true,true).display,2)
assert.ok(m.routing(find('ssr'),true,false).back)
assert.equal(m.routing(find('air'),true,true).send,'')
assert.equal(m.routing(find('hbao'),true,false).send,'Глубина')
assert.equal(m.effects.length,16)
assert.equal(m.singleCoursePath('single-gpu/buffers'),'buffers')
for(const e of m.effects){
  for(const dual of [false,true]){
    const path=(dual?'dual-gpu':'single-gpu')+'/effects/'+e.id
    const route=m.singleCoursePath(path)
    assert.equal(route,path)
    const html=m.render(dual,route.split('/')[2])
    assert.ok(html.includes('href="#'+path+'" aria-current="page"'),path)
    assert.equal(html.match(/aria-current="page"/g)?.length,1,path)
    assert.ok(html.includes('MGPU-'+e.project),e.id)
    assert.ok(html.includes('/blob/'+snapshot.sha+'/'),e.id)
    assert.ok(!html.includes('NaN')&&!html.includes('undefined'),e.id)
    for(const variant of [false,true]){
      const r=m.routing(e,dual,variant)
      assert.equal(!!(r.send||r.back),dual,e.id)
      assert.equal(r.processor,dual?2:1)
    }
  }
}
console.log('OK: voxel shader models, '+used.size+' source excerpts and 16 effects on 1 / 2 GPU')
