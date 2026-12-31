import {readFile} from 'node:fs/promises'

// Include the original modification notice for the bundled memfs binary.
export async function cppNotices(){
  const files=[
    ...['commands','lang-cpp','language','state','streamparser','theme-one-dark','view'].map(name=>'@codemirror/'+name+'/LICENSE'),
    ...['common','cpp','highlight','lr'].map(name=>'@lezer/'+name+'/LICENSE'),
    '@marijn/find-cluster-break/LICENSE','crelt/LICENSE','w3c-keyname/LICENSE','style-mod/LICENSE',
    '@live-codes/clang-wasm/LICENSE','@live-codes/clang-wasm/THIRD-PARTY-NOTICES.md',
    '@wasm-idle/core/LICENSE.txt','@wasm-idle/llvm-core/LICENSE.txt',
    '@wasm-idle/llvm-core/LICENSE.llvm.txt','@wasm-idle/llvm-core/LICENSE.emscripten.txt',
    '@bjorn3/browser_wasi_shim/LICENSE-MIT','fflate/LICENSE','fzstd/LICENSE'
  ]
  const sections=new Map()
  for(const file of files){
    const text=(await readFile('node_modules/'+file,'utf8')).trim()
    if(!sections.has(text))sections.set(text,[])
    sections.get(text).push(file)
  }
  return [...sections].map(([text,names])=>names.join('\n')+'\n\n'+text).join('\n\n')
}
