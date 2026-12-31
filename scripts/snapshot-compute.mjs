// Pin shader excerpts to the same DX12 revision as the CPU labs.
import {execFileSync} from 'node:child_process'
import {writeFile} from 'node:fs/promises'
const checkout=process.argv[2]??'../Multi-GPU-Render-DX12'
const git=(...args)=>execFileSync('git',['-C',checkout,...args],{encoding:'utf8'})
const sha=git('rev-parse',process.argv[3]??'1b816f8').trim()
const vox='MGPU-Voxels/', mesh=vox+'Shaders/VoxelMeshing.hlsl', gen=vox+'Shaders/VoxelGeneration.hlsl'
const fluid='MGPU-FluidSimulation/Shaders/', sim=fluid+'FluidSimulation.hlsl', math=fluid+'FluidMath.hlsl'
const sort=fluid+'Helpers/GPUSort/CountingSort.hlsl', scan=fluid+'Helpers/GPUSort/PrefixSum.hlsl'
const grass='MGPU-Grass/Shaders/', field=grass+'ComputeGrass.hlsl', wind=grass+'WindFluid'
const particle='MGPU-Particles/Shaders/ComputeParticle.hlsl', bone='MGPU-Animations/Shaders/VelocityDisplacement.hlsl', sky='MGPU-Noise/Shaders/CloudsNoiseCS.hlsl'
const ranges={
  dispatch:[vox+'src/Rendering/GpuGenerator.cpp',197,208],generate:[gen,126,161],veins:[gen,173,193],edits:[gen,195,212],
  reduce:[mesh,33,63],read:[mesh,65,80],halo:[mesh,82,107],mask:[mesh,165,180],rank:[mesh,182,197],merge:[mesh,138,163],
  prefix:[mesh,209,232],finish:[mesh,234,252],meshJobs:[vox+'src/Rendering/GpuMesher.cpp',184,204],
  predict:[sim,105,130],hash:[fluid+'SpatialHash.hlsl',47,67],counts:[sort,15,31],scan:[scan,28,51],down:[scan,52,75],combine:[scan,77,85],
  scatter:[sort,33,54],offsets:[fluid+'Helpers/SpacialOffsets.hlsl',11,30],reorder:[sim,132,152],
  kernel:[math,31,49],density:[sim,154,194],press:[sim,57,65],gradient:[sim,283,298],drag:[sim,313,321],
  viscosity:[sim,359,374],poly:[math,19,29],integrate:[sim,376,391],wall:[sim,73,103],
  back:[wind+'_Common.hlsli',202,208],inlet:[wind+'Inject.hlsl',25,45],inject:[wind+'Inject.hlsl',67,90],click:[wind+'Inject.hlsl',93,111],
  div:[wind+'Divergence.hlsl',17,35],jacobi:[wind+'Pressure.hlsl',25,43],project:[wind+'Project.hlsl',24,44],
  ping:['Common/WindFluidSimulator.cpp',437,466],flow:[field,121,152],blend:[field,342,355],
  seed:[field,372,414],rand:[field,88,96],expand:[field,509,527],keys:[grass+'GrassSort.hlsl',32,61],
  lod0:[field,281,313],windSelect:[field,461,482],sample:[field,202,214],
  bitonic:['MGPU-Grass/GrassSorter.cpp',105,135],pairs:[grass+'MiniEngine/Bitonic32PreSortCS.hlsl',94,122],
  spawn:[particle,26,43],life:[particle,45,68],move:[particle,69,77],
  spin:[bone,49,65],weights:[bone,31,47],sum:[bone,67,83],
  simplex:[sky,33,52],fbm:[sky,54,64],ridge:[sky,73,103],layers:[sky,105,135],mix:[sky,137,146]
}
const cache=new Map(),parts={}
for(const [id,[path,from,to]] of Object.entries(ranges)){
  if(!cache.has(path))cache.set(path,git('show',sha+':'+path).trimEnd().split(/\r?\n/))
  const lines=cache.get(path).slice(from-1,to).map(s=>s.trimEnd().replaceAll('\t','    '))
  if(lines.length!==to-from+1||lines.some(s=>s.includes('\ufffd')))throw new Error('Check source '+id+' of '+cache.get(path).length+' lines')
  parts[id]={path,from,lines}
}
await writeFile('src/computeSources.json',JSON.stringify({sha,parts})+'\n')
