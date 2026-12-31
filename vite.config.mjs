import {defineConfig} from 'vite'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {resolve} from 'node:path'
import zlib from 'node:zlib'
import {cppNotices} from './scripts/cppNotices.mjs'

// The publisher accepts an uncompressed tar of at most 32 MiB. Repack the
// two largest Wasm binaries before Vite hashes them. Older Node 22 releases,
// the dev server and Start.html use the original gzip assets.
export default defineConfig(async ({command})=>{
  if(command!=='build')return {
    // Discover the worker's dependencies before the first Run click so Vite
    // doesn't reload the exercise while it is compiling.
    optimizeDeps:{include:['@wasm-idle/llvm-core/clang','fzstd']},
    server:{watch:{ignored:['**/.vite-temp/**','**/Start.html']}}
  }
  const plugins=[{
    name:'cpp-notices',
    async generateBundle(){
      this.emitFile({type:'asset',fileName:'cpp-notices.txt',source:await cppNotices()})
    }
  }]
  if(!zlib.zstdCompressSync)return {plugins}
  const dir=resolve('.vite-temp/clang')
  await mkdir(dir,{recursive:true})
  const alias={}
  for(const name of ['clang','lld']){
    const source='node_modules/@live-codes/clang-wasm/assets/bin/'+name+'.wasm.gz'
    const target=resolve(dir,name+'.wasm.zst')
    const bytes=zlib.gunzipSync(await readFile(source))
    await writeFile(target,zlib.zstdCompressSync(bytes,{params:{[zlib.constants.ZSTD_c_compressionLevel]:8}}))
    alias['../'+source+'?url']=target.replaceAll('\\','/')+'?url'
  }
  return {plugins,resolve:{alias}}
})
