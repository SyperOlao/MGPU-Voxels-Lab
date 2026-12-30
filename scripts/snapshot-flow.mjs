// The water solver is a local engine change, separate from the pinned world snapshot.
import {readFile,writeFile} from 'node:fs/promises'
import {join} from 'node:path'

const root=process.argv[2]??'../Multi-GPU-Render-DX12/MGPU-Voxels'
const ranges={
  'WaterSimulation.cpp':[1,214],
  'TerrainStream.h':[59,61],
  'TerrainStream.cpp':[112,128],
  'VoxelWorld.h':[49,56],
  'VoxelWorld.cpp':[175,244]
}
const files={}
for(const [file,[from,to]] of Object.entries(ranges)){
  const lines=(await readFile(join(root,'src/Voxels',file),'utf8')).split(/\r?\n/)
  if(lines.length<to)throw Error('Check source lines in '+file)
  files[file]={from,lines:lines.slice(from-1,to)}
}
await writeFile('src/flowSource.json',JSON.stringify(files,null,2)+'\n')
