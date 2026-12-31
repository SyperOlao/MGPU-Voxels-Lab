// Reproducible, offline excerpts. Paths are relative to the DX12 repository root.
import {execFileSync} from 'node:child_process'
import {writeFile} from 'node:fs/promises'
const checkout=process.argv[2]??'../Multi-GPU-Render-DX12'
const git=(...args)=>execFileSync('git',['-C',checkout,...args],{encoding:'utf8',maxBuffer:4*1024*1024})
const sha=git('rev-parse',process.argv[3]??'603ceb9').trim()
const renderer='MGPU-Voxels/src/Rendering/VoxelRenderer.cpp'
const terrain='MGPU-Voxels/Shaders/Default.hlsl'
const ao='MGPU-SSAO/HybridSSAOApp.cpp'
const ssr='MGPU-SSR/ReflectionRenderer.cpp'
const ranges={
  frustum:['MGPU-Voxels/src/Rendering/ChunkVisibility.h',44,58],
  caster:[renderer,67,72], passes:[renderer,406,421],layers:[renderer,366,377],
  prepareFrame:['MGPU-Voxels/SampleApp.cpp',255,265],uploads:['MGPU-Voxels/SampleApp.cpp',277,286],
  submitFrame:['MGPU-Voxels/SampleApp.cpp',292,300],
  shadowPass:[renderer,304,314],normalPass:[renderer,330,343],
  viewNormal:['MGPU-Voxels/Shaders/DrawNormals.hlsl',64,72],
  sceneColor:[renderer,346,358],sceneMaps:[renderer,360,365],finishColor:[renderer,380,388],
  outputPass:[renderer,391,404],
  lightView:[renderer,189,197],pcf:['Shaders/Common/Common.hlsl',126,144],
  aoParams:[renderer,212,221],fade:['Shaders/Common/Ssao.hlsl',93,103],
  ssao:['Shaders/Common/Ssao.hlsl',181,194],blur:['Shaders/Common/SsaoBlur.hlsl',125,141],
  filtering:['Common/Ssao.cpp',321,329],terrain:[terrain,111,123],dither:[terrain,133,147],
  leaves:['MGPU-Voxels/Shaders/VoxelLeaves.hlsli',1,7],lighting:['MGPU-Voxels/Shaders/LightingUtil.hlsl',38,53],
  schlick:['MGPU-Voxels/Shaders/LightingUtil.hlsl',28,36],color:[terrain,175,191],grid:[terrain,218,228],
  water:['MGPU-Voxels/Shaders/VoxelWater.hlsl',51,63],sky:['MGPU-Voxels/Shaders/Overcast.hlsli',1,7],
  snow:['MGPU-Voxels/Shaders/SnowCover.hlsl',39,55],weather:[renderer,157,167],
  scale:['Common/SSAA.cpp',53,63],single:['SingleGPU/SampleApp.cpp',490,506],
  mip:['Shaders/Common/MipMapCS.hlsl',12,24],mipPass:['Graphics/GTexture.cpp',197,211],
  normal:['Shaders/Common/Common.hlsl',92,108],material:['SingleGPU/Shaders/Default.hlsl',66,70],
  sprite:['SingleGPU/Shaders/TreeSprite.hlsl',49,65],
  targets:['MGPU-Voxels/src/Rendering/RenderTargets.cpp',11,17],
  shadow:['MGPU-ShadowMap/HybridShadowApp.cpp',1221,1229],
  aoSend:[ao,274,276],aoBack:[ao,286,296],hbaoSend:[ao,212,215],
  horizon:['Shaders/Common/HBAO.hlsl',147,161],gtaoSend:[ao,242,244],
  gtao:['MGPU-SSAO/SharedXeGTAO.cpp',323,331],
  cube:['MGPU-CubeMap/HybridCubeMapApp.cpp',1924,1939],cubeBack:['MGPU-CubeMap/HybridCubeMapApp.cpp',1829,1835],
  probes:[ssr,613,630],hit:['MGPU-SSR/Shaders/SSR.hlsl',118,129],
  ssrSend:[ssr,2467,2472],ssrBack:[ssr,565,574],reflection:['MGPU-Reflection/ReflectionRenderer.cpp',1053,1066],
  motion:['MGPU-MBlur/Shaders/MotionBlur.hlsl',140,163],motionLink:['MGPU-MBlur/HybridMBlurApp.cpp',218,226],
  focus:['MGPU-DOF/Shaders/DOF/DOF_CoC_CS.hlsl',31,39],dofSend:['MGPU-DOF/DOFApp.cpp',1046,1050],
  dofBack:['MGPU-DOF/DOFApp.cpp',1208,1211],gather:['MGPU-DOF/DOFApp.cpp',898,911],
  ui:['Common/RenderModeFactory.cpp',227,245],uiLink:['MGPU-IMGUI/HybridUIApp.cpp',267,275],
  cloud:['MGPU-Noise/Shaders/CloudsNoiseCS.hlsl',54,64],cloudLink:['Common/CloudGenerator.cpp',151,158],
  air:['MGPU-Atmosphere/Shaders/SkyAtmosphere/ComputeSkyRayMarching.hlsl',596,605],
  airLink:['MGPU-Atmosphere/HybridAtmosphereApp.cpp',258,263],
  terrainLink:['MGPU-Atmosphere/HybridAtmosphereApp.cpp',303,312],
  noiseSize:['MGPU-Noise/HybridNoiseApp.cpp',944,945],
  rayView:['MGPU-SSR/Shaders/SSR.hlsl',98,108],
  gpu1Shadow:['MGPU-ShadowMap/HybridShadowApp.cpp',1207,1210],
  readParticle:['Common/CrossAdapterParticleEmitter.cpp',180,190],
  grassDraw:['MGPU-Grass/Shaders/GrassDraw.hlsl',527,535],
  particle:['MGPU-Particles/Shaders/ComputeParticle.hlsl',59,76],particleLink:['Common/CrossAdapterParticleEmitter.cpp',287,294],
  grass:['MGPU-Grass/Shaders/ComputeGrass.hlsl',509,525],grassLink:['MGPU-Grass/CrossAdapterGrassEmitter.cpp',836,842],
  density:['MGPU-FluidSimulation/Shaders/FluidMath.hlsl',42,51],pressure:['MGPU-FluidSimulation/Shaders/FluidSimulation.hlsl',57,65],
  fluidLink:['MGPU-FluidSimulation/HybridParticleApp.cpp',309,323],
  bones:['MGPU-Animations/Shaders/VelocityDisplacement.hlsl',56,75],bonesLink:['MGPU-Animations/SkinnedMeshApp.cpp',468,480],
  split:['MGPU-SFR/SFRApp.cpp',1402,1410],join:['MGPU-SFR/SFRApp.cpp',1436,1446],
  heap:['Graphics/GCrossAdapterResource.cpp',21,35],handle:['Graphics/GCrossAdapterResource.cpp',39,59],
  fence:['Graphics/GDevice.cpp',40,51],asyncSsr:[ssr,1094,1096],busy:[ssr,550,556],
  dofSync:['MGPU-DOF/DOFApp.cpp',882,895],signal:['MGPU-SFR/SFRApp.cpp',1430,1438],
  simple:['MGPU-SimpleSample/App.cpp',120,130],copy:['GPU-CopyTest/GPUTestApp.cpp',80,89]
}
const cache=new Map(),parts={}
for(const [id,[path,from,to]] of Object.entries(ranges)){
  if(!cache.has(path))cache.set(path,git('show',sha+':'+path).trimEnd().split(/\r?\n/))
  const lines=cache.get(path).slice(from-1,to).map(line=>line.trimEnd().replaceAll('\t','    '))
  if(lines.length!==to-from+1||lines.some(s=>s.includes('\ufffd'))){console.error('Check range/encoding for '+id+' ('+cache.get(path).length+' lines)');process.exitCode=1}
  parts[id]={path,from,lines}
}
if(!process.exitCode)await writeFile('src/renderSources.json',JSON.stringify({sha,parts})+'\n')
