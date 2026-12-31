// The earlier examples keep their own revision and line numbers.
import {execFileSync} from 'node:child_process'
import {writeFile} from 'node:fs/promises'

const checkout=process.argv[2]??'../Multi-GPU-Render-DX12'
const git=(...args)=>execFileSync('git',['-C',checkout,...args],{encoding:'utf8'}).trimEnd()
const sha=git('rev-parse',process.argv[3]??'603ceb9')
const ranges={
  'src/Voxels/ChunkLod.h':[[13,52]],
  'src/Voxels/ChunkLod.cpp':[[5,52]],
  'src/Voxels/StreamBudget.h':[[29,67]],
  'src/Voxels/TerrainStream.cpp':[[294,331],[375,390]],
  'src/Rendering/ChunkVisibility.h':[[24,32]],
  'src/Rendering/GpuGenerator.cpp':[[154,172],[197,219],[243,271]],
  'Shaders/VoxelGeneration.hlsl':[[84,101],[126,213]],
  'Shaders/VoxelMeshing.hlsl':[[81,107]],
  'src/Voxels/Weather.cpp':[[335,400],[476,525]],
  'src/Voxels/VoxelWorld.cpp':[[239,259]],
  'src/Voxels/VoxelRaycast.cpp':[[11,31]],
  'src/Voxels/WorldSave.cpp':[[224,241]]
}
const sources={}
for(const [path,spans] of Object.entries(ranges)){
  const lines=git('show',sha+':MGPU-Voxels/'+path).split(/\r?\n/)
  sources[path]=spans.map(([from,to])=>{
    if(lines.length<to)throw Error('Missing lines in '+path)
    return {from,lines:lines.slice(from-1,to)}
  })
}
await writeFile('src/scalingSources.json',JSON.stringify({sha,sources})+'\n')
