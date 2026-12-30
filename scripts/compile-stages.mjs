import {execFileSync} from 'node:child_process'
import {readFile, writeFile, mkdtemp, mkdir, rm} from 'node:fs/promises'
import {join, resolve} from 'node:path'
import {tmpdir} from 'node:os'
import {observe} from './stage-observe.mjs'

const snapshot=JSON.parse(await readFile('scripts/stageSources.json','utf8'))
const zig=(...args)=>process.env.ZIG
  ?execFileSync(process.env.ZIG,args,{stdio:'inherit'})
  :execFileSync('uv',['run','--with','ziglang==0.14.1','python','-m','ziglang',...args],{stdio:'inherit'})

async function compile(stage,files) {
  const dir=await mkdtemp(join(tmpdir(),'voxel-stage-'))
  try {
    for (const folder of ['Voxels','Assets','Rendering'])await mkdir(join(dir,folder))
    for(const [file,text] of Object.entries(files)){
      let code=observe(stage,file,text)
      if(file==='Voxels/WorldSettings.cpp'){
        // Keep validation + Sample, omit the native command-line and random-device code.
        code=code.slice(0,code.indexOf('    void ViewSettings::Validate'))+'}\n'
      }
      if(file==='Voxels/VoxelTerrain.cpp'){
        // Fill publishes into native VoxelWorld. The browser only needs GenerateChunk.
        code=code.slice(0,code.indexOf('    void VoxelTerrain::FillChunk'))+'}\n'
      }
      if(file==='Voxels/VoxelTerrain.cpp'||file==='Voxels/VoxelTerrain.h'){
        // A synchronous call owns its cache, so no reference counting or heap is needed.
        code=code.replaceAll('std::shared_ptr<const SurfaceTile>','std::optional<SurfaceTile>')
          .replace('std::make_shared<SurfaceTile>(Columns(c,w))','Columns(c,w)')
      }
      // Freestanding modules trap on invalid inputs instead of throwing across the ABI.
      code=code.replace(/throw std::invalid_argument\("[^"]*"\);/g,'__builtin_trap();')
      await writeFile(join(dir,file),code)
    }
    const edit=files['Voxels/GenerationQueue.cpp'].split('\n').find(l=>l.includes('for (auto& edit : job.edits)'))
    if(!edit)throw Error('Missing edit loop')
    await writeFile(join(dir,'edit.inc'),edit+'\n')
    // The adapter provides the read-only world and vector interfaces for Raycast.
    for(const file of ['VoxelWorld.h','SimpleMath.h'])await writeFile(join(dir,file),'#pragma once\n')
    const obj=join(dir,'stage.o')
    zig('c++','-target','wasm32-wasi','-std=c++20','-O3','-mbulk-memory','-fno-exceptions','-fno-rtti',
      '-DSTAGE='+stage,'-I',dir,'-I',join(dir,'Voxels'),'-c',resolve('scripts/stage-wasm.cpp'),'-o',obj)
    const api=['generate','layer','visible','slab','removeCell',...stage===6?['probe']:['watch','events','eventData'],
      ...stage===8?['trace','waterOrder','sortWater']:[]]
    zig('wasm-ld','--no-entry','--export-memory','-z','stack-size=262144','--strip-all',
        ...api.map(name=>'--export='+name),obj,'-o',join(dir,'stage.wasm'))
    const bytes=await readFile(join(dir,'stage.wasm'))
    new WebAssembly.Instance(new WebAssembly.Module(bytes))
    return bytes
  } finally {await rm(dir,{recursive:true,force:true})}
}
const modules=[]
for(const stage of [6,7,8]){
  const bytes=await compile(stage,snapshot.files)
  modules.push(['src/stage6.5.'+stage+'.wasm',bytes])
}
for(const [file,bytes] of modules){
  await writeFile(file,bytes)
  console.log(file,bytes.length,'bytes')
}
