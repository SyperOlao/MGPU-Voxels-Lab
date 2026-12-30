// Optional cross-check from an x64 Visual Studio developer prompt. Compile the
// original sources directly, without the browser adapter or its substitutions.
import {execFileSync} from 'node:child_process'
import {readFile,mkdtemp,writeFile,rm} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {tmpdir} from 'node:os'
import assert from 'node:assert/strict'

if(!process.argv[2])throw Error('Expected a Multi-GPU-Render-DX12 checkout')
const directX=process.argv[3]&&resolve(process.argv[3])
const dir=await mkdtemp(join(tmpdir(),'compare-stages-'))
try{
  await writeFile(join(dir,'reference.cpp'),`
#include "Voxels/VoxelTerrain.h"
#ifdef CHECK_RAYS
#include "Voxels/VoxelRaycast.h"
#endif
#include <fstream>
#include <string>
using namespace Voxels;
int main(int argc,char** argv){
    WorldSettings w{static_cast<unsigned>(std::stoul(argv[1])),VERSION,-64,79,std::stoi(argv[4]),10,28};
    int start=std::stoi(argv[2]), z=std::stoi(argv[3]);
    unsigned char data[144][64];
    VoxelWorld world({start,-4,ChunkIndex(z)},{start+3,4,ChunkIndex(z)});
    VoxelTerrain::Fill(world,w);
    for(int x=0;x<64;++x)for(int y=-64;y<80;++y)
        data[y+64][x]=static_cast<unsigned char>(world.GetBlock({start*16+x,y,z}));
    std::ofstream out("reference.bin",std::ios::binary);
    out.write(reinterpret_cast<const char*>(data),sizeof(data));
#ifdef CHECK_RAYS
    for(int x=start*16;x<start*16+64;++x)for(auto mode:{WaterPick::Surface,WaterPick::Through}){
        const auto hit=Raycast(world,{float(x),80.f,float(z)},{0,-1,0},{},&w,mode);
        const int result[]={hit?hit->block.y:-65,hit&&hit->placement?hit->placement->y:-65};
        out.write(reinterpret_cast<const char*>(result),sizeof(result));
    }
#endif
    return !out;
}`)
  for(const stage of [6,7,8]){
    const src=resolve(process.argv[2],'MGPU-Voxels','src')
    const files=['VoxelTerrain','VoxelChunk','VoxelWorld','WorldSettings']
    files.push('TerrainFeatures')
    const rays=stage===8&&directX
    if(rays)files.push('VoxelRaycast')
    execFileSync('cl.exe',['/nologo','/utf-8','/EHsc','/std:c++20','/O2','/I'+src,'/DVERSION='+(stage-3),
      ...rays?['/DCHECK_RAYS','/DNOMINMAX','/I'+directX]:[],
      'reference.cpp',...files.map(name=>join(src,'Voxels',name+'.cpp'))],
      {cwd:dir,stdio:'inherit'})
    const {instance}=await WebAssembly.instantiate(await readFile('src/stage6.5.'+stage+'.wasm'))
    const {memory,generate}=instance.exports
    const cases=[[17,3,80,7],[17,-3,35,7],[17,-2,-13,7],[17,-2,-2,7],[17,-2,0,7],
      [17,-2,8,7],[17,-4,32,7],[0,-4,32,-1],[3141592653,0,-12,16],[4294967295,-4,31,0]]
    for(const args of cases){
      execFileSync(join(dir,'reference.exe'),args.map(String),{cwd:dir})
      const expected=await readFile(join(dir,'reference.bin'))
      const [seed,x,z,sea]=args
      const cells=new Uint8Array(memory.buffer,generate(seed,stage-3,x,z,sea,7,4,20,4,0),144*64)
      assert.ok(expected.subarray(0,cells.length).equals(cells),'Voxel mismatch: '+[stage,...args])
      const offset=cells.length
      if(rays)for(let i=0;i<128;i++){
        const ptr=instance.exports.trace(x*16+Math.floor(i/2),z,i%2)
        const result=new Uint8Array(memory.buffer,ptr,8)
        assert.ok(expected.subarray(offset+i*8,offset+i*8+8).equals(result),'Ray mismatch: '+[stage,...args,i])
      }
    }
    console.log('stage6.5.'+stage+': '+cases.length*144*64+' cells'+
      (rays?', '+cases.length*128+' ray hits and placements':'')+' match the MSVC build')
  }
}finally{await rm(dir,{recursive:true,force:true})}
