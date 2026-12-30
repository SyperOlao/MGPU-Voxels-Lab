import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {createRequire} from 'node:module'

async function load(path) {
  const {outputFiles} = await build({
    entryPoints:[path], bundle:true, format:'esm', platform:'node', write:false, loader:{'.wasm':'dataurl'}
  })
  return import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'))
}
{
  const {projectSteps,mapHash,frameStart}=await load('src/projectFlow.ts')
  const {startMoments}=await load('src/startModel.ts')
  const source=createRequire(import.meta.url)('../src/worldSources.json').sources['Source.cpp']
  const {hashes,icons,titles,tips,base,lessons}=await load('src/content.ts')
  const {tourTarget}=await load('src/guide.tsx')
  assert.equal(new Set(hashes).size,hashes.length)
  for(const list of [icons,titles,tips])assert.equal(list.length,hashes.length)
  assert.equal(lessons.length,hashes.length-5)
  assert.deepEqual(tourTarget('frame/5'),{route:4,step:4})
  assert.equal(tourTarget('frame/6'),undefined)
  for(const gpu of [false,true]){
    const steps=projectSteps(gpu)
    assert.equal(new Set(steps.map(s=>s.id)).size,steps.length)
    assert.equal(steps[frameStart].id,'events')
    assert.equal(steps.at(-2).call,'Present')
    assert.equal(steps.at(-1).call,'WM_CLOSE')
    assert.equal(steps.find(s=>s.id==='mesh').call,gpu?'QueueGpuMesh':'CollectMeshes')
    for(const failed of [false,true]){
      const moments=startMoments(gpu,failed)
      assert.deepEqual(moments.map(m=>m.call),['WinMain','VoxelOptions::Parse','SampleApp','Initialize',failed?'return 0':'Run'])
      for(const {lines,call,answers,correct} of moments){
        assert.ok(lines.some(n=>source[n].includes(call)),call)
        assert.ok(answers[correct])
      }
      const active=moments.flatMap(m=>m.lines)
      assert.equal(active.includes(20),failed)
      assert.equal(active.includes(22),!failed)
      assert.ok(moments.find(m=>m.id==='app').result.includes(gpu?'видеокарте':'процессоре'))
    }
    for(const {id,links} of steps){
      assert.equal(mapHash(id,gpu),'#project-map/'+id+(gpu?'/gpu':''))
      assert.ok(links.length)
      for(const [,path] of links){
        const [page,section,tab]=path.split('/')
        assert.ok(hashes.includes(page),path)
        if(page==='architecture')assert.ok(tourTarget(path.slice(page.length+1)),path)
        if(page==='roadmap'){
          assert.ok(base.some(r=>r.id===section&&r.kind==='task'),path)
          if(tab)assert.ok(section==='world-8'&&['weather','flow'].includes(tab),path)
        }
      }
    }
  }
}
const {generateCells,buildVolume,affected,pack,uvAxes,paintVolume,pick}=await load('src/volume.ts')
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
const {drawPixels,displayState,facePixels,overlap,width,height}=await load('src/singleGpuModel.ts')
assert.deepEqual([1,2].map(n=>facePixels.filter(id=>id===n).length),[36,28])
const tested=drawPixels(true,false), reversed=drawPixels(true,true), noTest=drawPixels(false,false)
assert.equal(tested.length,width*height)
assert.deepEqual(tested.map(p=>p.visible),reversed.map(p=>p.visible))
assert.deepEqual(tested[overlap].writes.map(w=>w.passed),[true,false])
assert.deepEqual(reversed[overlap].writes.map(w=>w.passed),[true,true])
assert.equal(tested[overlap].depth,.2)
assert.equal(tested[0].depth,1)
assert.equal(tested.filter(p=>p.depth===.7).length,17)
assert.equal(noTest[overlap].visible.name,'Синий')
assert.equal(drawPixels(false,true)[overlap].visible.name,'Оранжевый')
assert.ok(noTest.every(p=>p.depth===null))
for(let step=0;step<8;step++){
  const {buffers,current,ready,screen,next}=displayState(step)
  assert.equal(current,Math.floor(step/2)+1)
  assert.equal(buffers.filter(b=>b.shown).length,1)
  assert.ok(screen.shown&&screen.finished&&!next.shown)
  assert.equal(screen.frame,current)
  assert.equal(next.frame,current+1)
  assert.equal(buffers.every(b=>b.finished),ready)
  assert.equal(buffers[0].shown,current%2===1)
}
{
  const {bufferFrame,columns,rows,intersection,paints,windowBuffers,advanceWindow}=await load('src/bufferModel.ts')
  const front=bufferFrame(false,0),behind=bufferFrame(true,0)
  assert.equal(front.length,columns*rows)
  assert.equal(front[intersection].visible.name,'Куб')
  assert.equal(front[intersection].visible.depth,.2)
  assert.equal(behind[intersection].visible.name,'Ёлка')
  assert.equal(behind[intersection].visible.depth,.4)
  assert.ok(behind.some(p=>p.visible===p.cube))
  for(const view of [front,behind]){
    for(const {base,cube,visible} of view){
      assert.equal(visible.depth,Math.min(base.depth,cube?.depth??1))
    }
  }
  for(let i=1;i<paints.length;i++){
    const changed=bufferFrame(false,i)
    assert.deepEqual(changed.map(p=>p.visible.depth),front.map(p=>p.visible.depth))
    assert.equal(changed[intersection].visible.color,paints[i].left)
  }
  let queue=windowBuffers()
  for(let i=0;i<6;i++){
    assert.equal(advanceWindow(queue,'show'),queue)
    const prepared=advanceWindow(queue,'prepare'),full=advanceWindow(prepared,'prepare')
    assert.deepEqual(full.slots[queue.shown],queue.slots[queue.shown])
    assert.ok(full.slots.every(s=>s.frame!==null))
    assert.equal(advanceWindow(full,'prepare'),full)
    const next=advanceWindow(full,'show')
    assert.equal(next.slots[queue.shown].frame,null)
    assert.equal(next.slots[next.shown].frame,queue.current+1)
    assert.ok(next.ready&&!next.full)
    queue=advanceWindow(next,'show')
    assert.equal(queue.slots[queue.shown].frame,queue.current)
    assert.equal(queue.slots.filter(s=>s.frame===null).length,2)
  }
  assert.deepEqual(advanceWindow(queue,'reset'),windowBuffers())
}
{
  const {exchange,rgba,transferSize,transferState,transferSteps}=await load('src/dualBufferModel.ts')
  const {bufferFrame,intersection,columns}=await load('src/bufferModel.ts')
  const objects={mode:'objects',sendDepth:true},flat={...objects,sendDepth:false}
  assert.deepEqual(rgba(null),[0,0,0,0])
  for(const behind of [true,false]){
    const reference=bufferFrame(behind,0).map(p=>p.visible)
    const pair=exchange(objects,behind)
    assert.deepEqual(pair.result.map(p=>p.visible),reference)
    assert.equal(pair.result[intersection].gpu,behind?2:1)
    assert.deepEqual(rgba(pair.first[intersection].visible),[255,138,32,255])
    assert.equal(pair.errors,0)
    const pasted=exchange(flat,behind)
    assert.equal(pasted.result[intersection].gpu,1)
    assert.equal(pasted.errors>0,behind)
    for(const share of [25,50,75]){
      const screen={mode:'screen',share}
      const split=exchange(screen,behind)
      assert.equal(split.sendDepth,false)
      assert.ok(split.first.every((p,i)=>!!p.visible!==!!split.second[i].visible))
      assert.ok(split.result.every((p,i)=>p.gpu===(i%columns<columns*share/100?1:2)))
      assert.deepEqual(split.result.map(p=>p.visible),reference)
      assert.equal(transferSize(screen,1920,1080).total,1920*1080*share/100*4)
    }
  }
  assert.equal(transferSize(objects,1920,1080).total,16588800)
  assert.equal(transferSize(flat,3840,2160).total,33177600)
  for(const depth of [false,true]){
    const steps=transferSteps(depth)
    assert.equal(steps.includes('Глубина'),depth)
    const timeline=steps.map((_,step)=>transferState(depth,step))
    assert.ok(timeline.at(-4).colorReady&&!timeline.at(-4).ready)
    assert.equal(timeline.at(-4).depthReady,depth)
    assert.ok(timeline.at(-3).ready&&!timeline.at(-3).merged)
    assert.ok(timeline.at(-2).merged&&!timeline.at(-2).shown)
    assert.ok(timeline.at(-1).shown)
  }
}
const {shares,splitFrame,phases,composition,splitTiming,fastestShare}=await load('src/dualGpuModel.ts')
assert.equal(splitFrame(50).bytes,4147200)
assert.equal(splitFrame(30).left,576)
assert.equal(splitFrame(70).right,576)
for(const share of shares){
  const split=splitFrame(share)
  assert.equal(split.left+split.right,split.width)
  assert.equal(split.bytes+split.right*split.height*4,1920*1080*4)
  for(const slow of [false,true]){
    const {draw1,draw2,send,join,total,wait}=splitTiming(share,slow)
    assert.equal(total,Math.max(draw1+send,draw2)+join)
    assert.equal(wait,Math.max(0,draw1+send-draw2))
    assert.ok(splitTiming(fastestShare(slow),slow).total<=total)
  }
}
assert.equal(splitTiming(50,false).total,95)
assert.equal(fastestShare(true),65)
assert.deepEqual(phases.map((_,i)=>composition(i)),[
  {copied:false,signalled:false,assembled:false,monitor:1},
  {copied:true,signalled:false,assembled:false,monitor:1},
  {copied:true,signalled:true,assembled:false,monitor:1},
  {copied:true,signalled:true,assembled:true,monitor:1},
  {copied:true,signalled:true,assembled:true,monitor:2}
])
{
  const {landscape}=await load('src/landscape.ts')
  const {renderStage}=await load('src/stageRender.ts')
  const {chunkGroups,distribute,renderPair,referenceFrame,differentPixels,viewWidth:w,viewHeight:h,viewCamera,payload,displayZ}=await load('src/voxelGpuModel.ts')
  const {mesh}=landscape(17,0),chunks=chunkGroups(mesh)
  assert.equal(chunks.length,10)
  assert.equal(chunks.reduce((sum,c)=>sum+c.faces,0),mesh.faces.length-mesh.liquid.length)
  const reference=new Uint8ClampedArray(w*h*4)
  renderStage(mesh,viewCamera,0,w,h,reference,undefined,undefined,true)
  const simple=distribute(chunks,false),weighted=distribute(chunks,true)
  const referencePixels=referenceFrame(mesh)
  assert.equal(differentPixels(referencePixels,reference),0)
  const damaged=reference.slice()
  damaged[0]^=255
  damaged[2]^=255
  assert.equal(differentPixels(referencePixels,damaged),1)
  const skew=plan=>Math.abs(chunks.reduce((sum,c)=>sum+(plan.get(c.id)===1?1:-1)*c.faces,0))
  assert.ok(skew(weighted)<skew(simple))
  const plans=[simple,weighted,...[1,2].map(gpu=>new Map(chunks.map(c=>[c.id,gpu]))),
    ...chunks.map(c=>new Map(simple).set(c.id,3-simple.get(c.id)))]
  for(const plan of plans){
    const pair=renderPair(mesh,plan)
    assert.equal(differentPixels(referencePixels,pair.complete),0)
    assert.ok(pair.complete.every((byte,i)=>byte===reference[i]),'Two GPU buffers must reproduce the single pass including water')
    if(plan===simple){
      const {example:i,first,second,opaque,flat}=pair
      assert.ok(pair.overlap>pair.wrong&&pair.wrong>0)
      assert.ok(displayZ(first.depth[i])<displayZ(second.depth[i]))
      assert.equal(opaque.owner[i],first.owner[i])
      assert.notDeepEqual(flat,opaque.pixels)
    }
  }
  assert.equal(displayZ(-Infinity),1)
  assert.equal(payload(1920,1080).frame,16588800)
  assert.equal(payload(3840,2160).second,3981312000)
}
const {frames,initial}=await load('src/traceSteps.ts')
const snippets=createRequire(import.meta.url)('../src/snippets.json')
const {paletteExample,cpuWall,schedule,windowExample,viewExample,suites,testTarget,launchExample,clickExample,worldXZ}=await load('src/lessonModels.ts')
for(const gpu of [false,true])for(const culling of [false,true])for(const bench of [0,1,2]){
  const start=launchExample(gpu,culling,bench,0)
  assert.equal(start.mesher,(gpu?['GPU Merge','GPU Culling']:['CPU Greedy','CPU Culling'])[+culling])
  assert.equal(start.count,[4,4,36][bench])
  assert.equal(start.radius,[1,1,3][bench])
  assert.equal(start.args.includes('--gpu'),gpu)
  assert.equal(start.args.includes('--culling'),culling)
  assert.deepEqual(start.args.filter(a=>a.startsWith('--benchmark')),[[],['--benchmark'],['--benchmark-large']][bench])
  assert.ok(start.canRender&&start.prepared)
}
for(const state of [1,2]){
  const skipped=launchExample(false,false,0,state)
  assert.equal(skipped.canRender,state===2)
  assert.equal(skipped.prepared,false)
}
const stones=[[0,2],[0,0],[0,-2],[-2,-3],null]
const placements=[null,[-1,0],[-1,-2],[-3,-3],null]
for(let pixel=0;pixel<5;pixel++)for(const material of [0,1,2,3]){
  const place=material!==0
  const {path,hit,target,address,grid,edited}=clickExample(pixel,place,material)
  assert.deepEqual(hit&&worldXZ(hit),stones[pixel])
  assert.ok(path.slice(0,-1).every(p=>!p.hit))
  assert.deepEqual(target&&worldXZ(target),place?placements[pixel]:stones[pixel])
  assert.equal(address?.queue.length??0,(place?[0,3,2,1,0]:[2,3,2,1,0])[pixel])
  if(target){
    const {a,b,u,v,queue}=address
    assert.deepEqual([16*a+u,16*b+v],worldXZ(target))
    assert.deepEqual(queue[0],[a,b])
    assert.ok(queue.slice(1).every(([x,z])=>Math.abs(x-a)+Math.abs(z-b)===1))
    assert.equal(grid[target.y][target.x],place?0:3)
    if(place)assert.equal(Math.abs(hit.x-target.x)+Math.abs(hit.y-target.y),1)
    grid[target.y][target.x]=material
  }
  assert.deepEqual(edited,grid)
}
for(let types=1;types<=4;types++)for(let cell=0;cell<16;cell++){
  const p=paletteExample(types,cell)
  assert.equal(p.bytes,[0,512,1024,1024][types-1])
  assert.equal(p.slot,cell%types)
  assert.equal(p.type,p.palette[p.slot])
  assert.equal(p.bit,p.byte*8+p.shift)
}
assert.equal(paletteExample(3,5).type,3)
assert.equal(paletteExample(3,5).shift,2)
assert.deepEqual(schedule(7,0),{count:4,waiting:3,outstanding:4})
assert.deepEqual(schedule(4,7),{count:1,waiting:3,outstanding:8})
assert.deepEqual(schedule(1,8),{count:0,waiting:1,outstanding:8})
for(const covered of [true,false]){
  const wall=cpuWall(covered,true)
  assert.deepEqual([wall.material,wall.blocked,wall.visible,wall.after],covered?[7,2,5,4]:[7,0,7,0])
  assert.deepEqual(wall.front.map(q=>[q.w,q.h]),covered?[[1,2],[1,2],[1,1]]:[[3,2]])
  assert.equal(wall.total,covered?13:6)
  const plain=cpuWall(covered,false)
  assert.equal(plain.front.length,covered?5:6)
  assert.equal(plain.total,covered?26:22)
}
for(const x of [-7,-2,0,1,7])for(const z of [-5,0,3]){
  const w=windowExample(x,z)
  let overlap=0
  for(let i=x-3;i<=x+3;i++)for(let j=z-3;j<=z+3;j++)if(Math.abs(i)<=3&&Math.abs(j)<=3)overlap++
  assert.equal(w.kept,overlap)
  assert.equal(w.changed,49-overlap)
  assert.equal(Math.max(Math.abs(w.cx),Math.abs(w.cz))>3,w.changed>0)
  assert.ok(w.heights.every(h=>h>=3&&h<=13))
}
assert.equal(viewExample(0,false).inside,true)
assert.equal(viewExample(2,false).inside,false)
assert.equal(viewExample(2,false).visible,true)
assert.equal(viewExample(3,true).visible,false)
assert.equal(viewExample(3,true).keep,true)
assert.equal(viewExample(3,false).keep,false)
assert.equal(suites.length,8)
for(const [i,suite] of suites.entries()){
  const {gpu,name,command}=testTarget(i)
  const cmake=snippets[20].lines
  if(gpu)assert.ok(cmake[95].includes('NAME '+name+' COMMAND '+command))
  else {
    assert.ok(cmake[97].includes(suite))
    assert.ok(cmake[98].replaceAll('${suite}',suite).includes('NAME '+name+' COMMAND '+command))
  }
}
const {gpuExample,gpuSteps,gpuLabels}=await load('src/gpuTrace.ts')
const {timing,cueAt,stepDuration}=await load('src/stepTiming.ts')
function checkTiming(step){
  const raw=Array.from({length:step.to-step.from+1},(_,i)=>snippets[step.source].lines[step.from+i])
  const cues=timing(step,String(step.source),raw)
  assert.equal(cues[0].start,0)
  assert.equal(cueAt(cues,1),cues.length-1)
  assert.ok(stepDuration(cues.length)>0)
  cues.forEach((c,j)=>{
    assert.ok(c.lines.length&&c.lines.every(n=>step.active.includes(n)),step.title)
    assert.equal(cueAt(cues,c.start),j)
    if(j)assert.equal(cueAt(cues,c.start-.001),j-1)
  })
  return cues
}
for(const merge of [true,false])for(const neighbor of [true,false]){
  const scene=gpuExample(neighbor,merge)
  assert.equal(scene.blocks.length,18**3)
  assert.equal(scene.blocks.filter(Boolean).length,neighbor?4:3)
  assert.equal(scene.blocks[scene.centers[1]+1],neighbor?3:0)
  assert.deepEqual(scene.types,neighbor?[3,0,3]:[3,3,3])
  assert.equal(scene.mask,(neighbor?0b101:0b111)<<6)
  assert.deepEqual(scene.front.map(q=>q.w),neighbor?[1,1]:merge?[3]:[1,1,1])
  assert.equal(scene.other,merge?5:11)
  assert.equal(scene.total,merge?(neighbor?7:6):(neighbor?13:14))
  const steps=gpuSteps(scene)
  assert.equal(steps.length,6)
  assert.equal(gpuLabels(merge).length,steps.length)
  const highlights=['chunk.GetBlock','Dispatch(VoxelChunk::Size','Block(neighbor)',merge?'firstbitlow':'EmitUnitFace',merge?'WriteHeader(ends':'WriteHeader(mesh','corners[6]']
  steps.forEach((s,i)=>{
    for(const part of s.code){
      const {lines}=snippets[part.source]
      for(let n=part.from;n<=part.to;n++)assert.equal(typeof lines[n],'string')
      assert.ok(part.active.every(n=>n>=part.from&&n<=part.to&&lines[n].trim()))
      const cues=checkTiming(part)
      assert.deepEqual(cues.flatMap(c=>c.lines),part.active)
      if(part.from===44&&part.source===14){
        assert.deepEqual([.2,.5,.75].map(t=>cues[cueAt(cues,t)].lines),[[50],[51,52],[53]])
      }
    }
    const main=s.code[0]
    assert.ok(main.active.some(n=>snippets[main.source].lines[n].includes(highlights[i])))
  })
}
const {runMesher,describe,runBinary,runCulling}=await load('src/greedyTrace.ts')
const {neighbours,binarySteps,cullingStep}=await load('src/meshSteps.ts')
const {assemblyCounts,assemblyStep,sliceCounts,faces,triangles}=await load('src/assembly.ts')
const platform=generateCells(5,false,17)
const patch=buildVolume(platform,false)
const binaryTop=runBinary(platform,5)
for(const {step} of binarySteps(patch.quads[5],5,binaryTop.rows))checkTiming(step)
assert.deepEqual([...binaryTop.rows[89].slice(0,3)],[7,7,1])
assert.deepEqual([...binaryTop.rows[95].slice(0,3)],[0,0,1])
const growth=binarySteps(patch.quads[5],5,binaryTop.rows)
assert.equal(growth[4].mask,binaryTop.rows[89])
assert.equal(growth[5].mask,binaryTop.rows[95])
assert.equal(checkTiming(growth[5].step).find(c=>c.effect==='clear').lines[0],92)
assert.deepEqual(binarySteps(patch.quads[5],5,binaryTop.rows).map(s=>[s.w,s.h]).slice(3,6),[[1,1],[3,1],[3,2]])
const culling=runCulling(platform)
assert.deepEqual(culling.blocks.map(b=>b.first),[0,4,7,12,15,18,22])
const directions=neighbours(platform,[0,0,0],culling.quads.slice(0,4))
assert.deepEqual(directions.map(n=>n.visible),[true,false,true,true,true,false])

globalThis.devicePixelRatio=1
function renderView(model,camera,options){
  const fills=[],segments=[],markers=[]
  let path=[]
  const ctx={
    canvas:{clientHeight:330},save(){},restore(){},translate(){},scale(){},clip(){},
    createRadialGradient(){return {addColorStop(){}}},fillRect(){},setLineDash(){},fillText(){},
    arc(){markers.push(fills.length)},
    setTransform(){},clearRect(){},beginPath(){path=[]},closePath(){},
    moveTo(x,y){path.push([x,y])},lineTo(x,y){path.push([x,y])},
    stroke(){if(path.length===2)segments.push(path)},fill(){fills.push(this.fillStyle)}
  }
  const canvas={clientWidth:445,clientHeight:330,getContext:()=>ctx}
  const screen=paintVolume(canvas,model,camera,options)
  return {screen,fills,segments,markers}
}
function renderCell(camera,side,model=patch,point=[0,0,0]){
  const view=renderView(model,camera,{cell:{point,side}})
  assert.equal(view.fills.length,view.screen.length)
  return view
}
const front={a:-3*Math.PI/4,b:Math.PI/6,z:1}
const plain=renderCell(front),open=renderCell(front,directions[0]),closed=renderCell(front,directions[1])
assert.deepEqual(closed.fills,plain.fills)
assert.equal(closed.segments.length,2) // +Z meets the top and the −X face.
const half=renderView(patch,front,{cell:{point:[0,0,0],side:directions[1]},progress:.5})
const length=([[x,y],[a,b]])=>Math.hypot(a-x,b-y)
assert.ok(Math.abs(length(half.segments[0])*2-length(closed.segments[0]))<1e-6)
assert.deepEqual(open.fills.flatMap((color,i)=>color===plain.fills[i]?[]:[open.screen[i].f.p]),[[0,0,0]])
const below=renderCell({a:.67,b:-.44,z:1},directions[3])
const bottom=below.screen.filter(t=>t.f.p.every(v=>v===0))
assert.deepEqual(bottom.map(t=>[t.f.axis,t.f.sign]),[[1,-1]])
assert.equal(pick(below.screen,bottom[0].x,bottom[0].y),bottom[0].f)
const solid=buildVolume(generateCells(1,false,17),false)
const buried=renderCell(front,directions[1],solid,[7,7,7])
assert.deepEqual(buried.fills,renderCell(front,undefined,solid,[8,8,8]).fills)
assert.equal(buried.segments.length,0)

// On each axis, one foreground voxel covers half of a 2 × 1 rectangle.
// The slice and marker must be drawn between layers, and picking must hit the near face.
const {overlay}=await load('src/sliceScene.tsx')
for(const axis of [0,1,2])for(const sign of [-1,1]){
  const cells=new Uint8Array(platform.length)
  const far=sign>0?0:2,near=2-far
  for(const [layer,u] of [[far,0],[far,1],[near,0]]){
    const p=[0,0,0]
    p[axis]=layer
    p[uvAxes[axis][0]]=u
    cells[pack(...p)]=1
  }
  const model=buildVolume(cells,false)
  const focus=model.quads.findIndex(q=>q.axis===axis&&q.layer===far&&q.sign===sign)
  const camera=d=>({a:axis===0?d*Math.PI/2:d>0?0:Math.PI,b:axis===1?d*Math.PI/2:0,z:1})
  const target={axis,slice:far+Number(sign>0)}
  const frame={...model.quads[focus],key:sign,line:217}
  const cut=overlay({extent:model.extent,target,sign,frame,completed:[],u:0,v:0})
  const view=renderView(model,camera(sign),{cut})
  assert.deepEqual(view.markers,[4]) // two faces, plane and active rectangle
  assert.equal(view.fills.length,6) // marker, then the foreground face
  for(const {f,x,y} of view.screen){
    assert.equal(pick(view.screen,x,y).p[axis],f.p[uvAxes[axis][0]]===0?near:far)
  }
  const reverse=renderView(model,camera(-sign),{cut})
  assert.equal(reverse.fills.length,reverse.screen.length)
  for(const done of [focus,focus+1]){
    const assembly={assembly:true,triangles:true,focus,done}
    for(const d of [sign,-sign]){
      const {fills,screen}=renderView(model,camera(d),assembly)
      assert.equal(fills.length,screen.length) // no second highlight over the foreground
    }
    const isolated=renderView(model,camera(-sign),{...assembly,only:true})
    assert.deepEqual(isolated.screen.map(t=>t.f.q),[focus,focus])
  }
}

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
  const cues=checkTiming(step)
  if([207,217,222].includes(f.line))assert.deepEqual(cues.at(-1).lines,[f.line-1])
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
  checkTiming(st)
  for(let n=st.from;n<=st.to;n++)assert.equal(typeof snippets[st.source].lines[n],'string')
  assert.ok(st.active.length&&st.active.every(n=>n>=st.from&&n<=st.to&&snippets[st.source].lines[n].trim()),st.title)
}
const renderSteps=frames(5,initial())
assert.deepEqual(checkTiming(renderSteps[0]).map(c=>c.lines),[[278],[280],[282],[284],[286]])
assert.deepEqual(renderSteps.map(s=>s.phase),[0,1,2,3,4,5,6])
assert.ok(renderSteps[3].active.some(n=>snippets[7].lines[n].includes('ComputeSsao')))
const {generate}=await load('src/terrain.ts')
const preview=generate(17,false)
assert.ok(preview.faces.every(f=>f.occlusion>=0&&f.occlusion<=4))
assert.ok(preview.faces.some(f=>f.occlusion>0)&&preview.faces.some(f=>!f.occlusion))
for(const [x,z,edges] of [[5,5,[]],[-1,5,[121]],[0,0,[120,124]],[-1,-1,[121,125]]]){
  const steps=frames(2,{...initial(),x,z})
  assert.deepEqual(steps[3].active,[119,...edges])
  assert.deepEqual(steps[4].active,[92,93])
}
const store=new Map()
Object.defineProperty(globalThis,'localStorage',{value:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)}})
const {getMotionSpeed,setMotionSpeed,subscribeMotionSpeed,motionDelta}=await load('src/motionSpeed.ts')
assert.equal(getMotionSpeed(),.5)
const changes=[]
const unsubscribe=subscribeMotionSpeed(()=>changes.push(getMotionSpeed()))
let elapsed=motionDelta(200,0)
setMotionSpeed(.1)
elapsed+=motionDelta(1200,200)
assert.equal(elapsed,200)
assert.equal(motionDelta(0,20),0)
for(const bad of [0,-1,NaN,Infinity,7])setMotionSpeed(bad)
assert.equal(getMotionSpeed(),.1)
setMotionSpeed(.25)
assert.ok([...store.values()].includes('0.25'))
unsubscribe()
setMotionSpeed(4)
assert.equal(motionDelta(1250,1200),200)
assert.deepEqual(changes,[.1,.25])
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
console.log('OK: C++/Wasm greedy traces, mesh assembly, palette, streaming, CPU/GPU, visibility, profiler, code, records and backups')
