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
  'SampleApp.cpp':[[69,103],[118,129],[131,158],[180,183],[217,249],[252,282],[304,310],[337,359],[411,426],[432,435],[465,471]],
  'src/App/BuildDemoScene.cpp':[[14,24]],
  'src/Scene/Scene.cpp':[[72,93]],
  'src/Rendering/FrameRing.cpp':[[13,17]],
  'Common/d3dApp.cpp':[[220,238],[429,450]],
  'Common/Window.cpp':[[174,180],[205,207],[265,280],[377,394]],
  'src/Voxels/VoxelChunk.h':[[40,48]],
  'src/Voxels/VoxelWorld.cpp':[[137,153]],
  'src/Modules/Voxels/VoxelModule.cpp':[[44,47],[136,153],[214,230],[250,256],[268,277],[387,412],[429,441]],
  'src/Voxels/MeshScheduler.cpp':[[91,111]],
  'src/Voxels/VoxelMesher.cpp':[[49,65],[99,114],[293,309],[332,364]],
  'src/Rendering/GpuMesher.cpp':[[12,24],[117,146],[185,190]],
  'src/Rendering/GpuMesher.h':[[14,27]],
  'Shaders/VoxelMeshing.hlsl':[[39,71],[74,111],[124,130],[143,161]],
  'Shaders/VoxelQuad.hlsli':[[9,13],[24,44]],
  'src/Assets/VoxelAssets.cpp':[[22,30],[241,301],[320,346]],
  'src/Rendering/VoxelRenderer.cpp':[[50,78],[122,135],[192,211],[351,367]],
  'Shaders/Weather.hlsli':[[16,28],[35,40],[69,75],[87,99]]
}
for(const [path,ranges] of Object.entries(projectRanges)){
  const repoPath=path.startsWith('Common/')?path:'MGPU-Voxels/'+path
  const lines=['',...git('show',sha+':'+repoPath).split(/\r?\n/)]
  sources[path]=lines.slice(0,ranges.at(-1)[1]+1).map((line,i)=>ranges.some(([a,b])=>i>=a&&i<=b)?line:'')
}
const save = (name, data) => writeFile('src/'+name+'.json', JSON.stringify(data)+'\n')
await save('worldSources',{sha,parent:git('rev-parse',sha+'^'),sources})
await save('files',[...files,...branch.values()])
await save('recent',changes(sha+'^..'+sha))
