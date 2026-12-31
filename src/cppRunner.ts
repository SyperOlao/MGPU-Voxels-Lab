import type {CompileResult,WorkerUpdate} from './cppCompiler'

type Phase='loading'|'compiling'|'running'
export type RunState=CompileResult|{kind:Phase}

function createWorker(){
  const inline=document.getElementById('cpp-worker')
  if(!inline)return new Worker(new URL('./cppWorker.ts',import.meta.url),{type:'module'})
  const url=URL.createObjectURL(new Blob([inline.textContent!],{type:'text/javascript'}))
  try{return new Worker(url)}finally{URL.revokeObjectURL(url)}
}

// One practice is mounted at a time. Keep Clang warm between nearby runs, but
// terminate the entire worker on cancel/timeout, including synchronous Wasm.
let worker:Worker|undefined
let idleTimer:number|undefined
function dispose(){
  worker?.terminate()
  worker=undefined
}

export function startCpp(program:string,update:(value:RunState)=>void){
  window.clearTimeout(idleTimer)
  let timer:number
  function cancel(){
    window.clearTimeout(timer)
    dispose()
  }
  function fail(message:string){
    cancel()
    update({kind:'error',message})
  }
  function phase(kind:Phase){
    window.clearTimeout(timer)
    update({kind})
    const timeout={loading:120000,compiling:30000,running:2500}[kind]
    timer=window.setTimeout(()=>fail({
      loading:'Загрузка Clang заняла больше двух минут. Повтори попытку или открой Start.html.',
      compiling:'Компиляция заняла больше 30 секунд. Проверь код и попробуй снова.',
      running:'Выполнение остановлено по времени. Проверь условие выхода из цикла.'
    }[kind]),timeout)
  }
  try{
    phase(worker?'compiling':'loading')
    worker??=createWorker()
    worker.onerror=()=>fail('Не удалось запустить среду C++. Обнови страницу и попробуй снова.')
    worker.onmessage=({data}:MessageEvent<WorkerUpdate>)=>{
      if(data.kind==='compiling'||data.kind==='running'){
        phase(data.kind)
        return
      }
      window.clearTimeout(timer)
      worker!.onmessage=null
      worker!.onerror=null
      idleTimer=window.setTimeout(dispose,120000)
      update(data)
    }
    worker.postMessage(program)
  }catch{
    fail('Браузер заблокировал запуск C++. Проверь доступность Web Workers и WebAssembly.')
    return null
  }
  return cancel
}
