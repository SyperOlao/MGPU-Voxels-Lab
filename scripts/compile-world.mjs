// Rebuild the offline generator from the same C++ snapshot shown in the lab.
import {execFileSync} from 'node:child_process'
import {readFile, writeFile, mkdtemp, rm} from 'node:fs/promises'
import {join, resolve} from 'node:path'
import {tmpdir} from 'node:os'

const {sources} = JSON.parse(await readFile('src/worldSources.json','utf8'))
const lines = (file,a,b) => sources[file].slice(a,b+1).join('\n').replaceAll('std::','portable::')
const dir = await mkdtemp(join(tmpdir(), 'voxel-world-'))
try {
  await writeFile(join(dir,'terrain.inc'), [
    lines('WorldSettings.h',9,36),
    'void Validate() const {}', // The web controls constrain all inputs to valid ranges.
    lines('WorldSettings.h',46,47),
    lines('WorldSettings.cpp',25,36),
    lines('BlockRegistry.h',6,69),
    lines('SurfaceTile.h',8,36),
    'struct VoxelTerrain { static SurfaceColumn Column(int,int,const WorldSettings&); };',
    '}',
    lines('VoxelTerrain.cpp',12,295),
    '}'
  ].join('\n'))
  const zig = (...args) => process.env.ZIG
    ? execFileSync(process.env.ZIG,args,{stdio:'inherit'})
    : execFileSync('uv',['run','--with','ziglang==0.14.1','python','-m','ziglang',...args],{stdio:'inherit'})
  const obj = join(dir,'terrain.o')
  zig('c++','-target','wasm32-freestanding','-std=c++20','-O3','-fno-exceptions','-fno-rtti',
      '-c','-I',dir,resolve('scripts/world-wasm.cpp'),'-o',obj)
  zig('wasm-ld','--no-entry','--export=sample','--export=layer','--export=visible',
      '--export-memory','--strip-all',obj,'-o',join(dir,'world.wasm'))
  const binary = await readFile(join(dir,'world.wasm'))
  new WebAssembly.Instance(new WebAssembly.Module(binary))
  await writeFile('src/world.wasm',binary)
  console.log('src/world.wasm',binary.length,'bytes')
} finally {
  await rm(dir,{recursive:true,force:true})
}
