import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {createRequire} from 'node:module'

async function load(path) {
  const {outputFiles} = await build({
    entryPoints:[path], bundle:true, format:'esm', platform:'node', write:false, loader:{'.wasm':'dataurl','.cpp':'text'}
  })
  return import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'))
}
{
  const {projectSteps,mapHash,frameStart}=await load('src/projectFlow.ts')
  const {singleChapters}=await load('src/singleCourseModel.ts')
  const {startMoments}=await load('src/startModel.ts')
  const source=createRequire(import.meta.url)('../src/worldSources.json').sources['Source.cpp']
  const {hashes,icons,titles,tips,base,lessons}=await load('src/content.ts')
  const {tourTarget,tourSearch}=await load('src/guide.tsx')
  const {architectureChapterFor,tours,editTrace,editStages,shortcuts}=await load('src/architectureModel.ts')
  assert.equal(architectureChapterFor('architecture'),architectureChapterFor('architecture/launch'))
  assert.equal(architectureChapterFor('architecture/unknown'),architectureChapterFor('architecture'))
  assert.equal(architectureChapterFor('engine/launch'),undefined)
  assert.equal(new Set(tourSearch.map(t=>t.path)).size,39)
  for(const item of tourSearch){
    const {route,step}=tourTarget(item.path.slice('architecture/'.length))
    assert.equal(architectureChapterFor(item.path).id,tours[route].id)
    assert.equal(item.path,tours[route].path+'/'+(step+1))
  }
  assert.equal(new Set(shortcuts.map(([,key])=>key)).size,shortcuts.length)
  for(const seam of [true,false]){
    for(const repeat of [true,false]){
      const trace=editStages.map((_,i)=>editTrace(i,seam,repeat))
      const last=repeat?3:2
      assert.equal(trace[0].chunks,seam?2:1)
      assert.equal(trace[0].x,seam?15:14)
      assert.equal(trace[2].stale,repeat)
      assert.deepEqual(trace.map(s=>s.world),[2,last,last,last,last,last])
      assert.deepEqual(trace.map(s=>s.published),[1,1,1,1,last,last])
      assert.deepEqual(trace.map(s=>s.displayed),[1,1,1,1,1,last])
    }
  }
  assert.equal(new Set(hashes).size,hashes.length)
  for(const list of [icons,titles,tips])assert.equal(list.length,hashes.length)
  assert.equal(lessons.length,hashes.length-5)
  assert.equal(titles[hashes.indexOf('testing')], 'Тестирование')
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
        if(page==='single-gpu'||page==='buffers')assert.ok(singleChapters.some(c=>c.path===path),path)
        if(page==='architecture')assert.ok(tourTarget(path.slice(page.length+1)),path)
        if(page==='roadmap'){
          assert.ok(base.some(r=>r.id===section&&r.kind==='task'),path)
          if(tab)assert.ok(section==='world-8'&&['weather','flow'].includes(tab),path)
        }
      }
    }
  }
}
{
  const {exampleLibrary,openWorld,keepWorld,unchanged,worldMoments,freeWorld}=await load('src/worldWalkModel.ts')
  const {sceneMoments,sceneParts,cameraAngle}=await load('src/sceneWalkModel.ts')
  const {inputMoments,inputDestinations,clickBlock,switchWorld}=await load('src/inputWalkModel.ts')
  const {startUpdate,updateMoments,walk,cameraMap,editSurface,completeUpload}=await load('src/updateWalkModel.ts')
  const {startChunks,chunkMoments,chunkLinks,windowTiles,saveChunk,loadChunk}=await load('src/chunkWalkModel.ts')
  const {startSnapshot,snapshotMoments,snapshotLinks,changed,takeSnapshot,leaveSnapshot,reopenSnapshot,viewGroups}=await load('src/snapshotWalkModel.ts')
  const {startCpuMesh,cpuSample,cpuMeshMoments,cpuMeshLinks,buildCurrent,editCpuMesh,checkCpuMesh,saveCpuMesh,reopenCpuMesh}=await load('src/cpuMeshWalkModel.ts')
  const {chunkMesh}=await load('src/chunkPreview.tsx')
  const {worldPatch}=await load('src/worldPatchModel.ts')
  const {dx12Moments,windowSizes,queueSteps,materials,bufferExample}=await load('src/dx12Model.ts')
  const {sources}=createRequire(import.meta.url)('../src/worldSources.json')
  const verify=(moments,count=5)=>{
    assert.equal(moments.length,count)
    assert.equal(new Set(moments.map(m=>m.id)).size,moments.length)
    for(const {file,from,to,lines,answers,correct} of moments){
      assert.ok(answers[correct])
      assert.ok(lines.length)
      for(const line of lines){
        assert.ok(line>=from&&line<=to&&sources[file]?.[line]?.trim(),file+'#'+line)
      }
    }
  }
  const {gpuSample}=await load('src/gpuMeshModel.ts')
  const {startGpuMesh,gpuMeshMoments,gpuMeshLinks,saveGpuMesh,reopenGpuMesh}=await load('src/gpuMeshWalkModel.ts')
  const {frameMoments,initialFrameOptions,closingResult}=await load('src/projectFrameModel.ts')
  for(const topic of ['render','present','exit']){
    for(const decision of [0,1,2]){
      const options={...initialFrameOptions,decision,done:decision!==0}
      verify(frameMoments(topic,options),topic==='render'?5:3)
    }
  }
  assert.deepEqual([0,1,2].map(closingResult),['saved','cancelled','discarded'])
  const library=exampleLibrary()
  const first=openWorld(library,'first'),last=openWorld(library,'last')
  assert.deepEqual([first.seed,first.slot,first.save],[17,1,undefined])
  assert.deepEqual(last.save,{seed:17,slot:2,blocks:3,turned:true})
  const target={seed:42,slot:2}
  const empty=openWorld(library,target)
  assert.equal(empty.save,undefined)
  const changes={blocks:2,turned:true}
  const saved=keepWorld(library,empty,changes)
  const restored=openWorld(saved,'last')
  assert.deepEqual(restored.save,{...target,...changes})
  assert.deepEqual(openWorld(saved,last).save,last.save)
  assert.equal(openWorld(saved,{...target,slot:1}).save,undefined)
  assert.equal(openWorld(library,target).save,undefined)
  for(const world of [first,last,empty,restored]){
    verify(worldMoments(world,world.save??unchanged,world===restored))
  }
  const unedited=openWorld(keepWorld(library,first,unchanged),'last')
  const occupied=keepWorld(library,first,unchanged)
  const {hashes:routes,base:pages}=await load('src/content.ts')
  const {tourTarget}=await load('src/guide.tsx')
  const {cpuChapterFor:meshChapter}=await load('src/cpuCourseModel.ts')
  const {uploadExample,startUpload,uploadLinks,uploadMoments,prepareUpload,sendUpload,
    editDuringUpload,finishUpload,publishUpload,leaveUpload,reopenUpload}=await load('src/uploadWalkModel.ts')
  const {engineChapterFor:uploadChapter}=await load('src/engineModel.ts')
  const {computeExperiments}=await load('src/computePaths.ts')
  const {cpuExperiments}=await load('src/cpuPaths.ts')
  const {architectureChapterFor:architectureTarget}=await load('src/architectureModel.ts')
  const {singleChapterFor:bufferChapter}=await load('src/singleCourseModel.ts')
  for(const seed of [17,42])for(let height=0;height<=5;height++){
    const m=uploadExample(seed,height)
    assert.equal(m.cpu.quads.length,height?13:6)
    assert.equal(m.cpuBytes,m.cpu.vertices*44+m.cpu.indices*4)
    assert.equal(m.gpuBytes,18**3+64)
    assert.equal(m.gpu.triangles,m.cpu.indices/3)
  }
  for(const gpu of [true,false]){
    const links=uploadLinks(gpu)
    for(const items of Object.values(links))for(const [,path] of items){
      const [route,section,tab]=path.split('/')
      assert.ok(routes.includes(route),path)
      if(route==='architecture'){
        assert.equal(architectureTarget(path)?.id,section)
        if(tab)assert.ok(tourTarget(section+'/'+tab),path)
      }else if(route==='engine')assert.equal(uploadChapter(path)?.id,section)
      else if(route==='buffers')assert.equal(bufferChapter(path)?.id,'buffers')
      else if(route==='compute')assert.ok(computeExperiments.some(e=>e.path===path),path)
      else if(route==='cpu-render'){
        assert.equal(meshChapter(path)?.id,section)
        if(tab)assert.ok(cpuExperiments.some(e=>e.path===path),path)
      }else assert.ok(route==='roadmap'&&pages.some(row=>row.kind==='task'&&row.id===section),path)
    }
    for(const world of [first,last,empty,restored]){
      const initial=startUpload(world)
      const example=uploadExample(world.seed,initial.draft.blocks)
      assert.equal(example.cpuBytes,world.save?.blocks?2600:1200)
      assert.equal(example.gpuBytes,5896)
      assert.equal(example.cpu.quads.length*2,example.gpu.triangles)
      assert.equal(initial.active,null)
      const sent=sendUpload(initial),edited=editDuringUpload(sent)
      assert.equal(publishUpload(sent),sent)
      assert.equal(publishUpload(edited),edited)
      assert.equal(edited.batch.blocks,initial.draft.blocks)
      assert.notEqual(edited.revision,edited.batch.revision)
      const discarded=publishUpload(finishUpload(edited))
      assert.equal(discarded.phase,'discarded')
      assert.equal(discarded.active,null)
      const retry=prepareUpload(discarded)
      assert.equal(retry.target,43)
      assert.equal(retry.batch.blocks,edited.draft.blocks)
      const publish=s=>publishUpload(finishUpload(sendUpload(s)))
      const active=publish(retry)
      assert.deepEqual(active.active,retry.batch)
      const replace=prepareUpload(active,{...active.draft,blocks:5})
      const late=editDuringUpload(sendUpload(replace))
      assert.equal(late.draft.blocks,4)
      assert.deepEqual(publishUpload(finishUpload(late)).active,active.active)
      const accepted=publish(replace)
      assert.deepEqual(accepted.active,replace.batch)
      const {saved:slots,away}=leaveUpload(library,accepted)
      const back=reopenUpload(slots,away)
      assert.equal(back.draft.blocks,5)
      assert.equal(back.draft.turned,world.save?.turned??false)
      assert.equal(back.active,null)
      assert.equal(back.phase,'record')
      assert.equal(back.world.id,world.id)
      for(const s of [initial,{...initial,original:true},sent,edited,finishUpload(edited),discarded,
        retry,active,replace,late,accepted,away,back]){
        const m=uploadExample(world.seed,s.batch.blocks)
        for(const part of [0,1,2]){
          const moments=uploadMoments({...s,part},gpu,m)
          verify(moments)
          assert.deepEqual(moments.map(step=>step.id),Object.keys(links))
        }
      }
    }
  }
  for(const links of [...Object.values(cpuMeshLinks),...Object.values(gpuMeshLinks)])for(const [,path] of links){
    const [route,part]=path.split('/')
    assert.ok(routes.includes(route),path)
    if(route==='architecture')assert.ok(tourTarget(path.slice(route.length+1)),path)
    else if(route==='greedy')assert.ok(['binary','assembly','steps','culling'].includes(part),path)
    else if(route==='cpu-render')assert.equal(meshChapter(path)?.id,'mesh')
    else assert.ok(route==='roadmap'&&pages.some(row=>row.kind==='task'&&row.id===part),path)
  }
  for(const seed of [17,42])for(let n=0;n<=5;n++){
    const m=cpuSample(seed,n)
    for(const cover of [false,true])for(const merge of [false,true]){
      const sample=gpuSample(seed,n,cover,merge)
      const count=merge?(n?13:6)+Number(cover):28+4*n-Number(cover)
      assert.equal(sample.solid,m.solid)
      assert.equal(sample.squares.length,m.squares.length-Number(cover))
      assert.equal(sample.counts.reduce((sum,c)=>sum+c),sample.squares.length)
      assert.equal(sample.quads.reduce((sum,q)=>sum+q.w*q.h,0),sample.squares.length)
      assert.deepEqual(sample.draw,[6,count,0,0])
      assert.equal(sample.triangles,count*2)
      assert.equal(sample.words.length,count)
      assert.deepEqual(sample.frontSquares.map(q=>q.u),cover?[0,2,3]:[0,1,2,3])
      assert.equal(sample.words[sample.quads.indexOf(sample.top[0])]>>>23,seed===17?0:3)
      assert.deepEqual(sample.front.map(q=>[q.u,q.w]),merge?
        cover?[[0,1],[2,2]]:[[0,4]]:
        (cover?[0,2,3]:[0,1,2,3]).map(x=>[x,1]))
      if(!cover){
        const geometry=quads=>quads.map(q=>[0,8,16,24].map(i=>q.vertices.slice(i,i+3).join()).sort().join('|')).sort()
        assert.deepEqual(geometry(sample.quads),geometry(merge?m.quads:m.squares))
      }
      const state={...startGpuMesh(freeWorld(library,seed)),draft:{blocks:n,turned:n>0},cover,merge}
      for(const part of [0,1,2,3]){
        const moments=gpuMeshMoments({...state,part},sample)
        verify(moments)
        assert.deepEqual(moments.map(step=>step.id),Object.keys(gpuMeshLinks))
      }
      const {saved:records,away}=saveGpuMesh(library,state)
      verify(gpuMeshMoments(away,sample))
      assert.deepEqual(records.files[state.world.id],{seed,slot:state.world.slot,...state.draft})
      const back=reopenGpuMesh(records,away)
      const rebuilt=gpuSample(back.world.seed,back.draft.blocks,back.cover,back.merge)
      assert.deepEqual(rebuilt.words,sample.words)
      assert.deepEqual(rebuilt.quads,sample.quads)
      verify(gpuMeshMoments(back,rebuilt))
    }
    assert.equal(m.ground,seed===17?1:4)
    assert.equal(m.solid,8+n)
    assert.equal(m.hidden,20+2*n)
    assert.equal(m.squares.length,28+4*n)
    assert.deepEqual(m.top.map(q=>[q.w,q.h]),n?[[4,1],[2,1],[1,1]]:[[4,2]])
    assert.equal(m.quads.length,n?13:6)
    assert.equal(m.vertices,4*m.quads.length)
    assert.equal(m.indices,6*m.quads.length)
    for(const stage of m.stages)assert.equal(stage.reduce((sum,q)=>sum+q.w*q.h,0),m.squares.length)
    const initial=startCpuMesh(freeWorld(library,seed))
    const draft={blocks:n,turned:n%2===1,view:{x:2,z:5,follow:true}}
    const state=editCpuMesh(initial,draft)
    for(const merge of [0,1,2])for(const triangle of [0,1,2]){
      const moments=cpuMeshMoments({...state,split:!merge,merge,triangle},m)
      verify(moments)
      assert.deepEqual(moments.map(step=>step.id),Object.keys(cpuMeshLinks))
    }
    const late=editCpuMesh(state,{...draft,blocks:n===5?4:n+1},true)
    assert.equal(late.ticket.blocks,n)
    assert.equal(checkCpuMesh(late).status,'stale')
    assert.equal(checkCpuMesh(buildCurrent(late)).status,'queued')
    const queued=checkCpuMesh(state)
    assert.equal(queued.status,'queued')
    verify(cpuMeshMoments(queued,m))
    const {saved:records,away}=saveCpuMesh(library,queued)
    assert.deepEqual(records.files[state.world.id],{seed,slot:state.world.slot,...draft})
    verify(cpuMeshMoments(away,m))
    const back=reopenCpuMesh(records,away)
    assert.equal(back.status,'pending')
    assert.equal(back.world.id,state.world.id)
    const rebuilt=cpuSample(back.world.seed,back.draft.blocks)
    assert.deepEqual(rebuilt.quads,m.quads)
    verify(cpuMeshMoments(back,rebuilt))
    verify(cpuMeshMoments({...back,original:true},rebuilt))
  }
  for(const links of Object.values(snapshotLinks))for(const [,path] of links){
    const [route,part,tab]=path.split('/')
    assert.ok(routes.includes(route),path)
    if(route==='architecture')assert.ok(tourTarget(path.slice(route.length+1)),path)
    else {
      assert.equal(route,'roadmap')
      assert.ok(pages.some(row=>row.kind==='task'&&row.id===part),path)
      if(tab)assert.equal(path,'roadmap/world-8/weather')
    }
  }
  for(const turned of [false,true])for(const shadows of [false,true]){
    const areas=viewGroups(turned,shadows)
    assert.deepEqual(areas.filter(a=>a.kind==='visible').map(a=>a.label),turned?['В','Г']:['А','Б'])
    assert.equal(areas.filter(a=>a.kind===(shadows?'shadow':'skip')).length,2)
  }
  for(const world of [first,last,empty,restored,unedited]){
    const initial=startSnapshot(world)
    assert.equal(changed(initial),false)
    assert.equal(takeSnapshot(initial),initial)
    const pose={blocks:initial.shot.blocks+1,turned:!initial.shot.turned,view:{x:1,z:2,follow:false}}
    const edited={...initial,draft:pose}
    assert.ok(changed(edited))
    assert.equal(edited.shot.blocks,world.save?.blocks??0)
    const shot=takeSnapshot(edited)
    assert.equal(changed(shot),false)
    assert.equal(shot.previous,initial.shot.blocks)
    assert.equal(shot.number,2)
    assert.equal(shot.world.save,world.save)
    for(const state of [initial,edited,shot])for(const phase of [0,1,2])for(const rain of [true,false]){
      const moments=snapshotMoments({...state,phase,rain,base:rain,shadows:!rain})
      verify(moments)
      assert.deepEqual(moments.map(m=>m.id),Object.keys(snapshotLinks))
      assert.equal(moments[2].call,phase?'PublishCompletedUploads':'FrameRing::Acquire')
      assert.equal(moments[4].call,rain?'PrepareObjects':'PrepareFrame')
    }
    const {saved:records,away}=leaveSnapshot(library,{...shot,rain:true,shadows:false})
    verify(snapshotMoments(away))
    const back=reopenSnapshot(records,away)
    verify(snapshotMoments(back))
    assert.equal(back.world.id,world.id)
    assert.deepEqual(back.shot,{seed:world.seed,slot:world.slot,...pose})
    assert.equal(back.number,1)
    assert.equal(back.rain,false)
    assert.equal(back.shadows,true)
    assert.equal(back.visit,'back')
  }
  for(const [id,links] of Object.entries(chunkLinks)){
    assert.ok(links.length,id)
    for(const [label,path] of links){
      const [route,part]=path.split('/')
      assert.ok(routes.includes(route),label)
      if(route==='roadmap')assert.ok(pages.some(row=>row.kind==='task'&&row.id===part),path)
      else if(part)assert.equal(path,'chunks/slice')
    }
  }
  assert.equal(windowTiles(false).filter(t=>t.kind==='inside').length,9)
  assert.deepEqual(['kept','new','left'].map(k=>windowTiles(true).filter(t=>t.kind===k).length),[6,3,3])
  for(const world of [first,last,empty,restored]){
    const state=startChunks(world)
    for(const phase of [0,1,2])for(const moved of [false,true]){
      const moments=chunkMoments({...state,phase,moved,layers:moved?7:16,late:phase===2&&moved})
      verify(moments)
      assert.deepEqual(moments.map(m=>m.id),Object.keys(chunkLinks))
      assert.equal(moments[3].lines.includes(289),phase===2&&!moved)
    }
    const draft={blocks:4,turned:true,view:{x:4,z:2,follow:true}}
    const {saved:records,away}=saveChunk(library,{...state,draft})
    verify(chunkMoments(away))
    assert.equal(away.draft.blocks,0)
    const back=loadChunk(records,away)
    verify(chunkMoments(back))
    assert.deepEqual(back.draft,{seed:world.seed,slot:world.slot,...draft})
    assert.equal(back.world.id,world.id)
    assert.equal(openWorld(records,'last').id,world.id)
  }
  assert.equal(freeWorld(occupied,17).slot,3)
  assert.equal(freeWorld(occupied,42).slot,1)
  assert.deepEqual(clickBlock(0,false),{blocks:0,action:'empty'})
  assert.deepEqual(clickBlock(5,true),{blocks:5,action:'full'})
  assert.deepEqual(clickBlock(1,false),{blocks:0,action:'remove'})
  const placed=clickBlock(last.save.blocks,true)
  assert.equal(placed.blocks,4)
  const afterClick=keepWorld(library,last,{...last.save,blocks:placed.blocks})
  assert.equal(openWorld(afterClick,'last').save.blocks,4)
  assert.equal(openWorld(afterClick,'last').save.turned,true)
  const pending={blocks:1,turned:true}
  const opened=switchWorld(library,undefined,undefined,freeWorld(library,42),false)
  assert.equal(opened.current.save.blocks,0)
  const failed=switchWorld(opened.library,opened.current,pending,last,true)
  assert.equal(failed.library,opened.library)
  assert.equal(failed.current,opened.current)
  assert.equal(failed.edit,pending)
  assert.equal(failed.library.files[opened.current.id].blocks,0)
  const resumed=switchWorld(failed.library,failed.current,failed.edit,last,false)
  assert.equal(resumed.current.save.blocks,3)
  assert.equal(resumed.current.save.turned,true)
  assert.equal(resumed.edit,undefined)
  assert.equal(resumed.library.files[opened.current.id].blocks,1)
  const same=switchWorld(resumed.library,resumed.current,pending,last,false)
  assert.equal(same.edit,pending)
  const sameMoments=inputMoments(last,0,0,pending,undefined,false,same.current)
  verify(sameMoments)
  assert.ok(!sameMoments[2].lines.includes(141))
  assert.deepEqual(inputDestinations.map(i=>sameMoments[i].id),['world','click','frame'])
  for(const world of [freeWorld(library,17),last,restored]){
    for(const phase of [-1,0,1,2])for(const event of [0,1,2]){
      const moments=inputMoments(world,event,phase,world.save??unchanged,phase===2?placed.action:undefined,phase===2)
      verify(moments)
      assert.equal(moments[0].lines.includes(236),event===2)
      assert.equal(moments[2].error,phase===-1)
      assert.equal(moments[2].lines.includes(150),phase===2)
    }
  }
  for(const world of [first,last,restored,unedited]){
    const state=startUpdate(world)
    const {view,surface}=state
    assert.equal(surface.blocks,world.save?.blocks??0)
    assert.equal(surface.visible,undefined)
    assert.equal(editSurface(surface,1),surface)
    const forward=walk(view,state.turned,1)
    assert.deepEqual(walk(forward,state.turned,-1),view)
    assert.deepEqual([forward.x,forward.z],state.turned?[4,3]:[3,2])
    assert.equal(cameraMap(forward).top,2)
    const moved=walk({...forward,follow:true},!state.turned,1)
    assert.deepEqual(cameraMap(moved),{x:4,z:2,left:3,top:1})
    const edge=walk(moved,true,1)
    assert.equal(walk(edge,true,1),edge)
    const shown=completeUpload(surface)
    assert.equal(shown.visible,surface.blocks)
    const revised=editSurface(editSurface(shown,1),1)
    assert.equal(revised.visible,shown.visible)
    assert.deepEqual([revised.upload,revised.revision],[2,3])
    const rejected=completeUpload(revised)
    assert.equal(rejected.discarded,2)
    assert.equal(rejected.visible,shown.visible)
    const current=completeUpload(rejected)
    assert.equal(current.visible,shown.blocks+2)
    assert.equal(current.upload,undefined)
    const back=completeUpload(editSurface(current,-1))
    assert.equal(back.visible,current.visible-1)
    const records=keepWorld(library,world,{blocks:current.blocks,turned:!state.turned,view:moved})
    const again=startUpdate(openWorld(records,'last'),true)
    assert.deepEqual(again.view,moved)
    assert.equal(again.turned,!state.turned)
    assert.equal(again.surface.blocks,current.blocks)
    verify(updateMoments(again))
    for(const layer of [0,1,2])for(const step of [surface,shown,revised,rejected,current]){
      const moments=updateMoments({...state,minimized:layer===1,layer,surface:step,view:layer?moved:view})
      verify(moments)
      assert.equal(moments[1].call,layer===1?'SampleApp::CanRender':'SampleApp::Update')
      assert.equal(moments[3].lines.includes(81),layer===2)
      assert.equal(moments[4].lines.includes(253),step.upload===undefined)
    }
    const data=world.save??unchanged
    for(const part of sceneParts.keys())for(const layer of [0,1,2]){
      const moments=sceneMoments(world,part,layer,undefined,data,false)
      verify(moments)
      const modules=moments[1]
      assert.ok(modules.lines.some(n=>sources[modules.file][n].includes(
        ['CameraModule','LightingModule','SkyModule','VoxelModule'][part])))
      assert.equal(moments[3].lines.includes(145),!!world.save)
      assert.equal(moments[3].lines.includes(152),!world.save)
    }
    if(world.save)verify(sceneMoments(world,3,2,cameraAngle(data),data,true))
  }
  for(const seed of [17,42]){
    const patch=worldPatch(seed),original=patch.mesh(0)
    const whole=chunkMesh(patch,16,0),tower=chunkMesh(patch,16,5)
    assert.equal(tower.chunks,1)
    assert.equal(tower.solid-whole.solid,5)
    assert.equal(new Set(tower.faces.filter(f=>f.highlight).map(f=>f.p.join(','))).size,5)
    assert.ok(chunkMesh(patch,2,0).solid<=2*256)
    assert.deepEqual(chunkMesh(patch,16,0).counts,whole.counts)
    assert.ok(original.solid)
    for(const count of [1,3,5]){
      const edited=patch.mesh(count)
      assert.equal(edited.solid-original.solid,count)
      const highlighted=new Set(edited.faces.filter(f=>f.highlight).map(f=>f.p.join(',')))
      assert.equal(highlighted.size,count)
      assert.equal(edited.counts[6]-original.counts[6],count)
    }
    assert.deepEqual(patch.mesh(0).counts,original.counts)
  }
  assert.deepEqual([0,1,2,3,4].map(bufferExample),[
    {shown:null,next:1},{shown:1,next:2},{shown:2,next:3},{shown:3,next:1},{shown:1,next:2}
  ])
  for(const [phase,call] of ['InitMainWindow','CreateWindowW','ShowWindow'].entries()){
    for(const frame of [0,1,3,4]){
      const moments=dx12Moments(0,false,0,0,phase,frame)
      verify(moments)
      assert.equal(moments[0].call,call)
      assert.equal(moments[1].call,frame?'Present':'CreateSwapChain')
      for(const moment of moments.slice(0,2)){
        assert.ok(moment.lines.some(n=>sources[moment.file][n].includes(moment.call))||
          sources[moment.file][moment.from].includes(moment.call))
      }
    }
  }
  for(const size of windowSizes.keys())for(const four of [false,true]){
    for(const step of queueSteps.keys())for(const material of materials.keys()){
      verify(dx12Moments(size,four,step,material))
    }
  }
}
{
  const {engineTopics,engineTopic,engineChapterFor,windowEvent,initialWindow,windowLog,windowLogLimit,travel,frameSteps,frameStatus,resizeStatus,resizeSteps,
    cameraStep,setupStatus,setupSteps,initialUpload,uploadStep,intervals,stepMs,simulateFrames,exitStep}=await load('src/engineModel.ts')
  const {hashes}=await load('src/content.ts')
  assert.ok(hashes.includes('engine'))
  assert.equal(engineTopic('').id,'win32')
  assert.equal(engineTopic('unknown').id,'win32')
  assert.equal(engineChapterFor('engine'),engineChapterFor('engine/win32'))
  assert.equal(engineChapterFor('engine/unknown'),engineChapterFor('engine'))
  assert.equal(engineChapterFor('single-gpu'),undefined)
  assert.equal(engineChapterFor('engine/terms').id,'terms')
  assert.equal(engineChapterFor('engine/test').id,'test')
  assert.equal(engineChapterFor('engine/simulation').id,'simulation')
  assert.equal(engineChapterFor('engine/exit').id,'exit')
  for(const {ms} of intervals){
    const results=simulateFrames(ms,true)
    assert.equal(ms.reduce((sum,n)=>sum+n,0),100)
    assert.equal(results.at(-1).cm,30)
    for(const [i,f] of results.entries()){
      assert.equal(f.before,results[i-1]?.remainder??0)
      assert.equal(f.before+f.dt,f.steps*stepMs+f.remainder)
      assert.ok(f.remainder>=0&&f.remainder<stepMs)
    }
  }
  assert.deepEqual(simulateFrames([10,10,60,10,10],true).map(f=>f.steps),[0,1,3,0,1])
  assert.equal(simulateFrames([10,10,60,10,10],false).at(-1).cm,18)
  assert.equal(simulateFrames([12,12,12],true).at(-1).remainder,16)
  const failedExit=exitStep('playing','close',false)
  assert.equal(failedExit,'error')
  assert.equal(exitStep(failedExit,'retry',false),'error')
  assert.equal(exitStep(failedExit,'retry',true),'saved')
  assert.equal(exitStep(failedExit,'discard',false),'discarded')
  assert.equal(exitStep(failedExit,'cancel',false),'cancelled')
  assert.equal(exitStep('cancelled','close',true),'saved')
  assert.equal(exitStep('discarded','reset',true),'playing')
  assert.equal(cameraStep(['W'],0).z,.25)
  assert.equal(cameraStep(['W'],90).x,.25)
  assert.equal(cameraStep(['D','Shift'],90).z,-2.5)
  assert.equal(cameraStep(['W','S','A','D'],45).distance,0)
  assert.equal(cameraStep(['W','D'],0).distance,Math.hypot(.25,.25))
  for(const count of [2,3]){
    assert.deepEqual(setupStatus(2,count),{buffers:0,views:0,ready:false})
    assert.deepEqual(setupStatus(3,count),{buffers:count,views:0,ready:false})
    assert.deepEqual(setupStatus(setupSteps.length,count),{buffers:count,views:count,ready:true})
  }
  const sent=uploadStep(initialUpload,'send')
  assert.equal(uploadStep(sent,'publish'),sent)
  const complete=state=>uploadStep(uploadStep(state,'finish'),'publish')
  assert.equal(complete(sent).visible,2)
  const stale=complete(uploadStep(sent,'edit'))
  assert.deepEqual(stale,{requested:3,visible:1,sent:0,completed:8,target:9})
  const retry=uploadStep(stale,'send')
  assert.equal(uploadStep(retry,'publish'),retry)
  assert.equal(complete(retry).visible,3)
  const analysis=await load('src/engineAnalysis.ts')
  const {frameExperiments}=await load('src/frameExperiments.ts')
  const {examples,frameFiles,framePath,exampleIndex,changes,firstRun,previewFrame,initialPicture,cubeIndices,surfaceWidth}=await load('src/frameLessonModel.ts')
  for(const [stage,file] of frameFiles.entries()){
    const experiment=frameExperiments[examples[stage].id]
    assert.ok(experiment.task&&experiment.result&&experiment.lines.length>=2)
    for(const [n,label] of experiment.lines){
      assert.ok(label&&file[n-1]?.code.trim()&&file[n-1].note,examples[stage].file+' → '+n)
    }
    const path=framePath(stage).slice('#engine/'.length)
    assert.equal(engineTopic(path).id,'first-frame')
    assert.equal(engineChapterFor('engine/'+path).topic,engineTopic(path))
    assert.equal(exampleIndex(path),stage)
    for(const line of file){
      if(line.code.trim())assert.ok(line.note,examples[stage].file+' line '+line.n)
      if(stage&&!line.added&&line.code.trim())assert.ok(frameFiles[stage-1].some(l=>l.code===line.code))
    }
    for(const [,n] of examples[stage].stops)assert.ok(file[n-1].note)
    for(const [n] of changes[stage])assert.ok(file[n-1].note)
    assert.match(examples[stage].source,/ClearRenderTargetView[\s\S]*Present\(1, 0\)/)
    const {source,file:filename,id}=examples[stage]
    assert.ok(source.includes('MessageBoxW(nullptr, error, L"'+filename.slice(0,-4)+'"'),filename)
    if(['chunk','world','stream','greedy','frustum'].includes(id)){
      assert.match(source,/CullMode = D3D12_CULL_MODE_BACK;/)
      // Reverse-Z needs the same convention in the projection, PSO and both clear values.
      assert.match(source,/XMMatrixPerspectiveFovLH\(.*100\.0f, 0\.1f\)/)
      assert.match(source,/DepthFunc = D3D12_COMPARISON_FUNC_GREATER;/)
      assert.match(source,/clear\.DepthStencil\.Depth = 0\.0f;/)
      assert.match(source,/ClearDepthStencilView\(dsv, D3D12_CLEAR_FLAG_DEPTH, 0,/)
    }
  }
  assert.ok(firstRun.every(n=>frameFiles[0][n-1].note))
  assert.match(frameFiles[0][firstRun[0]-1].code,/wWinMain/)
  assert.match(frameFiles[0][114].code,/ClearRenderTargetView/)
  assert.match(frameFiles[1][218].code,/DrawInstanced\(3,/)
  assert.match(frameFiles[2][284].code,/DrawIndexedInstanced\(36,/)
  assert.equal(cubeIndices.length,36)
  assert.deepEqual([...new Set(cubeIndices)].sort(),[0,1,2,3,4,5,6,7])
  const preview=patch=>previewFrame({...initialPicture,...patch})
  const background=preview({}),pixel=(img,x,y)=>[...img.slice((y*surfaceWidth+x)*4,(y*surfaceWidth+x)*4+4)]
  assert.deepEqual(pixel(background,0,0),[15,89,219,255])
  assert.deepEqual(pixel(preview({warm:true}),0,0),[250,122,41,255])
  const tri=preview({stage:1})
  assert.deepEqual(pixel(tri,0,0),pixel(background,0,0))
  assert.notDeepEqual(pixel(tri,surfaceWidth/2,50),pixel(background,0,0))
  assert.deepEqual(pixel(preview({stage:1,shift:.5}),surfaceWidth/2,50),pixel(background,0,0))
  const cube=preview({stage:2})
  for(const change of [{count:2},{depth:false},{angle:90},{wire:true}]){
    const different=preview({stage:2,...change})
    assert.ok(cube.some((v,i)=>v!==different[i]))
  }
  const {home,fly,turn,lighting,initialScene,sampleCrate,previewScene,crateStart}=await load('src/frameScene.ts')
  assert.deepEqual(examples.slice(3).map(e=>e.id),['texture','light','camera','instances','chunk','world','stream','greedy','frustum'])
  for(let stage=3;stage<6;stage++){
    const source=examples[stage].source
    assert.match(source,/CopyTextureRegion[\s\S]*PIXEL_SHADER_RESOURCE[\s\S]*CreateShaderResourceView/)
    const rows=frameFiles[stage].filter(line=>/"[0-5]{16}"/.test(line.code))
    assert.equal(rows.length,16)
    if(stage===3)assert.equal(rows[0].n,crateStart)
    rows.forEach(({note},y)=>assert.ok(note.startsWith('Ряд '+y+' ')))
    assert.match(source,/\.Sample\(nearest, input.uv\)/)
  }
  assert.deepEqual(sampleCrate(.01,.01),[57,32,40,255].map(n=>n/255))
  assert.deepEqual(sampleCrate(.15,.1),sampleCrate(-.85,1.1))
  assert.notDeepEqual(sampleCrate(.15,.1),sampleCrate(.01,.01))
  const texture=previewScene(initialScene,false),lit=previewScene(initialScene)
  assert.deepEqual(pixel(texture,0,0),pixel(background,0,0))
  assert.notDeepEqual(pixel(texture,256,160),pixel(background,0,0))
  const differs=(a,b)=>a.some((v,i)=>v!==b[i])
  assert.ok(differs(texture,lit))
  for(const patch of [{uv:true},{tiles:2},{angle:90},{sun:180},{ambient:1}])
    assert.ok(differs(lit,previewScene({...initialScene,...patch})))
  const shades=lighting(initialScene)
  assert.equal(shades.length,6)
  assert.ok(shades.every(f=>f.shade>=initialScene.ambient&&f.shade<=1))
  assert.ok(shades[0].shade>shades[1].shade)
  assert.ok(lighting({...initialScene,ambient:1}).every(f=>f.shade===1))
  const walk=(camera,keys,dt=.05)=>fly(camera,new Set(keys),dt)
  assert.equal(walk(home,'WSAD'),home)
  assert.equal(walk(home,'W',1).z,-4.85)
  assert.equal(walk(home,'S').z,-5.15)
  const diagonal=walk(home,'WD')
  assert.ok(Math.abs(Math.hypot(diagonal.x,diagonal.z+5)-.15)<1e-8)
  assert.equal(turn(home,0,999).pitch,-85)
  assert.equal(turn(home,0,-999).pitch,85)
  const right=turn(home,450,0)
  assert.ok(Math.abs(walk(right,'W').x-.15)<1e-8)
  assert.ok(walk(turn(home,0,-100),'W').y>0)
  assert.ok(differs(lit,previewScene({...initialScene,camera:diagonal})))
  for(const camera of [right,{...home,z:-105},{...home,z:5}]){
    assert.ok(!differs(background,previewScene({...initialScene,camera})))
  }
  assert.ok(differs(background,previewScene({...initialScene,camera:{...home,z:0}})))
  const {voxelDefaults,buildVoxels,cellIndex,instancePosition,terrainHeight,generate,previewVoxels,startCamera}=await load('src/frameVoxels.ts')
  const voxels=(stage,patch={})=>buildVoxels(stage,{...voxelDefaults,...patch})
  const imageFor=(stage,patch={},selected=-1)=>previewVoxels(voxels(stage,patch),startCamera(stage),selected)
  for(let stage=6;stage<9;stage++){
    const file=frameFiles[stage]
    for(const n of [41,42,59,73,78,79]){
      assert.equal(file.filter(row=>row.code===frameFiles[5][n-1].code).length,1)
    }
    const pixels=imageFor(stage)
    const sky=pixel(pixels,0,0)
    assert.deepEqual(sky,[133,201,250,255])
    assert.notDeepEqual(pixel(pixels,256,160),sky)
    assert.match(examples[stage].source,/DrawIndexedInstanced\(/)
    for(const [n] of changes[stage])assert.ok(file[n-1].added,examples[stage].file+' change '+n)
  }
  assert.deepEqual(instancePosition(6,4,true),{column:2,row:1,x:.675,z:-.675})
  assert.equal(voxels(6,{grid:1}).quads.length,6)
  assert.equal(voxels(6).blocks,16)
  assert.equal(voxels(6,{grid:6}).draws,1)
  assert.ok(differs(imageFor(6),imageFor(6,{gap:false})))
  assert.ok(differs(imageFor(6),imageFor(6,{},6)))
  assert.equal(cellIndex(2,1,3),90)
  assert.equal(cellIndex(7,7,7),511)
  for(let layers=1;layers<=8;layers++){
    const chunk=voxels(7,{layers}),all=voxels(7,{layers,hideInside:false})
    assert.equal(chunk.blocks,64*layers)
    assert.equal(chunk.quads.length,2*(64+16*layers))
    assert.equal(all.quads.length,chunk.blocks*6)
    assert.equal(chunk.internal,all.quads.length-chunk.quads.length)
    assert.equal(chunk.meshes[0].count,chunk.quads.length*6)
  }
  assert.ok(differs(imageFor(7,{spread:true}),imageFor(7,{spread:true,hideInside:false})))
  const insideChunk=previewVoxels(voxels(7),{...home,z:0})
  assert.ok(insideChunk.every((v,i)=>v===insideChunk[i%4]))
  const map=generate(true,voxelDefaults)
  assert.equal(map.chunks.length,9)
  for(let z=0;z<24;z++)for(let x=0;x<24;x++){
    const h=terrainHeight(x,z,42)
    assert.ok(h>=1&&h<=8)
    assert.equal(map.get(x,h,z),0)
    assert.equal(map.get(x,h-1,z),h<=3?4:3)
    if(h>1)assert.equal(map.get(x,h-2,z),2)
    if(h>3)assert.equal(map.get(x,h-4,z),1)
  }
  for(const p of [[-1,0,0],[24,0,0],[0,0,24],[0,-1,0],[0,8,0]])assert.equal(map.get(...p),0)
  const landscape=voxels(8),separate=voxels(8,{checkBorders:false})
  // Counts from a native FirstWorld.cpp run, including the two faces at each covered seam.
  assert.deepEqual([landscape.blocks,landscape.draws,landscape.quads.length,separate.quads.length],[2820,9,2050,2996])
  assert.equal(landscape.seams,separate.quads.length-landscape.quads.length)
  assert.equal(voxels(8,{seed:43}).quads.length,2168)
  assert.deepEqual(landscape,voxels(8,{seed:42}))
  let end=0
  for(const {first,count} of landscape.meshes){
    assert.equal(first,end)
    assert.equal(count%6,0)
    end+=count
  }
  assert.equal(end,landscape.quads.length*6)
  assert.ok(differs(imageFor(8),imageFor(8,{seed:43})))
  assert.ok(differs(imageFor(8,{spread:true}),imageFor(8,{spread:true,checkBorders:false})))
  const {chunkAt,streamWindow,consumeMask,boxTest,drawWindow}=await load('src/frameStream.ts')
  for(let stage=9;stage<=11;stage++){
    const file=frameFiles[stage]
    for(const n of [41,42,59,73,78,79])
      assert.equal(file.filter(row=>row.code===frameFiles[5][n-1].code).length,1)
    for(const [n] of changes[stage])assert.ok(file[n-1].added,examples[stage].file+' change '+n)
  }
  assert.deepEqual([-9,-8,-.01,0,7.99,8].map(chunkAt),[-2,-1,-1,0,0,1])
  const eye=startCamera(11)
  const walkFlat=fly(eye,new Set(['W']),.05,true)
  assert.deepEqual([walkFlat.y,walkFlat.z],[11,4.4])
  const cache=streamWindow(undefined,0,0,2,42,false)
  assert.equal(streamWindow(cache,0,0,2,42,false),cache)
  const west=streamWindow(cache,-1,0,2,42,false)
  assert.equal(west.meshes.get('0,0'),cache.meshes.get('0,0'))
  assert.ok(west.removed.every(key=>key.startsWith('2,')&&!west.meshes.has(key)))
  assert.deepEqual([west.added.size,west.removed.length,west.count],[5,5,4707])
  const diagonalCache=streamWindow(west,0,1,2,42,false)
  assert.deepEqual([diagonalCache.added.size,diagonalCache.removed.length],[9,9])
  const far=streamWindow(west,-201,-33,2,42,false)
  assert.deepEqual([far.added.size,far.removed.length,far.count],[25,25,4688])
  assert.deepEqual(streamWindow(far,0,0,2,42,false).meshes,cache.meshes)
  assert.equal(streamWindow(cache,0,0,1,42,false).removed.length,16)
  assert.equal(streamWindow(cache,0,0,3,43,false).count,9196)
  const mask=new Uint8Array(64)
  mask.set([3,3,3,4],0)
  mask.set([3,3,3,4],8)
  mask.set([3,0,3,4],16)
  const spans=[]
  consumeMask(mask,true,(...rect)=>spans.push(rect))
  assert.deepEqual(spans,[[0,0,3,2,3],[3,0,1,3,4],[0,2,1,1,3],[2,2,1,1,3]])
  assert.ok(mask.every(id=>id===0))
  // Expand rectangles back to oriented material faces. Detect overlaps, holes and wrong axes.
  function units(mesh){
    const cells=[]
    for(const {x,y,z,extent:[w,h,d],face,material} of mesh.quads){
      for(let i=0;i<w;i++)for(let j=0;j<h;j++)for(let k=0;k<d;k++)
        cells.push([x-w/2+i,y-h/2+j,z-d/2+k,face,material].join('/'))
    }
    return cells.sort()
  }
  const compact=streamWindow(cache,0,0,2,42,true)
  assert.deepEqual([cache.count,compact.area,compact.count],[4657,4657,1678])
  for(const [key,mesh] of cache.meshes)assert.deepEqual(units(compact.meshes.get(key)),units(mesh))
  const visible=drawWindow(compact,eye,true,true)
  // Measured with the same 960 x 600 camera in FirstFrustum.cpp.
  assert.deepEqual([visible.draws,visible.quads.length],[13,843])
  assert.equal(drawWindow(compact,{...eye,yaw:90},true,true).quads.length,918)
  const straight={...eye,y:4,pitch:0}
  assert.equal(boxTest(straight,0,0).includes(8),false) // eye inside the box
  assert.equal(boxTest(straight,0,14)[4],8)
  assert.equal(boxTest(straight,0,-1)[5],8)
  const raw=previewVoxels(drawWindow(cache,eye,false,false),eye)
  const optimized=previewVoxels(visible,eye)
  assert.ok(!differs(raw,optimized))
  assert.ok(differs(optimized,previewVoxels(visible,eye,-1,true)))
  for(const angle of [0,45,95,170,270]){
    const view={...eye,yaw:angle}
    const before=drawWindow(compact,view,false,true),after=drawWindow(compact,view,true,true)
    assert.ok(after.draws<before.draws)
    assert.ok(!differs(previewVoxels(before,view),previewVoxels(after,view)))
  }
  for(const topic of engineTopics){
    assert.equal(engineTopic(topic.id),topic)
    assert.ok(topic.answers[topic.correct])
    assert.ok(hashes.includes(topic.more[1].slice(1).split('/')[0]))
  }
  const large=windowEvent(initialWindow,'maximize')
  const hidden=windowEvent(large,'minimize')
  assert.equal(windowEvent(hidden,'click'),hidden)
  assert.equal(windowEvent(hidden,'restore').mode,'maximized')
  assert.equal(windowEvent(large,'restore').mode,'normal')
  assert.deepEqual(windowEvent(large,'click',1,1),{...large,event:'click',x:1279,y:799})
  const closed=windowEvent(initialWindow,'close')
  assert.equal(windowEvent(closed,'restore'),closed)
  assert.equal(windowEvent(closed,'create'),initialWindow)
  const startLog=windowLog(initialWindow)
  assert.deepEqual(startLog.map(m=>m.name),['WM_CREATE','WM_SIZE'])
  assert.equal(startLog[1].wParam,'SIZE_RESTORED')
  const click=windowEvent(initialWindow,'click',.5,.5,{ctrlKey:true,shiftKey:false})
  const clicks=windowLog(windowEvent(click,'click',0,0),windowLog(click,startLog))
  assert.deepEqual(clicks.slice(-2).map(m=>[m.name,m.wParam,m.lParam]),[
    ['WM_LBUTTONDOWN','MK_LBUTTON | MK_CONTROL','X = 480 · Y = 300'],
    ['WM_LBUTTONDOWN','MK_LBUTTON','X = 0 · Y = 0']
  ])
  const restoredLog=windowLog(windowEvent(hidden,'restore'),windowLog(hidden,windowLog(large,clicks)))
  assert.equal(restoredLog.length,windowLogLimit)
  assert.deepEqual(restoredLog.slice(-3).map(m=>m.wParam),['SIZE_MAXIMIZED','SIZE_MINIMIZED','SIZE_MAXIMIZED'])
  assert.equal(restoredLog.at(-1).label,'1280 × 800')
  const endLog=windowLog(closed,restoredLog)
  assert.equal(endLog.length,windowLogLimit)
  assert.deepEqual(endLog.slice(-3).map(m=>m.name),['WM_CLOSE','WM_DESTROY','WM_QUIT'])
  assert.deepEqual(windowLog(windowEvent(closed,'create'),endLog),startLog)
  for(const fps of [30,60,120,144]){
    assert.equal(travel(fps,1000).perSecond,3)
    assert.equal(travel(fps,500).perFrame,fps*.025)
    assert.equal(travel(fps,0).frames,0)
  }
  const show=frameSteps.findIndex(s=>s.call==='Present')
  assert.equal(frameSteps[show].state,'PRESENT')
  assert.equal(frameStatus(show-1).submitted,true)
  assert.equal(frameStatus(show-1).present,false)
  assert.equal(frameStatus(show).present,true)
  assert.equal(frameStatus(show).completed,7)
  assert.equal(frameStatus(show+1).completed,8)
  assert.equal(resizeStatus(540,0).bufferWidth,960)
  assert.equal(resizeStatus(540,2).bufferWidth,null)
  assert.equal(resizeStatus(540,3).aspect,1.6)
  assert.deepEqual(resizeStatus(540,resizeSteps.length),{ready:true,bufferWidth:540,aspect:.9})
  const panels=[
    [analysis.loopAnalysis(120,travel(120,500)),'Разница в пути','150 см'],
    [analysis.simulationAnalysis(simulateFrames(intervals[2].ms,false),4,false),'Потеряно','40 мс'],
    [analysis.inputAnalysis(45,cameraStep(['W','D'],45)),'Длина шага','0,354 ед.'],
    [analysis.setupAnalysis(3,3,setupStatus(3,3)),'Дескрипторы RTV','0 из 3'],
    [analysis.frameAnalysis(show,frameStatus(show)),'Аллокатор','Ждёт GPU'],
    [analysis.uploadAnalysis(stale),'Меш для кадра','Версия 1'],
    [analysis.shaderAnalysis(0,0,16,50,[120,80,40],[60,40,20]),'Результат','60 · 40 · 20'],
    [analysis.resizeAnalysis(540,resizeStatus(540,2)),'Буфер цвета','Нет ссылки'],
    [analysis.debugAnalysis('island','clear'),'Вывод в окно','Только фон'],
    [analysis.exitAnalysis('error',true,1),'Файл world.vxl','Версия 1']
  ]
  for(const [panel,label,expected] of panels){
    assert.equal(panel.rows.find(row=>row.label===label)?.value,expected,panel.title)
    assert.ok(panel.rows[panel.focus??0])
    assert.equal(panel.rows.length,3)
    assert.ok(panel.rows.every(r=>r.code&&r.text&&r.title&&r.value))
    assert.doesNotMatch(JSON.stringify(panel),/NaN|undefined|Infinity/)
    const [,section,topic,example]=panel.link[1].split(/[#/]/)
    assert.ok(hashes.includes(section))
    if(section==='engine')assert.ok(engineTopics.some(t=>t.id===topic))
    if(example)assert.ok(examples.some(e=>e.id===example))
  }
  assert.equal(analysis.simulationAnalysis(simulateFrames(intervals[2].ms,true),4,true).rows[2].value,'0 мс')
  assert.equal(analysis.frameAnalysis(show+1,frameStatus(show+1)).rows[2].value,'Свободен')
  assert.equal(analysis.uploadAnalysis(complete(retry)).rows[2].value,'Версия 3')
  assert.equal(analysis.exitAnalysis('saved',true,2).rows[2].value,'Версия 2')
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
{
  const {cameraView,views,frameSchedule,transparentOrder,frameRing,advanceRing}=await load('src/cpuRenderModel.ts')
  const [forest,river,cliffs]=views.map(v=>cameraView(v.angle).visible)
  assert.deepEqual(river,[2,3,4,7,8,9,13])
  assert.deepEqual(forest,[1,2,6,7,8,11,12,13])
  assert.deepEqual(cliffs,[4,5,8,9,10,13,14,15])
  for(const {angle} of views){
    const bounds=cameraView(angle),center=cameraView(angle,'center'),all=cameraView(angle,'all')
    assert.ok(center.missed.length>0)
    assert.deepEqual([...center.visible,...center.missed].sort((a,b)=>a-b),bounds.visible)
    assert.equal(all.visible.length,15)
    assert.deepEqual(all.extra,all.visible.filter(id=>!bounds.visible.includes(id)))
  }
  for(const reverse of [false,true]){
    assert.deepEqual(transparentOrder(reverse,true).order.map(s=>s.depth),[6,2])
    assert.equal(transparentOrder(reverse,false).correct,reverse)
  }
  let ring=frameRing()
  assert.equal(advanceRing(ring,'finish'),ring)
  for(let i=1;i<=16;i++){
    ring=advanceRing(ring,'submit')
    assert.equal(ring.submitted,i)
    assert.equal(ring.next,i%3)
    assert.equal(ring.slots[(i-1)%3].fence,i)
    if(i<3)continue
    assert.ok(ring.blocked)
    assert.equal(advanceRing(ring,'submit'),ring)
    ring=advanceRing(ring,'finish')
    assert.equal(ring.slots[ring.next].fence,ring.completed)
    assert.equal(ring.blocked,false)
  }
  assert.deepEqual(advanceRing(ring,'reset'),frameRing())
  assert.deepEqual(frameSchedule(4,8,6).frames.map(f=>f.gpuWait),[12,6,6,6])
  assert.deepEqual(frameSchedule(1,3,12).frames.map(f=>f.cpuWait),[0,0,0,3])
  for(let update=1;update<=8;update++)for(let record=3;record<=12;record++)for(let gpu=4;gpu<=16;gpu++){
    const {frames,duration}=frameSchedule(update,record,gpu)
    const cpu=update+record
    assert.equal(frames[0].finish,cpu+gpu)
    assert.equal(duration,frames[3].finish)
    assert.equal(frames[3].record,Math.max(frames[2].submit+update,frames[0].finish))
    for(const [i,f] of frames.entries()){
      assert.equal(f.start,frames[i-1]?.submit??0)
      assert.equal(f.acquire-f.start,update)
      assert.equal(f.submit-f.record,record)
      assert.equal(f.finish-f.gpuStart,gpu)
      assert.equal(f.gpuStart,Math.max(f.submit,frames[i-1]?.finish??0))
      if(i)assert.equal(f.finish-frames[i-1].finish,Math.max(cpu,gpu))
    }
  }
}
{
  const {initialView,camera,renderIsland,sampleColor,screenSize,schedule,glassLayers}=await load('src/singleGpuExperiments.ts')
  for(const nearFirst of [true,false]){
    const {layers,background}=glassLayers(50,50,nearFirst)
    assert.deepEqual([background,...layers.map(l=>l.share)],[25,25,50])
    assert.equal(layers[1].name,nearFirst?'Оранжевое':'Синее')
    for(const blue of [0,1,25,50,99,100])for(const orange of [0,10,75,100]){
      const {layers,background}=glassLayers(blue,orange,nearFirst)
      assert.equal(layers[1].share,nearFirst?orange:blue)
      assert.ok(Math.abs(background+layers[0].share+layers[1].share-100)<1e-10)
      if(blue===0||orange===0)assert.equal(background,100-blue-orange)
      if(blue===100||orange===100)assert.equal(background,0)
    }
  }
  const project=(distance,ortho)=>camera({...initialView,angle:0,distance,ortho},960,600).project([1,.88,0])
  assert.equal(project(12,false)[0]-480,2*(project(24,false)[0]-480))
  assert.deepEqual(project(12,true).slice(0,2),project(24,true).slice(0,2))
  const frame=renderIsland({...initialView,mode:'raster',resolution:64})
  const dark=renderIsland({...initialView,mode:'raster',resolution:64,sun:150})
  assert.equal(frame.rgba.length,64*40*4)
  assert.equal(frame.pixels,frame.rgba.filter((a,i)=>i%4===3&&a===255).length)
  assert.ok(frame.fragments>frame.pixels&&frame.pixels>0&&frame.triangles<frame.total)
  assert.equal(frame.pixels,dark.pixels)
  assert.notDeepEqual(frame.rgba,dark.rgba)
  const fine=renderIsland({...initialView,mode:'raster',resolution:320})
  assert.equal(fine.triangles,frame.triangles)
  assert.ok(fine.pixels>frame.pixels*20)
  for(let i=0;i<screenSize**2;i++){
    const point=sampleColor(i,false),smooth=sampleColor(i,true)
    assert.equal(point.samples.length,1)
    assert.deepEqual(point.rgb,point.samples[0].rgb)
    assert.ok(smooth.samples.length<=4)
    assert.ok(Math.abs(smooth.samples.reduce((sum,s)=>sum+s.weight,0)-1)<1e-10)
    assert.ok(smooth.rgb.every(n=>n>=0&&n<=255))
  }
  assert.deepEqual(sampleColor(0,true).rgb,[24,75,158])
  assert.deepEqual(sampleColor(8*screenSize+5,true).samples.map(s=>Math.round(s.weight*100)),[32,48,8,12])
  assert.deepEqual(sampleColor(8*screenSize+5,true).rgb,[173,185,131])
  for(const parallel of [true,false])for(const cpu of [2,6,12,24])for(const gpu of [2,12,24]){
    const {frames,interval,total}=schedule(cpu,gpu,parallel)
    assert.equal(interval,parallel?Math.max(cpu,gpu):cpu+gpu)
    assert.equal(total,cpu+gpu+3*interval)
    frames.forEach(({start,submit,draw,end},i)=>{
      assert.equal(submit-start,cpu)
      assert.equal(end-draw,gpu)
      assert.ok(draw>=submit&&draw>=(frames[i-1]?.end??0))
      assert.ok(start>=(frames[i-2]?.end??0))
    })
  }
}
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
  const {bufferFrame,columns,rows,intersection,paints,windowBuffers,advanceWindow,bufferMemory}=await load('src/bufferModel.ts')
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
  const double=bufferMemory(1920,1080,2),triple=bufferMemory(1920,1080,3)
  assert.equal(double.total,33177600)
  assert.equal(triple.total-double.total,8294400)
  assert.equal(triple.depth,double.depth)
  assert.equal(triple.window,3*triple.color)
  assert.equal(bufferMemory(3840,2160,3).total,4*triple.total)
  let pair=windowBuffers(1,1,2)
  for(let i=0;i<6;i++){
    const ready=advanceWindow(pair,'prepare')
    assert.ok(ready.full&&ready.ready)
    assert.equal(advanceWindow(ready,'prepare'),ready)
    pair=advanceWindow(ready,'show')
    assert.equal(pair.slots[ready.shown].frame,null)
    assert.equal(pair.slots[pair.shown].frame,i+2)
    assert.ok(!pair.full&&!pair.ready)
  }
  assert.deepEqual(advanceWindow(pair,'reset'),windowBuffers(1,1,2))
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
{
  const {chapters,chapterFor,syncState,syncSteps,linkBudget}=await load('src/dualCourseModel.ts')
  const {singleChapters,singleChapterFor}=await load('src/singleCourseModel.ts')
  const {cpuChapters,cpuChapterFor}=await load('src/cpuCourseModel.ts')
  const cpu=await load('src/cpuQuestions.ts')
  const {cpuTerms}=await load('src/cpuTerms.ts')
  const {quizzes,attemptsKey}=await load('src/dualQuestions.ts')
  const single=await load('src/singleQuestions.ts')
  const {parseAttempts}=await load('src/gpuQuiz.ts')
  assert.notEqual(single.attemptsKey,attemptsKey)
  const {engineChapters,engineChapterFor}=await load('src/engineModel.ts')
  const engine=await load('src/engineQuestions.ts')
  const {engineTerms}=await load('src/engineTerms.ts')
  const {architectureChapters,architectureChapterFor}=await load('src/architectureModel.ts')
  const architecture=await load('src/architecturePractice.ts')
  const {mapChapters,gpuMapChapters,mapChapterFor,projectSteps,mapHash}=await load('src/projectFlow.ts')
  const project=await load('src/projectPractice.ts')
  const {overviewChapters,overviewChapterFor,blockRow,routes,featuredFiles,buildCases}=await load('src/overviewModel.ts')
  const intro=await load('src/overviewPractice.ts')
  assert.equal(new Set([intro.attemptsKey,project.attemptsKey,architecture.attemptsKey,engine.attemptsKey,cpu.attemptsKey,single.attemptsKey,attemptsKey]).size,7)
  assert.equal(overviewChapterFor('overview'),overviewChapters[0])
  assert.equal(overviewChapterFor('overview/unknown'),overviewChapters[0])
  assert.equal(overviewChapterFor('project-map'),undefined)
  assert.equal(new Set(intro.terms.map(t=>t[2])).size,intro.terms.length)
  assert.deepEqual(new Set(intro.terms.map(t=>t[0])),new Set(intro.quizzes.test.map(q=>q.topic)))
  assert.equal(intro.quizzes.test.length,overviewChapters.length-2)
  const introAttempt={blocks:{index:1,answers:[2,0]},test:{index:0,answers:[1]}}
  assert.deepEqual(parseAttempts(JSON.stringify(introAttempt),intro.quizzes),introAttempt)
  for(let n=1;n<=5;n++)for(const gap of [false,true])for(const alternate of [false,true]){
    const row=blockRow(n,gap,alternate)
    assert.equal(row.solid,n)
    assert.equal(row.culling,gap?6*n:4*n+2)
    assert.equal(row.quads.length,gap||alternate?row.culling:6)
    assert.equal(row.quads.reduce((area,q)=>area+q.w*q.h,0),row.culling)
  }
  assert.equal(mapChapterFor('project-map'),mapChapters[0])
  assert.equal(mapChapterFor('project-map/no-such-step'),mapChapters[0])
  assert.equal(mapChapterFor('architecture/launch'),undefined)
  for(const list of [mapChapters,gpuMapChapters]){
    const gpu=list===gpuMapChapters
    const steps=projectSteps(gpu)
    assert.deepEqual(list.map(c=>c.id),[...steps.map(s=>s.id),'terms','test'])
    for(const [index,c] of list.entries()){
      assert.equal(c.gpu,gpu)
      assert.equal(mapChapterFor(c.path),c)
      assert.equal('#'+c.path,mapHash(c.id,gpu))
      if(index<steps.length){
        assert.equal(c.index,index)
        assert.equal(c.title,steps[index].name)
        assert.ok(c.terms.includes(steps[index].call))
      }
    }
  }
  assert.equal(new Set(project.terms.map(t=>t[2])).size,project.terms.length)
  assert.deepEqual(new Set(project.terms.map(t=>t[0])),new Set(project.quizzes.test.map(q=>q.topic)))
  assert.equal(project.quizzes.test.length,projectSteps(false).length)
  const mapAttempt={mesh:{index:1,answers:[0]},test:{index:1,answers:[1,0]}}
  assert.deepEqual(parseAttempts(JSON.stringify(mapAttempt),project.quizzes),mapAttempt)
  assert.deepEqual(new Set(architecture.terms.map(t=>t[0])),new Set(architecture.quizzes.test.map(q=>q.topic)))
  assert.equal(new Set(architecture.terms.map(t=>t[2])).size,architecture.terms.length)
  assert.equal(architecture.quizzes.test.length,architectureChapters.length-2)
  const architectureAttempt={click:{index:1,answers:[2]},test:{index:0,answers:[0]}}
  assert.deepEqual(parseAttempts(JSON.stringify(architectureAttempt),architecture.quizzes),architectureAttempt)
  assert.deepEqual(new Set(engineTerms.map(t=>t[0])),new Set(engine.quizzes.test.map(q=>q.topic)))
  assert.equal(new Set(engineTerms.map(t=>t[2])).size,engineTerms.length)
  assert.equal(engine.quizzes.test.length,engineChapters.filter(c=>c.topic).length)
  const engineAttempt={input:{index:1,answers:[0,2]},test:{index:2,answers:[1,0]}}
  assert.deepEqual(parseAttempts(JSON.stringify(engineAttempt),engine.quizzes),engineAttempt)
  const previousEngineTest={test:{index:10,answers:engine.quizzes.test.slice(0,10).map(q=>q.correct)}}
  const restored=parseAttempts(JSON.stringify(previousEngineTest),engine.quizzes)
  assert.deepEqual(restored,previousEngineTest)
  assert.equal(engine.quizzes.test[restored.test.index].topic,'simulation')
  assert.equal(cpuChapterFor('cpu-render/unknown'),cpuChapters[0])
  assert.equal(cpuChapterFor('dual-gpu/cpu'),undefined)
  assert.equal(cpuChapterFor('single-gpu'),undefined)
  assert.equal(cpuChapterFor('cpu-render/resources').id,'resources')
  assert.deepEqual(new Set(cpuTerms.map(t=>t[0])),new Set(cpu.quizzes.test.map(q=>q.topic)))
  const cpuAttempt={resources:{index:1,answers:[0]},test:{index:1,answers:[2,0]}}
  assert.deepEqual(parseAttempts(JSON.stringify(cpuAttempt),cpu.quizzes),cpuAttempt)
  const attempts={intro:{index:1,answers:[0,1]},test:{index:2,answers:[1,0]}}
  assert.deepEqual(parseAttempts(JSON.stringify(attempts),quizzes),attempts)
  const practice={blend:{index:1,answers:[0,2]},scene:{index:2,answers:[1,0]}}
  assert.deepEqual(parseAttempts(JSON.stringify(practice),single.quizzes),practice)
  assert.deepEqual(parseAttempts(JSON.stringify(practice),quizzes),{})
  assert.deepEqual(parseAttempts('{invalid',quizzes),{})
  const tooMany=Array(quizzes.sync.length+1).fill(1)
  assert.deepEqual(parseAttempts(JSON.stringify({
    intro:{index:2,answers:[]},test:{index:0,answers:[4]},sync:{index:tooMany.length,answers:tooMany}
  }),quizzes),{})
  const {hashes,issueStages}=await load('src/content.ts')
  const {worldStage}=await load('src/worldStages.ts')
  const {examples}=await load('src/frameLessonModel.ts')
  assert.equal(buildCases.length,issueStages.length)
  const files=createRequire(import.meta.url)('../src/files.json')
  for(const [name] of featuredFiles)assert.equal(files.filter(f=>f.filename.endsWith('/'+name)).length,1)
  assert.equal(new Set(routes.map(r=>r.id)).size,routes.length)
  for(const route of routes){
    assert.equal(overviewChapterFor('overview/routes/'+route.id).id,'routes')
    assert.equal(route.steps.length,3)
  }
  for(const path of [...routes.flatMap(r=>r.steps.map(([path])=>path)),...featuredFiles.map(f=>f[3])]){
    const [page,chapter,example]=path.split('/')
    assert.ok(hashes.includes(page),path)
    if(!chapter)continue
    if(page==='roadmap')assert.ok(worldStage(chapter),path)
    else if(page==='engine'&&example)assert.ok(chapter==='first-frame'&&examples.some(e=>e.id===example),path)
    else assert.ok([...mapChapters,...architectureChapters,...singleChapters,...chapters,...engineChapters].some(c=>c.path===path),path)
  }
  assert.equal(chapterFor('dual-buffers').id,'buffers')
  assert.equal(chapterFor('dual-gpu/cpu').id,'cpu')
  assert.equal(chapterFor('dual-gpu/balance').id,'balance')
  assert.equal(chapterFor('dual-gpu/camera').id,'camera')
  assert.equal(chapterFor('dual-gpu/moving-load').id,'moving')
  assert.equal(chapterFor('dual-gpu/unseen').id,'unseen')
  assert.equal(chapterFor('dual-gpu/assist').id,'assist')
  assert.equal(chapterFor('dual-gpu/reserve').id,'reserve')
  assert.equal(chapterFor('voxel-gpu').id,'chunks')
  assert.equal(chapterFor('dual-gpu/unknown').id,'intro')
  assert.equal(chapterFor('buffers'),undefined)
  assert.equal(singleChapterFor('single-gpu/unknown').id,'scene')
  assert.equal(singleChapterFor('buffers').id,'buffers')
  assert.equal(singleChapterFor('single-gpu/buffers'),singleChapterFor('buffers'))
  assert.equal(singleChapterFor('dual-buffers'),undefined)
  assert.equal(singleChapterFor('dual-gpu/test'),undefined)
  assert.equal(single.quizzes.test.length,14)
  for(const id of ['camera','vertex','samples']){
    assert.equal(singleChapterFor('single-gpu/'+id).id,id)
  }
  assert.equal(single.quizzes.buffers.length,6)
  assert.equal(singleChapterFor('single-gpu/shading').id,'shading')
  assert.equal(singleChapterFor('single-gpu/effects/ssao').id,'effects')
  assert.equal(chapterFor('dual-gpu/effects/ssr').id,'effects')
  const savedTest={test:{answers:[1,2,0,1,2,0,2,1],index:8}}
  assert.deepEqual(parseAttempts(JSON.stringify(savedTest),single.quizzes),savedTest)
  assert.equal(single.quizzes.test[savedTest.test.index].topic,'buffers')
  const previousAnswers=single.quizzes.test.slice(0,11).map(q=>q.correct)
  const previousTest={test:{answers:previousAnswers,index:11}}
  assert.deepEqual(parseAttempts(JSON.stringify(previousTest),single.quizzes),previousTest)
  assert.equal(single.quizzes.test[11].topic,'camera')
  const texts=new Set()
  for(const [list,resolve,bank] of [
    [chapters,chapterFor,quizzes],[singleChapters,singleChapterFor,single.quizzes],
    [cpuChapters,cpuChapterFor,cpu.quizzes],[engineChapters,engineChapterFor,engine.quizzes],
    [architectureChapters,architectureChapterFor,architecture.quizzes],
    [mapChapters,mapChapterFor,project.quizzes],[overviewChapters,overviewChapterFor,intro.quizzes]
  ]){
    assert.equal(new Set(list.map(c=>c.id)).size,list.length)
    assert.equal(list.at(-1).id,'test')
    for(const chapter of list){
      assert.ok(hashes.includes(chapter.path.split('/')[0]))
      assert.equal(resolve(chapter.path),chapter)
      assert.ok(chapter.title&&chapter.description&&chapter.terms)
      if(chapter.id==='terms')continue
      const questions=bank[chapter.id]
      assert.ok(questions?.length>=4,chapter.path+' — нужно минимум четыре вопроса')
      for(const q of questions){
        assert.ok(q?.text.trim(),chapter.path)
        assert.ok(!texts.has(q.text))
        texts.add(q.text)
        assert.equal(q.choices.length,3)
        assert.ok(q.choices.every(choice=>choice.trim()))
        assert.equal(new Set(q.choices).size,3)
        assert.ok(q.choices[q.correct]&&q.why.trim())
      }
    }
    assert.deepEqual(new Set(bank.test.map(q=>q.topic)),new Set(list.filter(c=>c.id!=='test'&&c.id!=='terms').map(c=>c.id)))
  }
  const states=syncSteps.map((_,i)=>syncState(i,true,true))
  assert.deepEqual(states.map(s=>s.shared),[41,42,42,42,42,43])
  assert.deepEqual(states.map(s=>s.received),[null,null,null,42,42,42])
  for(const s of states){
    if(s.received!==null)assert.ok(s.ready>=42)
    if(s.shared===43)assert.ok(s.free>=42)
  }
  assert.equal(syncState(5,false,true).received,41)
  assert.equal(syncState(5,true,false).received,43)
  const full=linkBudget({mode:'objects',sendDepth:true},3840,2160,60,4)
  const half=linkBudget({mode:'screen',share:50},3840,2160,60,4)
  assert.equal(full.bytes,3840*2160*8)
  assert.equal(full.ms,16.5888)
  assert.equal(full.required,3.981312)
  assert.equal(full.bytes,4*half.bytes)
  assert.ok(full.ms<full.frameMs&&full.utilization<1)
  assert.ok(linkBudget({mode:'objects',sendDepth:true},3840,2160,120,4).utilization>1)
}
const {shares,splitFrame,phases,composition,splitTiming,fastestShare}=await load('src/dualGpuModel.ts')
{
  const {balanceRun,planStrips,profiles,strips}=await load('src/dualBalanceModel.ts')
  const trial=balanceRun(profiles[0],false)
  assert.deepEqual(trial.map(f=>[f.first,f.second,f.ready]),[[6,6,12],[7,5,10],[8,4,8]])
  assert.equal(planStrips(9,6,6).next,9)
  assert.equal(planStrips(4,8,8).target,4)
  assert.deepEqual(balanceRun(profiles[2],false,8).map(f=>f.first),[8,7,6,5,4])
  const copy=balanceRun(profiles[0],true,8)
  assert.deepEqual(copy.map(f=>[f.first,f.copy,f.ready]),[[8,4,12],[7,3.5,10.5]])
  for(const profile of profiles)for(const transfer of [false,true]){
    const time=n=>Math.max(n*(profile.firstMs+(transfer?0.5:0)),(strips-n)*profile.secondMs)
    const best=Math.min(...Array.from({length:strips-1},(_,i)=>time(i+1)))
    for(let start=1;start<strips;start++){
      const frames=balanceRun(profile,transfer,start)
      assert.equal(frames[0].first,start)
      for(const f of frames){
        assert.equal(f.first+f.second,strips)
        assert.equal(f.ready,time(f.first))
        assert.ok(Math.abs(f.next-f.first)<=1&&time(f.next)<=f.ready)
      }
      assert.equal(frames.at(-1).first,frames.at(-1).next)
      assert.equal(frames.at(-1).ready,best)
    }
  }
}
{
  const {reserveLimit,reservePlan,reserveTrials,stripAt}=await load('src/dualReserveModel.ts')
  assert.deepEqual(reserveLimit(6),{first:6,second:3,limit:3})
  assert.deepEqual(reserveLimit(5),{first:5,second:3,limit:4})
  assert.equal(reservePlan(6,2,0).finish,11)
  assert.equal(reservePlan(6,2,6).a.gap,2)
  assert.equal(reservePlan(6,2,6).finish,11)
  const safe=arrival=>reserveTrials(arrival).filter(t=>t.balanced===3).map(t=>t.reserve)
  assert.deepEqual(safe(4),[2,3,4,5,6])
  assert.deepEqual(safe(5),[2,3,4])
  assert.deepEqual(safe(6),[2,3])
  assert.deepEqual(safe(7),[])
  assert.deepEqual(safe(8),[])
  for(const [delayed,x,y,finish] of [[0,2,1,8],[1,1,2,10],[2,3,0,9]]){
    const plan=reservePlan(6,delayed)
    assert.deepEqual([plan.a.assigned,plan.b.assigned,plan.finish,plan.idle],[x,y,finish,0])
  }
  for(let arrival=4;arrival<=8;arrival++){
    const {first,second,limit}=reserveLimit(arrival)
    assert.ok(first>=arrival&&second*2>=arrival)
    assert.equal(first+second+limit,12)
    for(const delayed of [0,1,2]){
      const auto=reservePlan(arrival,delayed)
      assert.deepEqual([auto.a.initial,auto.b.initial,auto.a.gap,auto.b.gap],[first,second,0,0])
      for(let reserve=0;reserve<=10;reserve++){
        const plan=reservePlan(arrival,delayed,reserve)
        const {a,b,finish,idle}=plan
        assert.equal(a.initial+b.initial+reserve,12)
        assert.equal(a.assigned+b.assigned,reserve)
        assert.equal(2*finish-idle,12+b.initial+b.assigned+(delayed?3:0))
        for(let x=0;x<=reserve;x++){
          const end1=x?Math.max(a.end,arrival)+x:a.end
          const end2=reserve-x?Math.max(b.end,arrival)+2*(reserve-x):b.end
          assert.ok(finish<=Math.max(end1,end2))
        }
        const cells=t=>Array.from({length:12},(_,i)=>stripAt(plan,i,t))
        const before=cells(arrival-1),after=cells(arrival)
        assert.equal(before.filter(s=>!s.gpu).length,reserve)
        assert.equal(after.filter(s=>s.gpu===1).length,a.initial+a.assigned)
        assert.ok(after.every((s,i)=>s.gpu&&(!before[i].gpu||s.gpu===before[i].gpu)))
        assert.ok(cells(finish-1).some(s=>s.state==='drawing'))
        assert.ok(cells(finish).every(s=>s.state==='done'))
        for(let t=0;t<finish;t++){
          const active=cells(t).filter(s=>s.state==='drawing').map(s=>s.gpu)
          assert.ok(!active.includes(0)&&new Set(active).size===active.length)
        }
      }
    }
  }
}

{
  const {assistPlan,decision,withoutHelp,taskState}=await load('src/dualAssistModel.ts')
  const {unseenRun}=await load('src/dualUnseenModel.ts')
  const {measured}=unseenRun(4,true)
  assert.deepEqual([decision,withoutHelp],[measured.ms1,measured.ms2])
  const trial=assistPlan('reserve',.25)
  assert.equal(trial.finish,6.5)
  assert.equal(trial.otherDone,6)
  const last=trial.tasks.at(-1)
  assert.equal(last.name,'12Б')
  assert.equal(last.gpu,1)
  assert.deepEqual([5,5.25,6.25,6.5].map(t=>taskState(last,t)),['reserved','rendering','copying','ready'])
  for(const [mode,state] of [['whole','rendering'],['queued','queued'],['reserve','reserved']]){
    for(let copy=0;copy<=3;copy+=.25){
      const {help,tasks,finish,withHelp}=assistPlan(mode,copy)
      assert.equal(taskState(tasks.at(-1),decision),state)
      assert.equal(withHelp,6.25+copy)
      assert.equal(help,mode==='reserve'&&copy<1.75)
      assert.equal(finish,help?withHelp:8)
      assert.equal(finish,Math.max(...tasks.map(t=>t.ready)))
      assert.deepEqual(tasks.map(t=>t.name),mode==='whole'?['11','12']:['11А','11Б','12А','12Б'])
      const busyUntil={1:decision,2:0}
      for(const task of tasks){
        assert.ok(task.submitted<=task.start&&task.start>=busyUntil[task.gpu])
        busyUntil[task.gpu]=task.end
        assert.equal(taskState(task,finish),'ready')
      }
    }
  }
}

{
  const {turns,unseenRun}=await load('src/dualUnseenModel.ts')
  for(const turn of turns){
    const simple=unseenRun(turn,false)
    const dense=unseenRun(turn,true)
    assert.deepEqual(dense.history,dense.old.slice(turn).concat(Array(turn).fill(null)))
    assert.deepEqual(dense.forecast,simple.forecast)
    assert.deepEqual(dense.expected,simple.expected)
    assert.deepEqual(simple.forecast,simple.observed)
    assert.equal(dense.observed.filter((n,i)=>n!==dense.forecast[i]).length,2)
    for(const run of [simple,dense]){
      assert.equal(run.expected.first,run.measured.first)
      const costs=run.observed
      const sum=values=>values.reduce((a,b)=>a+b,0)
      const best=Math.min(...costs.slice(1).map((_,i)=>Math.max(sum(costs.slice(0,i+1))/4,sum(costs.slice(i+1))/2)))
      assert.equal(run.corrected.ready,best)
      assert.ok(run.corrected.ready<=run.measured.ready)
    }
  }
  const {baseline,expected,measured,corrected}=unseenRun(4,true)
  assert.deepEqual([baseline.ready,expected.ready,measured.ready,corrected.ready],[12.5,5,8,7])
  assert.deepEqual([baseline.first,expected.first,measured.first,corrected.first],[7,10,10,11])
  assert.ok(unseenRun(12,true).history.every(n=>n===null))
}
{
  const {compareViews,estimateWork,initialView,movingSweep,renderView,travel}=await load('src/dualMovingModel.ts')
  const {strips}=await load('src/dualBalanceModel.ts')
  const {views}=initialView(1)
  assert.deepEqual([views.area.first,views.area.ms1,views.area.ms2],[8,2,8])
  assert.deepEqual([views.motion.first,views.motion.ms1,views.motion.ms2],[10,4,4])
  const oneStep=compareViews(1,1,views.motion)
  assert.deepEqual([oneStep.motion.first,oneStep.motion.ms1,oneStep.motion.ms2],[9,3.75,4.5])
  assert.deepEqual([oneStep.previous.first,oneStep.previous.ms1,oneStep.previous.ms2],[10,4.75,2.5])
  const flipped=compareViews(travel,1,views.motion)
  assert.deepEqual([flipped.previous.first,flipped.previous.ready],[10,5.5])
  assert.deepEqual([flipped.motion.first,flipped.motion.left,flipped.motion.right,flipped.motion.ready],[4,16,8,4])
  assert.deepEqual([views.area.leftForest,views.motion.leftForest,flipped.motion.leftForest],[0,2,4])
  assert.equal(compareViews(0,1,flipped.motion).previous.ready,10)
  assert.deepEqual(new Set(movingSweep),new Set(Array.from({length:travel+1},(_,i)=>i)))
  for(const fast of [1,2])for(let turn=0;turn<=travel;turn++){
    const all=Array.from({length:strips-1},(_,i)=>renderView(turn,i+1,fast))
    const best=Math.min(...all.map(f=>f.ready))
    const cost=estimateWork(all[0],0)
    for(const f of all){
      assert.equal(f.left+f.right,24)
      assert.deepEqual(estimateWork(f,0),cost)
      assert.equal(f.times.slice(0,f.first).reduce((a,b)=>a+b,0),f.ms1)
      assert.equal(f.times.slice(f.first).reduce((a,b)=>a+b,0),f.ms2)
    }
    for(let old=0;old<=travel;old++){
      const sample=renderView(old,6,fast)
      const {motion,area,previous}=compareViews(turn,fast,sample)
      assert.deepEqual(estimateWork(sample,turn-old),cost)
      assert.equal(motion.ready,best)
      assert.equal(area.first,fast===1?8:4)
      assert.equal(previous.first,compareViews(old,fast,sample).motion.first)
      assert.equal(compareViews(turn,fast,motion).previous.ready,best)
    }
  }
}
{
  const {cameraFrame,rebalance,sweep}=await load('src/dualCameraModel.ts')
  const {strips}=await load('src/dualBalanceModel.ts')
  const start=cameraFrame(0)
  assert.deepEqual([start.first,start.ms1,start.ms2,start.next],[6,3,9,7])
  const balanced=cameraFrame(0,cameraFrame(0,start))
  assert.deepEqual([balanced.first,balanced.ms1,balanced.ms2,balanced.next],[8,6,6,8])
  // The split is already fixed when the new view arrives.
  let latest=cameraFrame(6,balanced)
  assert.deepEqual([latest.first,latest.ms1,latest.ms2,latest.next,latest.fixed],[8,10,2,7,9])
  for(const first of [7,6,5,4]){
    latest=cameraFrame(6,latest)
    assert.equal(latest.first,first)
  }
  assert.deepEqual([latest.ms1,latest.ms2,latest.next],[6,6,4])
  assert.equal(rebalance(5,6.5,5.5),5)
  assert.equal(rebalance(7,5.5,6.5),7)
  for(const turn of new Set(sweep)){
    const time=n=>cameraFrame(turn,{index:0,next:n}).ready
    const best=Math.min(...Array.from({length:strips-1},(_,i)=>time(i+1)))
    for(let n=1;n<strips;n++){
      let f=cameraFrame(turn,{index:0,next:n})
      for(let i=0;i<strips&&f.first!==f.next;i++){
        assert.equal(Math.abs(f.next-f.first),1)
        const next=cameraFrame(turn,f)
        assert.ok(next.ready<f.ready)
        f=next
      }
      assert.equal(f.ready,best)
      assert.equal(f.first,f.next)
    }
  }
  for(const turn of [...sweep,...sweep]){
    const f=cameraFrame(turn,latest)
    assert.equal(f.first,latest.next)
    assert.equal(f.leftForest+f.rightForest,6)
    assert.equal(f.ms1+f.ms2,12)
    assert.ok(f.first>=4&&f.first<=8)
    latest=f
  }
}
{
  const {dualCpuPlan,queueMoment,queueStages}=await load('src/dualCpuModel.ts')
  for(const share of shares){
    const plan=dualCpuPlan(share)
    const states=queueStages.map((_,i)=>queueMoment(plan,i))
    assert.deepEqual(plan.split,splitFrame(share))
    assert.equal(plan.assemble,Math.max(plan.sharedReady,plan.rightDraw))
    assert.equal(plan.finish,plan.assemble+5)
    assert.equal(plan.cpuWait,plan.rightDraw-plan.waitStart)
    assert.equal(plan.queueWait,Math.max(0,plan.sharedReady-plan.rightDraw))
    assert.deepEqual(states.map(s=>s.localFence),[84,84,84,85,85,86])
    assert.deepEqual(states.map(s=>s.cpuBlocked),[false,false,true,false,false,false])
    assert.equal(states[3].queueBlocked,share>40)
    assert.equal(states[3].sharedFence,share>40?41:42)
    assert.equal(states[3].copySubmitted,true)
    assert.equal(states[4].copying,true)
    assert.equal(states[4].reusable,false)
    assert.equal(states[5].reusable,true)
    for(const [i,s] of states.entries()){
      if(i)assert.ok(s.now>states[i-1].now)
      if(s.copying||s.reusable)assert.ok(s.sharedFence===42&&s.localFence>=85&&!s.queueBlocked)
    }
  }
  assert.equal(dualCpuPlan(25).queueWait,0)
  assert.equal(dualCpuPlan(40).sharedReady,dualCpuPlan(40).rightDraw)
  assert.equal(dualCpuPlan(65).queueWait,25)
}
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
{
  const {launchReadings,clickReadings,editReadings,controlReadings}=await load('src/architectureReadings.ts')
  const {cpuReadings,gpuReadings}=await load('src/architectureMesh.ts')
  const {frameReadings,streamReadings,paletteReadings}=await load('src/architectureScene.ts')
  const {profileReadings}=await load('src/architectureProfile.ts')
  const {editTrace,editStages}=await load('src/architectureModel.ts')
  const {captures,f9}=await load('src/profileModel.ts')
  const {tourSearch}=await load('src/guide.tsx')
  const check=(id,rows)=>{
    const count=id==='edit'?editStages.length:id==='controls'?4:
      tourSearch.filter(item=>item.path.startsWith('architecture/'+id+'/')).length
    assert.equal(rows.length,count,id)
    assert.equal(new Set(rows.map(r=>r.task)).size,count,id)
    for(const row of rows){
      for(const field of ['title','trace','text','task','answer'])assert.ok(row[field]?.trim(),id+' '+field)
      assert.doesNotMatch(JSON.stringify(row),/NaN|undefined|Infinity/,id)
    }
    return rows
  }
  for(const windowState of [0,1,2]){
    const launch=check('launch',launchReadings(launchExample(true,true,2,windowState),3,2))
    assert.match(launch[0].trace,/--benchmark-large --gpu --culling/)
    assert.equal(launch[4].trace.includes('nullptr'),windowState!==0)
  }
  for(const pixel of [0,1,2,3,4])for(const place of [false,true]){
    const ray=clickExample(pixel,place,3)
    for(let i=0;i<ray.path.length;i++){
      const rows=check('click',clickReadings(ray,pixel,place,i))
      assert.equal(rows[3].trace.includes('без записи'),!ray.target)
      assert.equal(rows[2].trace.includes('∞'),pixel===2)
    }
  }
  for(const merge of [true,false])for(const covered of [true,false]){
    const wall=cpuWall(covered,merge),scene=gpuExample(covered,merge)
    const cpu=check('cpu',cpuReadings(schedule(12,7),wall,1,merge))
    assert.ok(cpu[0].trace.endsWith('ждут 11'))
    assert.ok(cpu[2].trace.includes(covered?'5 из 6':'6 из 6'))
    assert.ok(cpu[3].trace.includes(wall.indices+' индекс'))
    if(merge&&covered)assert.equal(cpu[3].trace,'13 × 4 = 52 вершины · 78 индексов · 26 треугольников')
    const gpu=check('gpu',gpuReadings(scene))
    assert.ok(gpu[4].trace.endsWith('{6, '+scene.total+', 0, 0}'))
    assert.ok(gpu[5].trace.includes(scene.total*4+' Б'))
    for(let i=0;i<editStages.length;i++){
      const trace=editTrace(i,covered,merge)
      const edit=check('edit',editReadings(trace))
      assert.ok(edit[i].trace.length)
    }
    const keys=check('controls',controlReadings(covered,merge,covered,merge))
    assert.ok(keys[3].trace.endsWith(String(Number(covered||merge))))
  }
  for(let i=0;i<5;i++){
    const view=viewExample(i===0?0:3,false)
    const frame=check('frame',frameReadings(i%3,view,false,i,i===4))
    assert.equal(frame[2].trace.includes('оставить'),view.keep)
  }
  const origin=windowExample(0,0).heights[0]
  for(const x of [-7,0,2])for(const z of [-1,0,7]){
    const area=windowExample(x,z)
    const rows=check('stream',streamReadings(area,15,origin,true,0))
    assert.ok(rows[1].trace.endsWith('добавить '+area.changed))
    assert.ok(rows[4].trace.endsWith('Air'))
  }
  for(let size=1;size<=4;size++){
    const p=paletteExample(size,5)
    assert.ok(check('palette',paletteReadings(p,5))[2].trace.endsWith('тип '+p.type))
  }
  for(const run of captures)for(const [i,suite] of suites.entries()){
    const profile=check('profile',profileReadings(false,true,run[f9],i%5,i))
    assert.ok(profile[3].trace.includes(suite))
    assert.ok(profile[1].trace.includes(' %'))
  }
}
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

// Viewed straight on, the three front faces become one selectable rectangle.
{
  const {blockRow}=await load('src/overviewModel.ts')
  const row=blockRow(3,false,false),camera={a:0,b:0,z:1}
  const separate=renderView(row,camera,{cell:{point:[1,0,0]},triangles:true})
  const {x,y}=separate.screen[1]
  const face=pick(separate.screen,x,y)
  assert.deepEqual(face.p,[1,0,0])
  assert.notEqual(separate.fills[0],separate.fills[1])
  const merged={cell:{quad:face.q},done:row.quads.length}
  assert.equal(renderView(row,camera,merged).segments.length,0)
  const {fills,segments}=renderView(row,camera,{...merged,triangles:true})
  assert.deepEqual(fills,Array(3).fill(separate.fills[1]))
  assert.equal(segments.length,3)
  for(let i=1;i<segments.length;i++)assert.ok(length([segments[i-1][1],segments[i][0]])<1e-6)
}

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
{
  const {questions}=await load('src/testQuestions.ts')
  const {grade,startTest,finishTest,restoreProgress,empty,topicIds,forTopic,perTopic,total,unsure,
    testFor,testHash,fullTest,topicTests,sectionTests,poolSize,currentSeries}=await load('src/testModel.ts')
  const {hashes}=await load('src/content.ts')
  const {tourTarget}=await load('src/guide.tsx')
  const {worldStage}=await load('src/worldStages.ts')
  const {chapters}=await load('src/dualCourseModel.ts')
  const {singleChapters}=await load('src/singleCourseModel.ts')
  const {cpuChapters}=await load('src/cpuCourseModel.ts')
  const {engineTopics}=await load('src/engineModel.ts')
  const {projectSteps}=await load('src/projectFlow.ts')
  const tests=[fullTest,...topicTests,...sectionTests]
  assert.equal(new Set(tests.map(t=>t.key)).size,tests.length)
  assert.equal(fullTest.key,'mgpu-voxels-lab.testing.v1')
  assert.equal(testFor('bad/path'),undefined)
  for(const test of tests)assert.equal(testFor(testHash(test).slice('#testing/'.length)),test)
  assert.deepEqual(topicTests.map(t=>t.id),topicIds)
  for(const test of topicTests){
    assert.equal(test.size,6)
    for(const id of Object.keys(test.bank))assert.equal(questions[id].topic,test.id)
  }
  for(const page of hashes.slice(5).filter(page=>page!=='testing')){
    assert.ok(sectionTests.some(t=>t.id===page),page)
  }
  assert.ok(testFor('generation'))
  for(const test of sectionTests)assert.equal(test.size,4)
  for(const q of [...Object.values(questions),...sectionTests.flatMap(test=>Object.values(test.bank))]){
    assert.ok(q.text && q.why)
    assert.equal(new Set(q.choices).size,3)
    const [page,...path]=q.lesson.split('/')
    assert.ok(hashes.includes(page),q.lesson)
    if(page==='architecture')assert.ok(tourTarget(path.join('/')),q.lesson)
    if(page==='project-map')assert.ok(projectSteps(false).some(step=>step.id===path[0]),q.lesson)
    if(page==='engine')assert.ok(engineTopics.some(topic=>topic.id===path[0]),q.lesson)
    if(page==='roadmap')assert.ok(worldStage(path[0]),q.lesson)
    if(page==='dual-gpu')assert.ok(chapters.some(c=>c.path===q.lesson),q.lesson)
    if(page==='single-gpu'||page==='buffers')assert.ok(singleChapters.some(c=>c.path===q.lesson),q.lesson)
    if(page==='cpu-render')assert.ok(cpuChapters.some(c=>c.path===q.lesson),q.lesson)
  }
  assert.equal(total,15)
  // Two complete series, with a browser reload between every attempt.
  for(const test of tests){
    const rounds=test===fullTest?8:topicTests.includes(test)?4:3
    const reload=state=>restoreProgress(JSON.stringify(state),test)
    assert.equal(poolSize(test),rounds*test.size,test.id)
    assert.equal(new Set(Object.values(test.bank).map(q=>q.text)).size,poolSize(test),test.id)
    let progress=empty
    for(let cycle=0;cycle<2;cycle++){
      const seen=new Set()
      for(let round=1;round<=rounds;round++){
        const attempt=reload(startTest(progress,false,test))
        const {items}=attempt.run
        assert.equal(items.length,test.size)
        if(test===fullTest)for(const topic of topicIds)assert.equal(forTopic(items,topic).length,perTopic)
        for(const [index,item] of items.entries()){
          assert.ok(!seen.has(item.id),test.id)
          assert.ok(!progress.result?.some(prev=>prev.id===item.id),test.id)
          seen.add(item.id)
          item.answer=index===0?unsure:0
        }
        progress=reload(finishTest(attempt))
        assert.equal(progress.count,cycle*rounds+round)
        assert.equal(progress.history.length,progress.count)
        assert.deepEqual(currentSeries(progress),{ids:[...seen],score:round*(test.size-1)})
        const practice=startTest(progress,true,test)
        practice.run.items[0].answer=0
        const trained=reload(finishTest(practice))
        assert.deepEqual(trained.series,progress.series)
        assert.deepEqual(trained.history,progress.history)
        assert.equal(trained.count,progress.count)
      }
      assert.deepEqual(seen,new Set(Object.keys(test.bank)))
    }
    // Older versions saved the last attempt only. Bad series data must not
    // erase that result or let it be served again on the next attempt.
    for(const series of [undefined,{ids:['obsolete'],score:1},{ids:null,score:0}]){
      const prior=reload({...progress,series})
      assert.deepEqual(prior.result,progress.result)
      assert.equal(currentSeries(prior).ids.length,test.size)
      const retry=startTest(prior,false,test)
      assert.ok(retry.run.items.every(item=>!prior.result.some(prev=>prev.id===item.id)))
    }
  }
  assert.deepEqual([0,8,9,11,12,13,14,15].map(n=>grade(n).mark),[2,2,3,3,4,4,5,5])
  assert.deepEqual([0,1,2,3,4].map(n=>grade(n,4).mark),[2,2,3,4,5])
  assert.deepEqual([0,1,2,3,4,5,6].map(n=>grade(n,6).mark),[2,2,2,2,3,4,5])
  for(const test of [...topicTests,...sectionTests]){
    const roundTrip=value=>restoreProgress(JSON.stringify(value),test)
    const attempt=startTest(empty,false,test)
    const {items}=attempt.run
    assert.ok(items.every(item=>Object.hasOwn(test.bank,item.id)))
    assert.equal(items.length,test.size)
    items[0].answer=unsure
    attempt.run.index=1
    assert.deepEqual(roundTrip(attempt).run,attempt.run)
    assert.equal(restoreProgress(JSON.stringify(attempt)).run,undefined)
    assert.equal(finishTest(attempt),attempt)
    items.slice(1).forEach(item=>item.answer=0)
    const result=roundTrip(finishTest(attempt))
    assert.equal(result.best,test.size-1)
    const practice=roundTrip(startTest(result,true,test))
    assert.deepEqual(practice.run.items.map(item=>item.id),[items[0].id])
    practice.run.items[0].answer=0
    const fixed=roundTrip(finishTest(practice))
    assert.equal(fixed.count,1)
    assert.deepEqual(fixed.result,result.result)
    const retry=roundTrip(startTest(result,false,test))
    assert.ok(retry.run.items.every(item=>item.answer===null))
    retry.run.items.forEach(item=>item.answer=0)
    const perfect=roundTrip(finishTest(retry))
    assert.equal(perfect.best,test.size)
    assert.equal(perfect.count,2)
    assert.equal(startTest(perfect,true,test),perfect)
  }
  const first=startTest(empty)
  assert.equal(finishTest(first),first)
  for(const topic of topicIds)assert.equal(forTopic(first.run.items,topic).length,perTopic)
  const roundTrip=progress=>restoreProgress(JSON.stringify(progress))
  first.run.items[0].answer=unsure
  first.run.index=1
  assert.deepEqual(roundTrip(first).run,first.run)
  first.run.items.forEach((q,i)=>{if(i)q.answer=i===1?2:0})
  const result=finishTest(first)
  assert.equal(result.count,1)
  assert.equal(result.best,13)
  assert.deepEqual(roundTrip(result),result)
  const practice=startTest(result,true)
  assert.deepEqual(practice.run.items.map(q=>q.id),result.result.slice(0,2).map(q=>q.id))
  practice.run.items.forEach(q=>{assert.equal(q.answer,null);q.answer=0})
  const trained=roundTrip(finishTest(practice))
  assert.equal(trained.run.index,2)
  assert.deepEqual(trained.result,result.result)
  assert.equal(trained.count,1)
  assert.equal(trained.best,13)
  const next=startTest(result)
  for(const q of next.run.items){
    assert.equal(q.answer,null)
    assert.deepEqual([...q.order].sort(),[0,1,2])
    assert.ok(!result.result.some(prev=>prev.id===q.id))
    q.answer=unsure
  }
  const low=finishTest(next)
  assert.equal(low.count,2)
  assert.equal(low.best,13)
  const last=startTest(low)
  last.run.items.forEach(q=>q.answer=0)
  const perfect=finishTest(last)
  assert.equal(perfect.best,total)
  assert.equal(startTest(perfect,true),perfect)
  assert.deepEqual(restoreProgress('{'),empty)
  next.run.items[0].order=[0,0,1]
  assert.deepEqual(roundTrip(next),result)
  first.run.items[0].id='missing'
  assert.deepEqual(roundTrip(result),empty)
}
{
  const {buildStats,priorities,questionInfo}=await load('src/testStats.ts')
  const {buildPracticeStats,practiceReport,readStage,stageSelection,saveStage}=await load('src/practiceStats.ts')
  const {errorTest,repeatedTest,learningTest,nextBatch,startBatch,retryMissed,readPractice}=await load('src/errorPractice.ts')
  const restorePractice=(raw,ranked)=>readPractice(raw,ranked).current
  const {startTest,finishTest,finishPractice,restoreProgress,completedAttempts,empty,topicIds,
    fullTest,topicTests,sectionTests,testFor,unsure}=await load('src/testModel.ts')
  const records=new Map()
  const overview=()=>buildStats(test=>records.get(test.id)??empty)
  const fresh=overview()
  assert.equal(fresh.overall.total,0)
  assert.equal(fresh.topics.length,5)
  assert.equal(fresh.sections.length,sectionTests.length)
  assert.ok(fresh.sections.some(s=>s.test.id==='exchange'))
  assert.deepEqual(priorities(fresh.topics),[])
  const identities=new Map()
  for(const test of [fullTest,...topicTests,...sectionTests]){
    for(const id of Object.keys(test.bank)){
      const {key,prompt,topic}=questionInfo(test,id)
      assert.ok(topicIds.includes(topic))
      if(identities.has(key))assert.deepEqual(identities.get(key),[prompt.text,topic])
      identities.set(key,[prompt.text,topic])
    }
  }
  assert.equal(new Set([...identities.values()].map(([text])=>text)).size,identities.size)
  function submit(test,ids,at,answers={}){
    const progress=records.get(test.id)??empty
    const run={practice:false,index:0,items:ids.map(id=>({id,order:[2,0,1],answer:answers[id]??0}))}
    const result=finishTest({...progress,run},at)
    const saved=restoreProgress(JSON.stringify(result),test)
    assert.deepEqual(saved,result)
    records.set(test.id,saved)
    return saved
  }
  const fullIds=topicTests.flatMap(test=>Object.keys(test.bank).slice(0,3))
  const seed=testFor('seed'),world=testFor('world')
  const shortIds=['corner','quarter','center','step']
  const topicBank=Object.keys(world.bank)
  const topicSelection=['seed.corner','seed.quarter',...topicBank.filter(id=>!id.startsWith('seed.')).slice(0,4)]
  const shortResult=submit(seed,shortIds,1000,{corner:1,quarter:unsure})
  const topicResult=submit(world,topicSelection,2000,{'seed.corner':unsure})
  assert.equal(topicResult.history.length,1)
  const fullResult=submit(fullTest,fullIds,3000,{coordinate:1})
  const data=overview()
  const worldStats=data.topics.find(group=>group.test.id==='world')
  assert.deepEqual(data.overall.history.map(p=>p.at),[3000,2000,1000])
  assert.equal(data.overall.total,25)
  assert.equal(data.overall.correct,21)
  assert.equal(data.overall.skipped,2)
  assert.equal(data.overall.distinct,20)
  assert.equal(data.general.correct,14)
  assert.equal(data.short.correct,2)
  assert.equal(data.sections.find(g=>g.test.id==='seed').pending.length,2)
  assert.equal(data.topics.reduce((n,g)=>n+g.total,0),25)
  assert.deepEqual(worldStats.history.map(p=>[p.score,p.total]),[[3,3],[5,6],[2,4]])
  assert.deepEqual(worldStats.pending.map(q=>q.key),['seed.corner'])
  assert.deepEqual(priorities(data.topics).map(g=>g.test.id),['blocks','world'])
  const top=data.overall.mistakes[0]
  assert.deepEqual([top.key,top.times,top.missed,top.unsure,top.lastChoice],['seed.corner',2,2,1,unsure])
  const resolved=worldStats.mistakes.find(q=>q.key==='seed.quarter')
  assert.equal(resolved.lastChoice,0)
  assert.equal(resolved.lastMiss,unsure)
  // Mixed practice uses the same canonical IDs and ranking as the statistics.
  assert.equal(testFor(errorTest.id),undefined)
  assert.equal(Object.keys(errorTest.bank).length,identities.size)
  for(const [key,q] of Object.entries(errorTest.bank))assert.deepEqual([q.text,q.topic],identities.get(key))
  assert.deepEqual(nextBatch(fresh.overall.mistakes),[])
  const ranked=data.overall.mistakes
  const ids=nextBatch(ranked)
  assert.deepEqual(ids,['seed.corner','coordinate','seed.quarter'])
  const mixed=startBatch(ids)
  const resume=value=>restorePractice(JSON.stringify(value),ranked)
  assert.ok(mixed.run.practice)
  assert.deepEqual(new Set(mixed.run.items.map(q=>q.id)),new Set(ids))
  assert.ok(mixed.run.items.every(q=>q.answer===null))
  mixed.run.items[0].answer=unsure
  mixed.run.index=1
  assert.deepEqual(resume(mixed),mixed)
  assert.equal(finishPractice(mixed),mixed)
  assert.equal(resume({...mixed,run:{...mixed.run,index:3}}),undefined)
  assert.equal(resume({...mixed,run:{...mixed.run,practice:false}}),undefined)
  assert.equal(resume({...mixed,covered:ids.slice(1)}),undefined)
  assert.equal(resume({...mixed,covered:[ids[0],ids[0],ids[2]]}),undefined)
  assert.equal(restorePractice(JSON.stringify(mixed),[]),undefined)
  assert.equal(restorePractice('invalid',ranked),undefined)
  mixed.run.items[1].answer=0
  mixed.run.items[2].answer=2
  const reviewed=finishPractice(mixed,3500)
  assert.equal(reviewed.run.index,3)
  assert.deepEqual(resume(reviewed),reviewed)
  const again=retryMissed(reviewed)
  assert.deepEqual(new Set(again.run.items.map(q=>q.id)),new Set([mixed.run.items[0].id,mixed.run.items[2].id]))
  assert.ok(again.run.items.every(q=>q.answer===null))
  assert.deepEqual(resume(again),again)
  assert.deepEqual(nextBatch(ranked,again),[])
  records.set(errorTest.id,reviewed)
  assert.deepEqual(overview().overall,data.overall)
  // Even if all top ten mistakes come from one topic, include the others.
  const many=topicIds.flatMap((topic,i)=>Object.entries(errorTest.bank)
    .filter(([,q])=>q.topic===topic).slice(0,i===0?17:1).map(([key])=>({topic,key})))
  const firstBatch=nextBatch(many)
  assert.deepEqual(firstBatch,[many[0],...many.slice(17),...many.slice(1,6)].map(q=>q.key))
  const firstSet=startBatch(firstBatch)
  const secondBatch=nextBatch(many,firstSet)
  assert.deepEqual(secondBatch,many.slice(6,16).map(q=>q.key))
  const secondSet=startBatch(secondBatch,firstSet)
  const lastSet=startBatch(nextBatch(many,secondSet),secondSet)
  assert.equal(lastSet.run.items.length,1)
  assert.deepEqual(restorePractice(JSON.stringify(lastSet),many),lastSet)
  assert.deepEqual(nextBatch(many,lastSet),[])
  assert.deepEqual(new Set(lastSet.covered),new Set(many.map(q=>q.key)))
  const practice=startTest(shortResult,true,seed)
  practice.run.items.forEach(q=>q.answer=0)
  records.set('seed',finishTest(practice,4000))
  records.set('world',startTest(topicResult,false,world))
  assert.deepEqual(overview().overall,data.overall)
  // Practice has a separate timeline, including the same question answered
  // across a short test, a mixed batch and a themed test.
  const trainingRecords=new Map()
  const training=mixed=>buildPracticeStats(test=>trainingRecords.get(test.id)??empty,mixed)
  const reloadSeed=value=>restoreProgress(JSON.stringify(value),seed)
  assert.equal(training().total,0)
  const firstTry=startTest(shortResult,true,seed)
  firstTry.run.items[0].answer=1
  trainingRecords.set('seed',reloadSeed(firstTry))
  assert.equal(training().total,0)
  firstTry.run.items[1].answer=0
  const drilled=reloadSeed(finishTest(firstTry,4100))
  assert.equal(finishTest(drilled,4200),drilled)
  assert.deepEqual(drilled.history,shortResult.history)
  assert.deepEqual(drilled.practiceHistory,[{at:4100,answers:[['corner',1],['quarter',0]]}])
  trainingRecords.set('seed',drilled)
  assert.deepEqual(training().counts,{repeated:0,missed:1,learning:1,mastered:0})
  const secondTry=startBatch(ids)
  for(const item of secondTry.run.items)item.answer=item.id==='seed.corner'?unsure:0
  assert.equal(training(resume(secondTry)).total,1)
  const secondReview=resume(finishPractice(secondTry,4200))
  assert.equal(finishPractice(secondReview),secondReview)
  const afterTwo=training(secondReview)
  assert.equal(afterTwo.total,2)
  assert.deepEqual(afterTwo.counts,{repeated:1,missed:0,learning:1,mastered:1})
  assert.deepEqual(afterTwo.questions.map(q=>q.key),['seed.corner','coordinate','seed.quarter'])
  assert.deepEqual(afterTwo.questions[0].answers.map(a=>[a.at,a.choice]),[[4100,1],[4200,unsure]])
  assert.equal(afterTwo.questions[2].streak,2)
  // Only current repeated mistakes belong in this test, regardless of earlier misses.
  const readRepeated=raw=>readStage(raw,repeatedTest)
  const repeatedSelection=(...args)=>stageSelection(repeatedTest,...args)
  const freshRepeats=readRepeated(null)
  const restoreRepeats=state=>readRepeated(JSON.stringify(state))
  const repeatStats=state=>buildPracticeStats(test=>trainingRecords.get(test.id)??empty,secondReview,{repeated:state})
  const repeats=(state,scope='all')=>repeatedSelection(repeatStats(state).questions,state,scope)
  assert.notEqual(errorTest.key,repeatedTest.key)
  assert.equal(testFor(repeatedTest.id),undefined)
  assert.equal(repeatedSelection(training().questions,freshRepeats,'all').start(),undefined)
  assert.equal(repeats(freshRepeats,'blocks').start(),undefined)
  assert.deepEqual(repeats(freshRepeats).ids,['seed.corner'])
  const repeatRun=repeats(freshRepeats,'world').start()
  assert.ok(repeatRun.practice)
  assert.deepEqual(repeatRun.items.map(q=>q.id),['seed.corner'])
  const waiting=restoreRepeats(saveStage(freshRepeats,'world',repeatRun,true,4210))
  assert.deepEqual(repeats(waiting,'world').paused,repeatRun)
  assert.equal(repeatStats(waiting).total,2)
  repeatRun.items[0].answer=unsure
  const wrong=restoreRepeats(saveStage(waiting,'world',repeatRun,true,4220))
  assert.equal(repeatStats(wrong).total,3)
  assert.equal(repeatStats(wrong).questions[0].answers.at(-1).source,repeatedTest.title)
  assert.equal(repeatStats(wrong).questions[0].missed,3)
  const retryRepeated=repeats(wrong,'world').start(true)
  assert.deepEqual(retryRepeated.items.map(q=>[q.id,q.answer]),[['seed.corner',null]])
  retryRepeated.items[0].answer=0
  const resolvedRepeats=restoreRepeats(saveStage(wrong,'world',retryRepeated,true,4230))
  assert.equal(repeatStats(resolvedRepeats).total,4)
  assert.deepEqual(repeatStats(resolvedRepeats).counts,{repeated:0,missed:0,learning:2,mastered:1})
  const resolvedPlan=repeats(resolvedRepeats,'world')
  assert.equal(resolvedPlan.start(),undefined)
  assert.equal(resolvedPlan.start(true),undefined)
  assert.equal(resolvedPlan.review.index,1)
  assert.deepEqual(saveStage(resolvedRepeats,'world',resolvedPlan.review,true,4240),resolvedRepeats)
  assert.deepEqual(restoreRepeats({...resolvedRepeats,runs:{blocks:repeatRun,all:{items:[]}}}).runs,{})
  assert.deepEqual(readRepeated('invalid'),freshRepeats)
  assert.deepEqual(overview().overall,data.overall)
  // Include questions beyond the visible page and the ten-question general batch.
  const repeatPool=many.map(q=>({...q,stage:'repeated'}))
  const allRun=repeatedSelection(repeatPool,freshRepeats,'all').start()
  assert.equal(allRun.items.length,repeatPool.length)
  assert.equal(new Set(allRun.items.map(q=>q.id)).size,repeatPool.length)
  allRun.items[0].answer=2
  allRun.index=2
  const parallel=restoreRepeats(saveStage(waiting,'all',allRun))
  assert.deepEqual(parallel.runs.world,waiting.runs.world)
  const changed=repeatPool.map(q=>q.key===allRun.items[1].id?{...q,stage:'learning'}:q)
  const resumed=repeatedSelection(changed,parallel,'all').paused
  assert.equal(resumed.items.length,allRun.items.length-1)
  assert.equal(resumed.items[0].answer,2)
  assert.equal(resumed.items[resumed.index].id,allRun.items[2].id)
  resumed.items.forEach((q,i)=>q.answer=i?0:1)
  const longReview=restoreRepeats(saveStage(parallel,'all',resumed,true,4250))
  assert.equal(longReview.practiceHistory[0].answers.length,resumed.items.length)
  assert.deepEqual(repeatedSelection(changed,longReview,'all').start(true).items.map(q=>q.id),[resumed.items[0].id])
  // The confirmation test reads all practice sources. It never uses graded
  // results to infer a second success and does not share paused runs.
  assert.equal(testFor(learningTest.id),undefined)
  assert.equal(new Set([errorTest.key,repeatedTest.key,learningTest.key]).size,3)
  const savedTests=new Map([[errorTest.key,secondReview],[repeatedTest.key,resolvedRepeats]])
  const report=()=>practiceReport(test=>trainingRecords.get(test.id)??empty,
    key=>savedTests.has(key)?JSON.stringify(savedTests.get(key)):null)
  const learning=(scope='all')=>{
    const {questions,saved}=report()
    return stageSelection(learningTest,questions,saved.learning,scope)
  }
  const saveLearning=(scope,run,finish,at)=>savedTests.set(learningTest.key,
    saveStage(report().saved.learning,scope,run,finish,at))
  assert.deepEqual(report().counts,{repeated:0,missed:0,learning:2,mastered:1})
  assert.deepEqual(new Set(learning().ids),new Set(['seed.corner','coordinate']))
  assert.deepEqual(learning('world').ids,['seed.corner'])
  assert.equal(learning('mesh').start(),undefined)
  const pendingCheck=learning().start()
  pendingCheck.items.forEach(q=>q.answer=q.id==='coordinate'?unsure:0)
  pendingCheck.index=1
  saveLearning('all',pendingCheck,false,4260)
  assert.deepEqual(learning().paused,pendingCheck)
  assert.equal(report().total,4)
  const checkWorld=learning('world').start()
  checkWorld.items[0].answer=0
  saveLearning('world',checkWorld,true,4270)
  assert.deepEqual(report().counts,{repeated:0,missed:0,learning:1,mastered:2})
  assert.equal(learning('world').start(),undefined)
  assert.equal(learning('world').review.index,1)
  assert.deepEqual(learning().paused.items.map(q=>[q.id,q.answer]),[['coordinate',unsure]])
  const promoted=report().questions.find(q=>q.key==='seed.corner')
  assert.equal(promoted.streak,2)
  assert.equal(promoted.answers.at(-1).source,learningTest.title)
  saveLearning('all',learning().paused,true,4280)
  assert.deepEqual(report().counts,{repeated:0,missed:1,learning:0,mastered:2})
  assert.equal(learning().start(),undefined)
  assert.equal(learning().start(true),undefined)
  assert.equal(report().total,6)
  assert.deepEqual(report().saved.repeated,resolvedRepeats)
  assert.deepEqual(overview().overall,data.overall)
  // A new miss after an earlier miss goes back to the repeated-error pool.
  savedTests.delete(learningTest.key)
  const checkAll=learning().start()
  checkAll.items.forEach(q=>q.answer=q.id==='seed.corner'?1:0)
  saveLearning('all',checkAll,true,4290)
  assert.deepEqual(report().counts,{repeated:1,missed:0,learning:0,mastered:2})
  assert.deepEqual(repeatedSelection(report().questions,report().saved.repeated,'all').ids,['seed.corner'])
  assert.equal(learning().start(),undefined)
  const targeted=retryMissed(secondReview)
  targeted.run.items[0].answer=0
  const fixed=resume(finishPractice(targeted,4300))
  assert.equal(training(fixed).total,3)
  assert.deepEqual(training(fixed).counts,{repeated:0,missed:0,learning:2,mastered:1})
  const themePractice=startTest(topicResult,true,world)
  themePractice.run.items[0].answer=0
  trainingRecords.set('world',restoreProgress(JSON.stringify(finishTest(themePractice,4400)),world))
  assert.deepEqual(training(fixed).counts,{repeated:0,missed:0,learning:1,mastered:2})
  const restarted=resume(startBatch(nextBatch(ranked),fixed))
  assert.equal(training(restarted).total,4)
  assert.equal(restarted.covered.length,ids.length)
  for(const item of restarted.run.items)item.answer=item.id==='seed.corner'?2:0
  const relapse=resume(finishPractice(restarted,4500))
  const latest=training(relapse)
  assert.equal(latest.total,5)
  assert.deepEqual(latest.counts,{repeated:1,missed:0,learning:0,mastered:2})
  assert.deepEqual(latest.questions[0].answers.map(a=>a.choice),[1,unsure,0,0,2])
  assert.equal(latest.questions[0].streak,0)
  const stale=readPractice(JSON.stringify(relapse),[])
  assert.equal(stale.current,undefined)
  assert.deepEqual(training(stale.log),latest)
  assert.deepEqual(training(startBatch(ids,stale.log)),latest)
  // A new grade or leaving the review must never discard completed practice.
  const another=startTest(reloadSeed({...drilled,run:undefined}),false,seed)
  another.run.items.forEach(q=>q.answer=0)
  const regraded=reloadSeed(finishTest(another,4600))
  assert.equal(regraded.count,2)
  assert.deepEqual(regraded.practiceHistory,drilled.practiceHistory)
  assert.deepEqual(reloadSeed({...regraded,practiceHistory:[null,{at:1,answers:[['bad',0]]},...drilled.practiceHistory]}),regraded)
  // Legacy saves can contribute one completed review per source, exactly once.
  const oldShort=reloadSeed({...drilled,practiceHistory:undefined})
  const oldMixed=resume({...secondReview,practiceHistory:undefined})
  assert.deepEqual(reloadSeed(oldShort),oldShort)
  assert.deepEqual(resume(oldMixed),oldMixed)
  assert.equal(oldShort.practiceHistory[0].at,0)
  assert.equal(oldMixed.practiceHistory[0].at,0)
  assert.equal(training(oldMixed).legacy,true)
  assert.equal(training(resume({...secondTry,practiceHistory:undefined})).legacy,false)
  assert.deepEqual(overview().overall,data.overall)
  // An old save has a count and the last result, but no dated answers.
  const legacy={...shortResult,history:undefined,count:4}
  records.set('seed',legacy)
  assert.ok(overview().incomplete)
  assert.equal(completedAttempts(legacy).length,1)
  const upgraded=submit(seed,['repeat','height','middle','nodes'],5000)
  assert.deepEqual(upgraded.history.map(h=>h.at),[0,5000])
  assert.equal(upgraded.count,5)
  assert.equal(overview().short.history.length,2)
  for(const history of [[],[null],[{at:0,answers:[['bad',1]]}],fullResult.history]){
    const restored=restoreProgress(JSON.stringify({...upgraded,history}),seed)
    assert.deepEqual(restored.result,upgraded.result)
    assert.equal(completedAttempts(restored).length,1)
  }
}
{
  const {captures,fields,groups,batches,gpuSteps,peaks,f9,firstDraw,drained,complete,last,offset,
    plotData,formatValue,moment}=await load('src/profileModel.ts')
  const keys=groups.flatMap(group=>group.keys)
  assert.equal(keys.length,67)
  assert.deepEqual([...keys].sort(),Object.keys(fields).sort())
  assert.deepEqual([f9,firstDraw,...peaks,drained,complete,last].map(offset),['0','+2','+4','+5','+12','+15','+89'])
  assert.equal(offset(0),'-30')
  assert.equal(formatValue('mesh_latency_avg_ms',null),'—')
  assert.equal(formatValue('gpu_upload_ms',0),'0 мс')
  assert.equal(formatValue('local_budget_bytes',1048576),'1 МиБ')
  assert.equal(plotData('mesh_latency_avg_ms').series[0][f9],null)
  assert.ok(plotData('mesh_latency_avg_ms').series[0][firstDraw]>0)
  for(const key of keys){
    const {series,max,ticks}=plotData(key)
    assert.ok(max>0&&ticks.at(-1)===max,key)
    assert.ok(series.flat().every(v=>v===null||(Number.isFinite(v)&&v>=0&&v<=max)),key)
  }
  for(const [m,rows] of captures.entries()){
    assert.equal(rows.length,120)
    assert.deepEqual(Object.keys(rows[0]).sort(),[...keys].sort())
    assert.equal(rows[peaks[m]].frame_ms,[8.7322,4.5294][m])
    let published=0
    for(const [i,row] of rows.entries()){
      assert.equal(row.frame,rows[0].frame+i)
      assert.equal(row.streaming,Number(i>=f9))
      assert.equal(row.gpu_meshing,m)
      assert.equal(row.upload_bytes,row.vertex_bytes+row.index_bytes+row.gpu_input_bytes)
      assert.ok(Math.abs(gpuSteps.reduce((sum,key)=>sum+row[key],0)-row.gpu_total_ms)<0.00001)
      assert.equal(row.stale_meshes+row.uploads_discarded,0)
      assert.equal(row.dirty_before-row.scheduled,row.dirty_after)
      published+=row.uploads_published
      const {waiting,pending,ready}=batches[m][i]
      assert.equal(waiting+pending+ready,row.resident_chunks)
      assert.equal(ready,i<f9?4:published)
      assert.ok(pending>=row.uploads_in_flight)
      assert.equal(!!row.dirty_after,i>=f9&&i<drained)
      assert.equal(!!pending,i>=f9&&i<complete)
      assert.ok(moment(i).every(Boolean))
    }
    assert.equal(published,49)
    assert.equal(rows[complete].main_chunks,24)
  }
}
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
