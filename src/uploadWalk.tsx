import {useMemo,useState} from 'react'
import {ArrowRight,Box,Check,Cpu,Gpu,HardDrive,Hourglass,Layers,Minus,Plus,RefreshCw,Save,Send} from 'lucide-react'
import {MapWalk,WalkLinks,type WalkPlayer} from './mapWalk'
import {BuildControls} from './worldWalk'
import {freeWorld,type WalkSaves} from './worldWalkModel'
import {MeshPreview,MeshWorldChoice} from './meshPreview'
import {cpuSample} from './cpuMeshWalkModel'
import {gpuSample} from './gpuMeshModel'
import {triangles} from './assembly'
import {bytes,editDuringUpload,finishUpload,leaveUpload,prepareUpload,publishUpload,reopenUpload,
  sendUpload,startUpload,uploadCommands,uploadExample,uploadLinks,uploadMoments,
  type UploadExample,type UploadReturn,type UploadState} from './uploadWalkModel'
import './uploadWalk.css'

type Props=WalkPlayer & WalkSaves & {
  gpu:boolean,setGpu:(gpu:boolean)=>void,resume:UploadReturn|null,remember:(value:UploadReturn)=>void
}

function Payload({model:m,gpu}:{model:UploadExample,gpu:boolean}){
  const first=gpu?m.cells:m.vb,second=gpu?m.header:m.ib
  return <div className="uw-payload" role="status">
    <div><b>{gpu?'Материалы ячеек':'Готовая геометрия'}</b><strong>{bytes(first+second)}</strong></div>
    <div className="uw-bar" aria-hidden="true"><i style={{width:100*first/(first+second)+'%'}}/><i/></div>
    <div><span>{gpu?'Ячейки · 18³ × 1':'Вершины · '+m.cpu.vertices+' × 44'}</span><b>{bytes(first)}</b></div>
    <div><span>{gpu?'Заголовок':'Индексы · '+m.cpu.indices+' × 4'}</span><b>{bytes(second)}</b></div>
  </div>
}

function Transfer({s}:{s:UploadState}){
  const {phase,target}=s
  const recorded=phase==='record',inFlight=phase==='sent'
  return <div className="uw-transfer" data-phase={recorded?'record':inFlight?'sent':'done'}>
    <span><Cpu/>CPU</span>
    <div>
      <b>{recorded?'Список готов':inFlight?'В очереди':'GPU закончил'}</b>
      <div className="uw-track"><i/></div>
      <span>{recorded?'Ещё не отправлен':'Fence · '+(inFlight?target-1:target)+' из '+target}</span>
    </div>
    <span><Gpu/>GPU</span>
  </div>
}

function Versions({state:s,model,gpu,check}:{state:UploadState,model:UploadExample,gpu:boolean,check:boolean}){
  const {world,draft,active,batch,revision}=s
  const left=check?active:batch
  const sample=gpu?model.gpu:model.cpu
  const now=useMemo(()=>draft.blocks===batch.blocks?sample:cpuSample(world.seed,draft.blocks),
    [draft.blocks,batch.blocks,sample,world.seed])
  const prior=useMemo(()=>{
    if(!left||left.blocks===batch.blocks)return sample
    return gpu?gpuSample(world.seed,left.blocks,false,true):cpuSample(world.seed,left.blocks)
  },[left,batch.blocks,sample,gpu,world.seed])
  const input=gpu&&!check&&(s.phase==='record'||s.phase==='sent')
  return <div className="cm-pair uw-pair">
    <div>
      <b><Layers/>{check?'Для кадра':'Заявка'}{left?' · v'+left.revision:''}</b>
      {left?<MeshPreview sample={prior} merge={input?0:prior.stages.length-1} compare={now}
        lines={!input} turned={draft.turned}/>:<div className="uw-empty"><Hourglass/>Ждём первый меш</div>}
      <span>{left?input?'Блоков · '+(8+left.blocks):triangles(prior.quads.length*2):'Пока пусто'}</span>
    </div>
    <div>
      <b><Box/>Мир · v{revision}</b>
      <MeshPreview sample={now} turned={draft.turned} merge={0} compare={left?prior:undefined}/>
      <span>Блоков · {now.solid}</span>
    </div>
  </div>
}

export function UploadWalk({library,update,remember,resume,gpu,setGpu,...player}:Props){
  const [state,setState]=useState(()=>resume?.state??startUpload(freeWorld(library,library.last.seed)))
  const {world,draft,original,batch,part,revision,phase,target}=state
  const model=useMemo(()=>uploadExample(world.seed,batch.blocks),[world,batch.blocks])
  const moments=uploadMoments(state,gpu,model)
  const links=uploadLinks(gpu)
  const stop=()=>player.play(false)
  const change=(patch:Partial<UploadState>)=>setState(s=>({...s,...patch}))
  const advance=()=>change({part:part===0?1:2})
  const send=()=>setState(sendUpload)
  const finish=()=>setState(finishUpload)
  const publish=()=>setState(publishUpload)
  const sent=phase==='sent',done=phase==='done',published=phase==='published'
  const discarded=phase==='discarded',away=phase==='away',record=phase==='record'
  const mismatch=revision!==batch.revision
  const modelProps={sample:gpu?model.gpu:model.cpu,turned:draft.turned,rotate:stop}
  const controls=<div className="uw-mode">
    <span>Сборка меша</span>
    <div className="ww-buttons" role="group" aria-label="Сравнить режимы загрузки">
      <button aria-pressed={!gpu} onClick={()=>setGpu(false)}><Cpu size={16}/>CPU</button>
      <button aria-pressed={gpu} onClick={()=>setGpu(true)}><Gpu size={16}/>GPU</button>
    </div>
  </div>
  function playback({id}:typeof moments[number]){
    if(id==='record')return {part,ms:4200,manual:true,next:part<2?advance:undefined}
    if(id==='queue')return {part:record?0:sent?1:2,ms:5100,manual:true,next:record?send:sent?finish:undefined}
    if(id==='check'&&(sent||done))return {part:sent?0:1,ms:4700,manual:true,next:sent?finish:publish}
  }
  return <MapWalk {...player} kind="upload" number="10" title="Как меш попадает на видеокарту?"
    moments={moments} initialIndex={resume?.index} playback={playback} onRestart={()=>setState(startUpload(world))}
    onEnter={next=>setState(s=>{
      if(next.id==='world')return startUpload(s.world)
      const current=s.phase==='away'?reopenUpload(library,s):{...s,original:false}
      if(next.id==='check')return sendUpload(current)
      if((next.id==='payload'||next.id==='record')&&current.phase!=='record')return prepareUpload(current)
      return current
    })}
    related={({id},index)=><WalkLinks links={links[id]} remember={()=>{
      stop()
      remember({state,index,library})
    }}/>}>
    {({id},pick)=><div className="cm-visual uw-visual" onClick={stop}>
      {!away&&controls}
      {id==='world'&&<MeshWorldChoice original={original} compare={original=>change({original})}
        library={library} world={world} choose={target=>{
          if(target.id!==world.id)setState(startUpload(target))
        }} next={()=>pick(1)}/>}
      {id==='payload'&&<>
        {state.reopened&&<div className="cm-verdict" data-state="ok"><RefreshCw size={15}/>Мир открыт · Нужна новая загрузка</div>}
        <BuildControls label="Башня" draft={draft} modify={value=>setState(prepareUpload(state,value))}/>
        <MeshPreview {...modelProps} merge={gpu?0:2} lines={!gpu}/>
        <Payload model={model} gpu={gpu}/>
        <button className="primary" onClick={()=>pick(2)}>К командам<ArrowRight size={16}/></button>
      </>}
      {id==='record'&&<>
        <div className="uw-commands" role="group" aria-label="Подготовка списка">
          {uploadCommands(gpu).map((label,i)=><button key={i} aria-pressed={part===i}
            onClick={()=>change({part:i as UploadState['part']})}>
            <span>{i+1}</span>{label}
          </button>)}
        </div>
        <MeshPreview {...modelProps} merge={gpu?(part===0?0:1):2}
          highlight={part===0&&!gpu||part===1&&gpu} lines={!gpu&&part>0}/>
        <div className="cm-stats" role="status"><Layers size={16}/>
          {gpu?[bytes(model.gpuBytes),'Открытых граней · '+model.gpu.squares.length,
            'Прямоугольников · '+model.gpu.quads.length][part]:
            ['Непрозрачных граней · '+model.cpu.quads.length,bytes(model.cpuBytes),'Два буфера · '+bytes(model.cpuBytes)][part]}
        </div>
        <button className="primary" onClick={()=>part<2?advance():pick(3)}>
          {part<2?'Следующее действие':'К отправке'}<ArrowRight size={16}/>
        </button>
      </>}
      {id==='queue'&&<>
        <Transfer s={state}/>
        <Versions state={state} model={model} gpu={gpu} check={false}/>
        <div className="cm-verdict" data-state={mismatch?'changed':record||sent?'same':'ok'} role="status">
          {mismatch?'Мир изменился · Заявка осталась прежней':
            record?'К отправке · '+bytes(gpu?model.gpuBytes:model.cpuBytes):
            sent?'Ждём отметку '+target:'Отметка '+target+' достигнута'}</div>
        <div className="cw-controls">
          {sent&&!mismatch&&<button className="secondary" onClick={()=>setState(editDuringUpload)}>
            {draft.blocks===5?<><Minus size={16}/>Снять блок</>:<><Plus size={16}/>Поставить блок</>}
          </button>}
          <button className="primary" onClick={()=>record?send():sent?finish():pick(4)}>
            {record?<><Send size={16}/>Отправить команды</>:sent?'Завершить работу GPU':<>К проверке<ArrowRight size={16}/></>}
          </button>
        </div>
      </>}
      {id==='check'&&(away?<>
        <div className="cw-file">
          <HardDrive size={44}/><b>Мир сохранён</b><code>world.vxl</code>
          <span>Seed {world.seed} · Слот {world.slot}</span><span>Блоков в башне · {world.save?.blocks}</span>
        </div>
        <button className="primary" onClick={()=>pick(1)}><RefreshCw size={16}/>Открыть снова</button>
      </>:<>
        <div className="uw-checks">
          <span data-ok={!sent}>{!sent?<Check/>:<Hourglass/>}Fence · {sent?target-1:target} / {target}</span>
          <span data-ok={!mismatch&&!sent}>Версии · {batch.revision} {mismatch?'≠':'='} {revision}</span>
        </div>
        <Versions state={state} model={model} gpu={gpu} check/>
        <div className="cm-verdict" role="status" data-state={discarded?'changed':published?'ok':'same'}>
          {sent?'Загрузка ещё идёт':done?'GPU закончил · Нужна сверка':discarded?'Устаревший меш отброшен':
            'Меш принят · '+triangles(gpu?model.gpu.triangles:model.cpu.indices/3)}
        </div>
        <div className="cw-controls">
          {published?<><button className="secondary" onClick={()=>{
            pick(1)
            setState(prepareUpload(state,{...draft,blocks:draft.blocks===5?4:draft.blocks+1}))
          }}>Изменить башню</button>
            <button className="primary" onClick={()=>{
              const {saved,away}=leaveUpload(library,state)
              update(saved)
              setState(away)
            }}><Save size={16}/>Сохранить и выйти</button></>:
            discarded?<button className="primary" onClick={()=>{pick(3);setState(prepareUpload(state))}}>
              <RefreshCw size={16}/>Подготовить новую загрузку</button>:
              <button className="primary" onClick={sent?finish:publish}>
                {sent?'Завершить работу GPU':'Проверить версию'}<ArrowRight size={16}/>
              </button>}
        </div>
      </>)}
    </div>}
  </MapWalk>
}
