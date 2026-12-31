import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {build} from 'esbuild'

const {outputFiles}=await build({
  stdin:{contents:`
    export * from './src/cppPractice'
    export * from './src/cppCompiler'
    export * from './src/codeHighlight'
    export * from './src/renderPractice'
    export {cpuChapters,cpuChapterFor} from './src/cpuCourseModel'
    export {cpuLabs} from './src/cpuPaths'
    export {singleChapters,singleChapterFor} from './src/singleCourseModel'
    export {chapters as dualChapters,chapterFor} from './src/dualCourseModel'
    export {effects} from './src/effectModel'
  `,resolveDir:process.cwd()},
  bundle:true,platform:'node',format:'esm',write:false
})
const {exercises,loadCompiler,runCpp,sourceFor,testProgram,matches,formatValue,highlightSource,sourceLanguage,
  cpuChapters,cpuChapterFor,cpuLabs,cpuPractice,singleChapters,singleChapterFor,singlePractice,dualChapters,chapterFor,dualPractice,effects}=
  await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'))

// Keep the exact text and line numbers when highlighting excerpts.
const snippet='if (msg.message == WM_QUIT) break;\n    float dt = timer.TickSeconds();  // 3.0f\n\n/* while\n   Draw(); */\nLog("//", 2);'
function stylesFor(code,language){
  const lines=highlightSource(code,language)
  assert.deepEqual(lines.map(line=>line.map(t=>typeof t==='string'?t:t.props.children).join('')),code.split('\n'))
  return new Map(lines.flat().filter(t=>typeof t!=='string').map(t=>[t.props.children,t.props.className]))
}
const styles=stylesFor(snippet,'C++')
for(const [text,kind] of Object.entries({if:'keyword',WM_QUIT:'constant',float:'type',TickSeconds:'call',
  '// 3.0f':'comment','   Draw(); */':'comment','"//"':'string','2':'number'})){
  assert.equal(styles.get(text),'cpp-'+kind,text)
}
const shader=`#include "common.hlsli"
Texture2D tile : register(t0, space1);
cbuffer Params : register(b0) { row_major float4x4 mvp; };
/* return
   float4 */

float4 PS(float2 uv : TEXCOORD) : SV_Target0 {
    return tile.Sample(samp, uv) * 1.5e-2f; // float3
}`
const embedded=stylesFor('const char shader[] = R"(\n'+shader+'\n)";\nint count = 0;','C++')
assert.equal(embedded.get('int'),'cpp-type')
assert.equal(stylesFor('const char text[] = R"(float4)";','C++').get('R"(float4)"'),'cpp-string')
for(const tokens of [stylesFor(shader,'HLSL'),embedded]){
  for(const [text,kind] of Object.entries({'#include':'keyword','"common.hlsli"':'string',Texture2D:'type',register:'keyword',
    t0:'constant',space1:'constant',cbuffer:'keyword',float4x4:'type',float4:'type',PS:'call',TEXCOORD:'constant',
    SV_Target0:'constant',Sample:'call','1.5e-2f':'number','   float4 */':'comment','// float3':'comment'})){
    assert.equal(tokens.get(text),'hlsl-'+kind,text)
  }
}

const compute=stylesFor('RWStructuredBuffer<uint> dst : register(u0);\n[numthreads(8, 8, 1)]\nvoid CS(uint3 id : SV_DispatchThreadID) { dst[id.x] = 0xffu; }','HLSL')
assert.equal(compute.get('numthreads'),'hlsl-keyword')
assert.equal(compute.get('RWStructuredBuffer'),'hlsl-type')
assert.equal(compute.get('SV_DispatchThreadID'),'hlsl-constant')
assert.equal(compute.get('0xffu'),'hlsl-number')

for(const file of ['CMakeLists.txt','src/CMakeLists.txt','cmake/FindEngine.cmake'])assert.equal(sourceLanguage(file),'CMake')
assert.equal(sourceLanguage('src/CMakeHelper.cpp'),'C++')
assert.equal(sourceLanguage('Shaders/Common.hlsli'),'HLSL')
const cmake=stylesFor([
  'cmake_minimum_required(VERSION 3.26)',
  'IF (NOT WIN32 OR NOT CMAKE_SIZEOF_VOID_P EQUAL 8)',
  '  message(FATAL_ERROR "x64 # required") # stop',
  'endif()',
  'add_library(VoxelGeometry STATIC src/Voxels/WorldSave.cpp)',
  'set(path "$ENV{ROOT}/${dir_${mode}}/$<IF:$<CONFIG:Debug>,d,r>")',
  '#[=[ skip', 'set(foo ON) ]=]',
  'set(raw [[${literal} # text]])'
].join('\n'),'CMake')
for(const [text,kind] of Object.entries({cmake_minimum_required:'call',VERSION:'keyword','3.26':'number',
  IF:'keyword',NOT:'keyword',WIN32:'constant','"x64 # required"':'string','# stop':'comment',
  add_library:'call',VoxelGeometry:'type',STATIC:'keyword','src/Voxels/WorldSave.cpp':'string',
  '$ENV{ROOT}':'type','${dir_${mode}}':'type','$<IF:$<CONFIG:Debug>,d,r>':'constant',
  'set(foo ON) ]=]':'comment','[[${literal} # text]]':'string'})){
  assert.equal(cmake.get(text),'cmake-'+kind,text)
}

const cli=stylesFor([
  'cmake --build cmake-build-debug --target MGPU-Voxels --config Debug',
  'cl /EHsc /std:c++17 /utf-8 FirstFrame.cpp user32.lib dxgi.lib d3d12.lib',
  'FirstFrame.exe',
  'MGPU-Voxels.exe --gpu --seed 17 && ctest -C Release -R "^VoxelWorld$" --output-on-failure',
  'cd "C:\\Program Files\\Test" # build',
  '',
  'echo %LOCALAPPDATA% | find "Data"'
].join('\n'),'Console')
for(const [text,kind] of Object.entries({cmake:'command','--build':'option',Debug:'argument',cl:'command',
  '/EHsc':'option','/std':'option','c++17':'argument','/utf-8':'option','FirstFrame.cpp':'string','dxgi.lib':'string',
  'FirstFrame.exe':'command','MGPU-Voxels.exe':'command','--gpu':'option',17:'number','&&':'operator',
  ctest:'command','-C':'option','"^VoxelWorld$"':'string','"C:\\Program Files\\Test"':'string','# build':'comment',
  '%LOCALAPPDATA%':'variable',find:'command'})){
  assert.equal(cli.get(text),'console-'+kind,text)
}

// Each chapter and nested lab must have a unique draft and a working index link.
const all=new Map(Object.entries(exercises))
for(const [chapters,resolve,practice] of [
  [cpuChapters,cpuChapterFor,cpuPractice],
  [singleChapters,singleChapterFor,singlePractice],
  [dualChapters,chapterFor,dualPractice]
]){
  const {tasks}=practice(chapters[0])
  const paths=[]
  for(const chapter of chapters){
    const {id,path}=chapter
    const slugs=chapters===cpuChapters?cpuLabs[id]?.map(item=>item[0]):
      id==='effects'?effects.map(e=>e.id):undefined
    const fallback=id==='effects'&&chapters===dualChapters?'ssr':slugs?.[0]
    assert.equal(practice(chapter).id,fallback?path+'/'+fallback:path)
    assert.equal(practice(chapter,'unknown').id,practice(chapter).id)
    paths.push(...(slugs?slugs.map(slug=>path+'/'+slug):[path]))
  }
  assert.deepEqual(tasks.map(t=>t.href),paths.map(path=>'#'+path))
  for(const {id,href,exercise} of tasks){
    const path=href.slice(1)
    assert.equal(practice(resolve(path),path.split('/')[2]).id,id)
    assert.ok(!all.has(id),'Duplicate draft '+id)
    assert.ok(exercise?.tests.length>=3&&exercise.hint&&exercise.task,id)
    all.set(id,exercise)
  }
}
assert.equal(new Set(all.values()).size,all.size)

// Use the same compiler, headers and WASI execution limits as the browser.
const compiler=await loadCompiler(async name=>new Response(await readFile('node_modules/@live-codes/clang-wasm/assets/'+name)))
const run=code=>runCpp(compiler,code,()=>{})
let total=0
for(const [id,exercise] of all){
  const {tests,solution}=exercise
  total+=tests.length
  for(const solved of [false,true]){
    const source=sourceFor(exercise,solved?solution:exercise.start)
    const result=await run(testProgram(exercise,source))
    assert.equal(result.kind,'result',id+' '+JSON.stringify(result))
    assert.equal(result.values.length,tests.length,id)
    const correct=tests.every(([, ,expected],i)=>matches(result.values[i],expected))
    assert.equal(correct,solved,id+' '+JSON.stringify(result))
    if(solved)tests.forEach(([, ,expected],i)=>assert.equal(formatValue(exercise,result.values[i]),formatValue(exercise,expected)))
  }
}
const err=await run(testProgram(exercises.loop,'double Distance(double speed, int dtMs) {\n  return unknown;\n}'))
assert.equal(err.kind,'error')
assert.equal(err.line,2)
assert.match(err.detail,/unknown/)
const alt=await run(testProgram(exercises.simulation,
  '#include <cstdio>\nint Remainder(int a,int b){ printf("test "); return (a+b)%20; }'))
assert.deepEqual(alt.values,[16,0,5,0])
assert.equal(alt.output,'test test test test')
assert.equal((await run('#include <cstdio>\nint main(){for(int i=0;i<10000;++i) puts("test");}')).kind,'error')
console.log('C++17 · '+all.size+' exercises · '+total+' checks · diagnostics and output limits OK')
