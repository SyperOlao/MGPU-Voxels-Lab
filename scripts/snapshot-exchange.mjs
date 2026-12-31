// Run from the Lab root. Resolve paths against the pinned tree, never against local edits.
import {execFileSync} from 'node:child_process'
import {writeFile} from 'node:fs/promises'
const checkout=process.argv[2]??'../Multi-GPU-Render-DX12'
const git=(...args)=>execFileSync('git',['-C',checkout,...args],{encoding:'utf8',maxBuffer:4*1024*1024})
const sha=git('rev-parse',process.argv[3]??'a327d7d').trim()
const graphics='Graphics/',queue=graphics+'GCommandQueue.cpp',list=graphics+'GCommandList.cpp'
const buffers=graphics+'DirectXBuffers.h',uploader=graphics+'GDataUploader.cpp'
const vox='MGPU-Voxels/src/',gen=vox+'Rendering/GpuGenerator.cpp',mesh=vox+'Rendering/GpuMesher.cpp'
const frame=vox+'Rendering/FrameRing.cpp',assets=vox+'Assets/VoxelAssets.cpp'
const heap=graphics+'GCrossAdapterResource.cpp',dev=graphics+'GDevice.cpp'
const ui='MGPU-IMGUI/UIPictruresLoader.cpp',simple='MGPU-SimpleSample/App.cpp',sfr='MGPU-SFR/SFRApp.cpp'
const grass='MGPU-Grass/HybridGrassApp.cpp',anim='MGPU-Animations/SkinnedMeshApp.cpp'
const noise='MGPU-Noise/HybridNoiseApp.cpp',ssr='MGPU-SSR/ReflectionRenderer.cpp'
const partsPath='MGPU-Particles/HybridParticleApp.cpp',fluid='MGPU-FluidSimulation/HybridParticleApp.cpp'
const ranges={
  grow:['MGPU-Voxels/FrameResource.cpp',17,26],bind:[vox+'Rendering/VoxelRenderer.cpp',295,307],
  reserve:[vox+'Modules/Voxels/VoxelModule.cpp',43,69],trim:[mesh,124,132],
  align:['Utils/d3dUtil.h',281,284],rect:[sfr,1467,1494],
  benchmark:[vox+'App/VoxelBenchmark.cpp',130,141],finishBench:['MGPU-Voxels/SampleApp.cpp',305,315],
  cloudsPoll:[noise,287,298],switchGpu:[noise,1420,1439],
  atmos:['MGPU-Atmosphere/HybridAtmosphereApp.cpp',254,267],
  ao:['MGPU-SSAO/HybridSSAOApp.cpp',240,263],blur:['MGPU-MBlur/HybridMBlurApp.cpp',206,228],
  ssrSubmit:['MGPU-SSR/ReflectionApp.cpp',437,456],fluidSubmit:[fluid,337,356],
  alias:[list,557,585],uiQueues:['MGPU-IMGUI/HybridUIApp.cpp',33,44],
  cb:[buffers,41,58],mapped:[graphics+'DirectXBuffers.cpp',11,41],
  pages:[uploader,24,46],space:[uploader,102,124],data:[list,381,387],stage:[list,396,416],
  image:[ui,73,77],rows:[ui,99,115],sendImage:[ui,153,167],
  input:[gen,13,21],upload:[gen,163,175],layout:[vox+'Rendering/GpuMesher.h',15,32],
  meshIn:[mesh,155,184],slice:[gen,127,141],
  signal:[queue,116,137],event:[queue,139,150],flush:[queue,152,158],wait:[queue,231,244],
  submit:[queue,193,226],recycle:[queue,311,325],reset:[list,831,842],
  pending:[list,858,877],states:[graphics+'GResourceStateTracker.cpp',206,228],
  uav:[mesh,188,212],common:[gen,222,232],ring:[frame,13,35],
  copyWait:['GPU-CopyTest/GPUTestApp.cpp',29,46],direct:['GPU-CopyTest/GPUTestApp.cpp',61,88],
  batch:[gen,236,255],slot:[gen,144,149],capacity:[vox+'Voxels/GenerationQueue.h',40,53],
  genBack:[gen,210,221],pop:[gen,256,272],water:[mesh,213,227],header:[mesh,243,257],
  publish:[assets,358,377],track:[assets,307,317],
  counter:[buffers,133,153],reader:[buffers,70,85],readCount:['Common/ParticleEmitter.cpp',276,288],
  saveCount:['Common/ParticleEmitter.cpp',345,357],
  ticks:[queue,83,103],collect:[vox+'Profiling/Profiler.cpp',256,277],
  share:[heap,21,37],open:[heap,40,61],fences:[dev,54,82],pair:[grass,1016,1024],select:[grass,790,805],
  copy:[list,641,667],region:[list,600,615],cube:[list,686,714],
  faces:['MGPU-CubeMap/HybridCubeMapApp.cpp',1826,1836],
  split:[sfr,1305,1320],whole:[sfr,1349,1371],partial:[sfr,1430,1448],
  source:[simple,97,113],destination:[simple,115,132],
  grass:[grass,807,825],grassQueue:[grass,849,870],local:['MGPU-Grass/CrossAdapterGrassEmitter.cpp',830,845],
  sharedBuffer:[anim,845,862],rotate:[anim,2373,2384],readSlot:[anim,469,482],
  clouds:[noise,310,321],cloudSignal:[noise,324,357],
  inputs:[ssr,2466,2480],ssr:[ssr,550,575],output:[ssr,2508,2517],
  shadow:['MGPU-ShadowMap/HybridShadowApp.cpp',1410,1438],
  particle:[partsPath,283,292],consumer:[partsPath,316,329],pairSignals:[partsPath,401,405],
  dof:['MGPU-DOF/DOFApp.cpp',882,909],dofPair:['MGPU-DOF/DOFApp.cpp',200,205],
  fluid:[fluid,297,323],fluidWait:[fluid,48,75],uiWait:['MGPU-IMGUI/HybridUIApp.cpp',41,57],
  uiCopy:['MGPU-IMGUI/HybridUIApp.cpp',269,290],queuePair:[dev,36,52]
}
const cache=new Map(),parts={}
for(const [id,[path,from,to]] of Object.entries(ranges)){
  if(!cache.has(path))cache.set(path,git('show',sha+':'+path).trimEnd().split(/\r?\n/))
  const lines=cache.get(path).slice(from-1,to).map(s=>s.trimEnd().replaceAll('\t','    '))
  if(lines.length!==to-from+1||lines.some(s=>s.includes('\ufffd')))throw new Error('Check source '+id)
  parts[id]={path,from,lines}
}
await writeFile('src/exchangeSources.json',JSON.stringify({sha,parts})+'\n')
