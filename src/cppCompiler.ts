import {createClangCompiler,executeBrowserClangArtifact,parseRuntimeManifest,type BrowserClangCompiler} from '@wasm-idle/llvm-core/clang'
import manifest from '../node_modules/@live-codes/clang-wasm/assets/runtime-manifest.v1.json'

export type CompileResult =
  | {kind:'error',message:string,line?:number,detail?:string}
  | {kind:'result',values:number[],output:string}

export type WorkerUpdate = CompileResult | {kind:'compiling'|'running'}

const maxWasmMemoryBytes=16*1024*1024

export function loadCompiler(asset:(name:string)=>Promise<Response>){
  return createClangCompiler({
    // The host resolves manifest paths against an HTTP URL even for embedded files.
    // Only the four local assets supplied by the bundle can be read.
    runtimeBaseUrl:'https://clang.invalid/',
    manifest:parseRuntimeManifest(manifest),
    fetchImpl:input=>asset(new URL(input instanceof Request?input.url:input).pathname.slice(1)),
    maxAssetBytes:128*1024*1024,reuseRuntime:true
  })
}

export async function runCpp(compiler:BrowserClangCompiler,code:string,running:()=>void):Promise<CompileResult>{
  const build=await compiler.compile({
    code,language:'CPP',fileName:'main.cpp',maxWasmMemoryBytes,
    compileArgs:['-std=c++17','-fgnuc-version=4.2.1','-Werror=return-type','-ferror-limit','3']
  })
  if(!build.artifact){
    const first=build.diagnostics?.find(d=>d.severity==='error')
    const line=first?.fileName==='main.cpp'?first.lineNumber:undefined
    const detail=(build.stderr||build.stdout||'').replace(/\x1b\[[\d;]*m/g,'').trim().slice(0,2000)
    if(!line)return {kind:'error',detail,message:'Не удалось собрать программу. Проверь имя функции, её параметры и скобки.'}
    const error=first?.message??''
    const reason=error.includes("expected ';'")?'Пропущена точка с запятой':
      error.includes('undeclared identifier')?'Неизвестное имя переменной или функции':
      error.includes('return a value')?'Функция должна вернуть значение':
      error.includes("expected '}'")?'Нет закрывающей фигурной скобки':'Ошибка компиляции'
    return {kind:'error',line,detail,message:reason+' · строка '+line}
  }
  running()
  try{
    const {exitCode,stdout,stderr}=await executeBrowserClangArtifact(build.artifact,{maxWasmMemoryBytes,maxOutputBytes:8192})
    if(exitCode!==0)return {kind:'error',message:'Программа завершилась с кодом '+exitCode,detail:stderr}
    const values:number[]=[]
    // Test results use a separate stream so printf and cout stay available for debugging.
    const extra=stderr.replace(/\n@check ([^\n]+)\n/g,(_,value)=>{values.push(Number(value));return ''})
    return {kind:'result',values,output:(stdout+extra).trim()}
  }catch(error){
    const detail=String(error)
    return {kind:'error',message:detail.includes('output exceeded')?'Слишком много вывода. Лимит — 8 КБ.':
      'Ошибка выполнения. Проверь деление на ноль и обращения к памяти.',detail}
  }
}
