// One revision for all generator versions, the offline viewer and the C++ traces.
import {readFile, writeFile} from 'node:fs/promises'
import {execFileSync} from 'node:child_process'
const checkout=process.argv[2] ?? '../Multi-GPU-Render-DX12'
const {sha}=JSON.parse(await readFile('src/worldSources.json','utf8'))
const voxels=['WorldSettings.h','WorldSettings.cpp','BlockRegistry.h','ChunkCoord.h',
  'VoxelChunk.h','SurfaceTile.h','VoxelTerrain.h','VoxelTerrain.cpp','GenerationQueue.cpp',
  'TerrainFeatures.h','TerrainFeatures.cpp','VoxelRaycast.h','VoxelRaycast.cpp']
const paths=[...voxels.map(file=>'Voxels/'+file),'Assets/BlockTiles.cpp','Rendering/WaterSurface.h']
const files={},snapshot={sha,files},excerpts={}
for(const path of paths){
  files[path]=execFileSync('git',['-C',checkout,'show',sha+':MGPU-Voxels/src/'+path],{encoding:'utf8'}).replaceAll('\r','')
}
for(const stage of [6,7,8]){
  const excerpt=(title,path,from,to,active)=>{
    const lines=files[path].split('\n')
    return {title,path,from,to,active,lines:lines.slice(from-1,to)}
  }
  excerpts[stage]=stage===6?[
    excerpt('Плотность','Voxels/VoxelTerrain.cpp',147,164,[153,155,161,163]),
    excerpt('Толщина породы','Voxels/VoxelTerrain.cpp',166,176,[173,174,175]),
    excerpt('Заполнение чанка','Voxels/VoxelTerrain.cpp',324,364,[341,342,346]),
    excerpt('Профиль','Voxels/VoxelTerrain.cpp',180,205,[181,184,185,198])
  ]:stage===7?[
    excerpt('Деревья и кусты','Voxels/TerrainFeatures.cpp',53,87,[61,67,70,78,83]),
    excerpt('Стыки чанков','Voxels/TerrainFeatures.cpp',130,152,[134,135,145,149]),
    excerpt('Рудные жилы','Voxels/TerrainFeatures.cpp',91,128,[101,108,119,120]),
    excerpt('Правки','Voxels/GenerationQueue.cpp',75,83,[78,81,83]),
    excerpt('Запись блока','Voxels/TerrainFeatures.cpp',32,51,[40,42,43,50]),
    excerpt('Порядок генерации','Voxels/VoxelTerrain.cpp',341,365,[346,350,362])
  ]:[
    excerpt('Водоёмы','Voxels/VoxelTerrain.cpp',341,365,[353,357,359]),
    excerpt('Выбор блока','Voxels/VoxelRaycast.cpp',110,127,[123,125]),
    excerpt('Листва и вода','Assets/BlockTiles.cpp',58,75,[69,70]),
    excerpt('Сортировка','Rendering/WaterSurface.h',23,35,[28,33]),
    excerpt('Шаг луча','Voxels/VoxelRaycast.cpp',59,88,[61,62,66,79,86])
  ]
}
await writeFile('scripts/stageSources.json',JSON.stringify(snapshot)+'\n')
await writeFile('src/stageSnippets.json',JSON.stringify(excerpts)+'\n')
