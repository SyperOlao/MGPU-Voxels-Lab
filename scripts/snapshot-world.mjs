// Refresh from a local checkout, keeping saved git-N records tied to their paths.
import {execFileSync} from 'node:child_process'
import {readFile, writeFile} from 'node:fs/promises'

const checkout = process.argv[2] ?? '../Multi-GPU-Render-DX12'
const git = (...args) => execFileSync('git', ['-C', checkout, ...args], {encoding:'utf8'}).trimEnd()
const sha = git('rev-parse', process.argv[3] ?? '4e16faf')
const base = 'd17e45bcfef0a16af0f7ee74e936c162845bd221'
function changes(range) {
  const statuses = new Map(git('diff','--name-status',range).split('\n').map(line => {
    const [status,path] = line.split('\t')
    if (!['A','M'].includes(status)) throw Error('Review file change: '+line)
    return [path, status==='A'?'added':'modified']
  }))
  return git('diff','--numstat',range).split('\n').map(line => {
    const [added,removed,filename] = line.split('\t')
    const status=statuses.get(filename)
    return added==='-' ? {filename,status,binary:true} : {filename,status,additions:Number(added),deletions:Number(removed)}
  })
}
const old = JSON.parse(await readFile('src/files.json','utf8'))
const branch = new Map(changes(base+'...'+sha).map(f=>[f.filename,f]))
const files = old.map(({filename})=>{
  if (!branch.has(filename)) throw Error('Missing path: '+filename)
  const row=branch.get(filename)
  branch.delete(filename)
  return row
})
const sources = {}
for (const name of ['WorldSettings.h','WorldSettings.cpp','BlockRegistry.h','VoxelChunk.cpp',
                    'TerrainStream.cpp','GenerationQueue.cpp','SurfaceTile.h','VoxelTerrain.cpp','WorldSave.cpp','Weather.cpp']) {
  // Source line numbers start at 1, just like the GitHub links in the code viewer.
  sources[name] = ['',...git('show',sha+':MGPU-Voxels/src/Voxels/'+name).split(/\r?\n/)]
}
// Only keep the ranges used by the walkthroughs.
const projectRanges = {
  'CMakeLists.txt':[[1,7],[64,79],[118,125]],
  'Source.cpp':[[7,23]],
  'src/Voxels/VoxelWorld.cpp':[[137,153]],
  'src/Modules/Voxels/VoxelModule.cpp':[[387,412]],
  'src/Voxels/MeshScheduler.cpp':[[104,111]],
  'src/Voxels/VoxelMesher.cpp':[[293,309]],
  'src/Rendering/GpuMesher.cpp':[[135,146]],
  'src/Assets/VoxelAssets.cpp':[[320,346]],
  'src/Rendering/VoxelRenderer.cpp':[[122,135],[351,367]],
  'Shaders/Weather.hlsli':[[16,28],[35,40],[69,75],[87,99]]
}
for(const [path,ranges] of Object.entries(projectRanges)){
  const lines=['',...git('show',sha+':MGPU-Voxels/'+path).split(/\r?\n/)]
  sources[path]=lines.slice(0,ranges.at(-1)[1]+1).map((line,i)=>ranges.some(([a,b])=>i>=a&&i<=b)?line:'')
}
const save = (name, data) => writeFile('src/'+name+'.json', JSON.stringify(data)+'\n')
await save('worldSources',{sha,parent:git('rev-parse',sha+'^'),sources})
await save('files',[...files,...branch.values()])
await save('recent',changes(sha+'^..'+sha))
