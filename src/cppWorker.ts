import clang from '../node_modules/@live-codes/clang-wasm/assets/bin/clang.wasm.gz?url'
import lld from '../node_modules/@live-codes/clang-wasm/assets/bin/lld.wasm.gz?url'
import memfs from '../node_modules/@live-codes/clang-wasm/assets/bin/memfs.wasm.gz?url'
import sysroot from '../node_modules/@live-codes/clang-wasm/assets/bin/sysroot.tar.gz?url'
import {decompress} from 'fzstd'
import {loadCompiler,runCpp,type WorkerUpdate} from './cppCompiler'

const assets:Record<string,string>={
  'bin/clang.wasm.gz':clang,'bin/lld.wasm.gz':lld,
  'bin/memfs.wasm.gz':memfs,'bin/sysroot.tar.gz':sysroot
}
const send=(event:WorkerUpdate)=>self.postMessage(event)
let compiler:Awaited<ReturnType<typeof loadCompiler>>|undefined
self.onmessage=async({data}:MessageEvent<string>)=>{
  try{
    compiler??=await loadCompiler(async name=>{
      if(!Object.hasOwn(assets,name))throw Error(name)
      const response=await fetch(assets[name],{redirect:'error',credentials:'omit'})
      if(!response.ok)throw Error(name+' · '+response.status)
      // The in-memory host requests manifest names, independent of Vite's hashed URLs.
      if(assets[name].endsWith('.zst')){
        const bytes=decompress(new Uint8Array(await response.arrayBuffer()))
        // fzstd may return a view with a non-zero byteOffset.
        return new Response(bytes as Uint8Array<ArrayBuffer>)
      }
      return new Response(response.body,{headers:response.headers})
    })
    send({kind:'compiling'})
    send(await runCpp(compiler,data,()=>send({kind:'running'})))
  }catch(error){
    send({kind:'error',message:compiler?'Ошибка компилятора. Попробуй ещё раз.':
      'Не удалось загрузить Clang. Проверь доступ к файлам сайта или открой Start.html.',detail:String(error).slice(0,500)})
    compiler=undefined
  }
}
