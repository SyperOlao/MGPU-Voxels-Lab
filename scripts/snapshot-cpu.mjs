// Run from the Lab root. All excerpts use the same immutable DX12 checkout.
import {execFileSync} from 'node:child_process'
import {writeFile} from 'node:fs/promises'
const checkout=process.argv[2]??'../Multi-GPU-Render-DX12'
const git=(...args)=>execFileSync('git',['-C',checkout,...args],{encoding:'utf8',maxBuffer:4*1024*1024})
const sha=git('rev-parse',process.argv[3]??'1b816f8').trim()
const root='MGPU-Voxels/src/', vox=root+'Voxels/', render=root+'Rendering/'
const modulePath=root+'Modules/Voxels/VoxelModule.cpp', renderer=render+'VoxelRenderer.cpp'
const weather=vox+'Weather.cpp', mesh=vox+'VoxelMesher.cpp', queue=vox+'MeshScheduler.cpp'
const descriptor='Graphics/GDescriptorHeap.cpp', tracker='Graphics/GResourceStateTracker.cpp'
const ranges={
  limits:[vox+'TerrainStream.h',32,35],queueSize:[vox+'GenerationQueue.h',41,53],
  pump:[vox+'TerrainStream.cpp',370,390],start:[vox+'TerrainStream.cpp',429,444],urgent:[vox+'GenerationQueue.cpp',28,37],
  budget:[vox+'MeshScheduler.h',17,33],collect:[queue,94,111],workers:[queue,15,20],
  meter:[root+'Profiling/FrameMetrics.h',51,59],interval:[root+'Profiling/FrameMetrics.h',71,86],
  history:[root+'Profiling/ProfileData.cpp',43,56],percentile:[root+'Profiling/ProfileData.cpp',58,77],
  camera:[root+'Controllers/Camera/VoxelCameraController.cpp',85,98],response:[root+'Controllers/Camera/VoxelCameraController.cpp',8,12],
  origin:[modulePath,406,418],cell:[render+'ChunkVisibility.h',9,21],
  ring:[modulePath,121,139],fade:[modulePath,270,286],visibility:[renderer,84,92],
  ray:[vox+'VoxelRaycast.cpp',102,116],direct:[vox+'VoxelRaycast.cpp',64,79],
  seam:[root+'Assets/BlockTiles.cpp',25,46],tile:[root+'Assets/BlockTiles.cpp',58,72],
  box:['MGPU-Animations/Common/GeometryGenerator.cpp',94,99],divide:['MGPU-Animations/Common/GeometryGenerator.cpp',244,273],
  keyframes:['MGPU-Animations/SkinnedData.cpp',88,106],bones:['MGPU-Animations/SkinnedData.cpp',218,237],
  dirty:[weather,134,141],routes:[weather,358,380],combine:[weather,387,406],
  wet:[vox+'VoxelWorld.cpp',185,206],touch:[modulePath,214,234],cached:[modulePath,169,178],
  sparse:[mesh,191,197],visits:[mesh,157,174],flat:[render+'WaterSurface.cpp',73,89],row:[render+'WaterSurface.cpp',94,109],
  particles:[renderer,151,165],sort:[render+'WaterSurface.h',36,51],copy:[renderer,167,182],
  groups:[mesh,200,221],cost:[root+'Assets/VoxelAssets.cpp',320,327],vertex:['Common/ShaderBuffersData.h',44,48],
  shadow:[renderer,196,213],gauss:['Common/Ssao.cpp',136,163],ssao:[renderer,216,228],
  adapters:['Graphics/GDeviceFactory.cpp',90,107],uma:['Graphics/GDeviceFactory.cpp',154,165],
  rank:['MGPU-DOF/DOFApp.cpp',144,150],pair:['MGPU-DOF/DOFApp.cpp',162,180],
  best:[descriptor,78,105],merge:[descriptor,143,164],release:[descriptor,167,181],
  local:[tracker,89,101],global:[tracker,206,217]
}
const cache=new Map(),parts={}
for(const [id,[path,from,to]] of Object.entries(ranges)){
  if(!cache.has(path))cache.set(path,git('show',sha+':'+path).trimEnd().split(/\r?\n/))
  const lines=cache.get(path).slice(from-1,to).map(s=>s.trimEnd().replaceAll('\t','    '))
  if(lines.length!==to-from+1||lines.some(s=>s.includes('\ufffd')))throw new Error('Check source '+id)
  parts[id]={path,from,lines}
}
await writeFile('src/cpuSources.json',JSON.stringify({sha,parts})+'\n')
