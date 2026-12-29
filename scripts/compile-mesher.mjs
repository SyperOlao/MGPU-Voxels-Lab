// Optional maintainer task. The web and offline builds use the checked-in Wasm.
import {readFile, writeFile, mkdtemp, rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join, resolve} from 'node:path'
import {execFileSync} from 'node:child_process'
import {createRequire} from 'node:module'

const {lines} = createRequire(import.meta.url)('../src/snippets.json')[1]
const source = (first, last, hooks = {}) => Array.from({length:last-first+1}, (_,i) => {
  const n = first+i
  return lines[n].replaceAll('std::','portable::') + (hooks[n] ? '\n' + hooks[n] : '')
}).join('\n')

// Hooks run just after the corresponding original source line. A frame copies
// the mutable mask before C++ continues. Keep geometry from preceding slices too.
const capture = (line, values = '0,0,0,0,0') =>
  'if (plane.NormalAxis == targetAxis && slice == targetSlice) frame('+line+', &mask[0][0], '+values+', result.Vertices.size()/4);'
const rect = 'u,v,width,height,faceKey'
const hooks = {
  197: capture(197),
  202: capture(202, 'u,v,1,1,faceKey'),
  207: capture(207, 'u,v,width,1,faceKey'),
  217: capture(217, rect),
  219: 'quad(plane.NormalAxis, slice, '+rect+', result.Vertices.last, result.Indices32.last);\n' + capture(219, rect),
  222: capture(222, rect),
  224: capture(224)
}
const dir = await mkdtemp(join(tmpdir(), 'voxel-mesher-'))
try {
  await writeFile(join(dir,'quad.inc'), source(13,65))
  await writeFile(join(dir,'greedy.inc'), source(165,228,hooks))
  await writeFile(join(dir,'culling.inc'), source(120,154,{
    131:'block(x,y,z,result.Vertices.size()/4);',
    148:'reportFace(x,y,z,face,static_cast<int>(type),result);'
  }))
  await writeFile(join(dir,'rows.inc'), source(66,116,{
    89:'if (rectangles.size() == selectedQuad) bits(89, rows);',
    95:'if (rectangles.size() == selectedQuad + 1) bits(95, rows);'
  }))
  // Capture the source masks for the group that emitted the requested rectangle.
  await writeFile(join(dir,'binary.inc'), source(229,299,{
    284:'const int start = rectangles.size();',
    285:'if (start <= selectedQuad && selectedQuad < rectangles.size()) { bits(266, layers[i].material[m]); bits(277, blocked); }',
    296:'{',
    297:'quad(r.plane->NormalAxis,r.slice,r.u,r.v,r.width,r.height,r.key,mesh.Vertices.last,mesh.Indices32.last); }'
  }))
  const zig = (...args) => execFileSync('uv', ['run','--with','ziglang==0.14.1','python','-m','ziglang',...args],{stdio:'inherit'})
  const obj = join(dir,'greedy.o')
  zig('c++','-target','wasm32-freestanding','-std=c++17','-Oz','-fno-exceptions','-fno-rtti',
    '-c','-I',dir,resolve('scripts/mesher-wasm.cpp'),'-o',obj)
  zig('wasm-ld','--no-entry','--export=input','--export=run','--export=culling','--export=binary','--export-memory','--allow-undefined',
    '--strip-all',obj,'-o',join(dir,'greedy.wasm'))
  const bytes = await readFile(join(dir,'greedy.wasm'))
  for (const {module,name} of WebAssembly.Module.imports(new WebAssembly.Module(bytes))) {
    if (module !== 'env' || !['frame','quad','block','bits'].includes(name)) throw new Error('Unexpected import: '+name)
  }
  await writeFile('src/greedy.wasm',bytes)
  console.log('src/greedy.wasm',bytes.length,'bytes')
} finally {
  await rm(dir,{recursive:true,force:true})
}
