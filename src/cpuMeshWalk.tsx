import {useMemo,useState} from 'react'
import {ArrowRight,Box,Check,Cpu,HardDrive,Minus,Plus,RefreshCw,Save,Triangle} from 'lucide-react'
import {MapWalk,WalkLinks,type WalkPlayer} from './mapWalk'
import {BuildControls} from './worldWalk'
import {freeWorld,type WalkSaves} from './worldWalkModel'
import {faces,rectangles,triangles,withUnit} from './assembly'
import {MeshPreview,MeshWorldChoice,TriangleDetail} from './meshPreview'
import {buildCurrent,checkCpuMesh,cpuMeshLinks,cpuMeshMoments,cpuSample,editCpuMesh,reopenCpuMesh,
  saveCpuMesh,startCpuMesh,type CpuMeshReturn,type CpuMeshState} from './cpuMeshWalkModel'

type Props=WalkPlayer & WalkSaves & {
  resume:CpuMeshReturn|null,remember:(value:CpuMeshReturn)=>void
}
export function CpuMeshWalk({library,update,resume,remember,...player}:Props){
  const [state,setState]=useState(()=>resume?.state??startCpuMesh(freeWorld(library,library.last.seed)))
  const {world,draft,split,merge,triangle,ticket,revision,status,original,visit}=state
  const {seed,slot,save}=world
  const stored=save?.blocks??0
  // Reopening a slot builds fresh geometry even when the seed and tower match.
  const model=useMemo(()=>cpuSample(world.seed,draft.blocks),[world,draft.blocks])
  const built=useMemo(()=>ticket.blocks===draft.blocks?model:cpuSample(seed,ticket.blocks),[seed,model,ticket.blocks,draft.blocks])
  const moments=cpuMeshMoments(state,model)
  const change=(patch:Partial<CpuMeshState>)=>setState(s=>({...s,...patch}))
  const stop=()=>player.play(false)
  const queued=status==='queued',stale=status==='stale',current=ticket.revision===revision
  const advanceMerge=()=>change({merge:merge===0?1:2})
  const advanceTriangle=()=>change({triangle:triangle===0?1:2})
  const check=()=>setState(stale?buildCurrent(state):checkCpuMesh(state))
  const load=()=>setState(reopenCpuMesh(library,state))
  function playback({id}:typeof moments[number]){
    if(id==='faces')return {part:+split,ms:4400,manual:true,next:split?()=>change({split:false}):undefined}
    if(id==='merge')return {part:merge,ms:3900,manual:true,next:merge<2?advanceMerge:undefined}
    if(id==='triangles')return {part:triangle,ms:3700,manual:true,next:triangle<2?advanceTriangle:undefined}
    if(id==='check'&&visit==='away')return {part:3,ms:4500,manual:true,next:load}
    if(id==='check'&&!queued)return {part:stale?2:current?1:0,ms:4600,manual:true,next:check}
  }
  const view={sample:model,turned:draft.turned,rotate:stop}
  const build=<BuildControls draft={draft} modify={value=>setState(editCpuMesh(state,value))}/>
  return <MapWalk {...player} kind="mesh" number="09" title="Как процессор собирает меш из блоков?"
    moments={moments} initialIndex={resume?.index} playback={playback} onRestart={()=>setState(startCpuMesh(world))}
    onEnter={next=>{
      if(visit==='away')setState(reopenCpuMesh(library,state))
      else if(next.id!=='check'&&!current)setState(buildCurrent(state))
      if(original)change({original:false})
    }}
    related={({id},index)=><WalkLinks links={cpuMeshLinks[id]} remember={()=>{
      stop()
      remember({state,index,library})
    }}/>}>
    {({id},pick)=><div className="cm-visual" onClick={stop}>
      {id==='world'&&<MeshWorldChoice original={original} compare={original=>change({original})}
        library={library} world={world} choose={target=>{
        if(target.id!==world.id)setState(startCpuMesh(target))
      }} next={()=>{pick(1);setState(startCpuMesh(world))}}/>}
      {id==='faces'&&<>
        {build}
        <MeshPreview {...view} split={split} merge={0}/>
        <div className="cm-stats" role="status">
          <span>Всего <b>{model.all}</b></span>
          <span className="cm-red">Внутри <b>{model.hidden}</b></span>
          <span className="cm-green">Снаружи <b>{model.squares.length}</b></span>
        </div>
        <div className="cw-controls">
          <button className={split?'primary':'secondary'} onClick={()=>change({split:!split})}>
            <Box size={16}/>{split?'Убрать внутренние грани':'Раздвинуть блоки'}</button>
          {!split&&<button className="primary" onClick={()=>pick(2)}>К склейке<ArrowRight size={16}/></button>}
        </div>
      </>}
      {id==='merge'&&<>
        {build}
        <MeshPreview {...view} merge={merge} highlight/>
        <div className="cm-stats" role="status">
          {merge===0?withUnit(model.squares.length,'квадрат','квадрата','квадратов'):
            <><span>{faces(model.squares.length)}</span><ArrowRight size={16}/>
              <span className="cm-green">{rectangles(model.stages[merge].length)}</span></>}
        </div>
        <div className="cw-controls">
          {merge>0&&<button className="secondary" onClick={()=>change({merge:0})}>Квадраты</button>}
          <button className="primary" onClick={()=>merge===2?pick(3):advanceMerge()}>
            {['Объединить верх','Объединить всё','К треугольникам'][merge]}<ArrowRight size={16}/></button>
        </div>
      </>}
      {id==='triangles'&&<>
        <div className="ww-buttons" role="group" aria-label="Треугольники прямоугольника">
          {(['Первый','Второй','Оба'] as const).map((text,i)=><button key={text} aria-pressed={triangle===i}
            onClick={()=>change({triangle:i as 0|1|2})}>{text}</button>)}
        </div>
        <div className="cm-detail">
          <MeshPreview {...view} lines triangle={triangle}/>
          <TriangleDetail quad={model.top[0]} part={triangle}/>
        </div>
        <div className="cm-stats" role="status"><Triangle size={16}/>{rectangles(model.quads.length)}<ArrowRight size={16}/>
          <span className="cm-green">{triangles(model.indices/3)}</span>
        </div>
        <button className="primary" onClick={()=>triangle<2?advanceTriangle():pick(4)}>
          {['Второй треугольник','Показать оба','К проверке'][triangle]}<ArrowRight size={16}/>
        </button>
      </>}
      {id==='check'&&(visit==='away'?<>
        <div className="cw-file">
          <HardDrive size={46}/><b>Мир сохранён</b><code>world.vxl</code>
          <span>Seed {seed} · Слот {slot}</span><span>Блоков в башне · {stored}</span>
        </div>
        <button className="primary" onClick={load}><RefreshCw size={16}/>Открыть снова</button>
      </>:<>
        <div className="cm-pair">
          <div><b><Cpu/>Меш · v{ticket.revision}</b>
            <MeshPreview sample={built} turned={draft.turned} lines compare={model}/>
            <span>Башня · {ticket.blocks}<br/>{triangles(built.indices/3)}</span>
          </div>
          <div><b><Box/>Мир · v{revision}</b>
            <MeshPreview sample={model} turned={draft.turned} merge={0} compare={built}/>
            <span>Башня · {draft.blocks}<br/>Всего блоков · {model.solid}</span>
          </div>
        </div>
        <div className="cm-verdict" role="status" data-state={queued?'ok':current?'same':'changed'}>
          {queued?<><Check size={17}/>В очереди на загрузку</>:stale?'Старый меш отброшен':!current?'Версии различаются':
            visit==='back'?'Мир загружен · Меш собран заново':'Меш собран · Нужна проверка'}
        </div>
        <div className="cw-controls">
          {queued?<><button className="secondary" onClick={()=>pick(1)}>К блокам</button>
            <button className="primary" onClick={()=>{
              const {saved,away}=saveCpuMesh(library,state)
              update(saved)
              setState(away)
            }}><Save size={16}/>Сохранить и выйти</button></>:<>
            {current&&<button className="secondary" onClick={()=>{
              setState(editCpuMesh(state,{...draft,blocks:draft.blocks===5?4:draft.blocks+1},true))
            }}>{draft.blocks===5?<><Minus size={16}/>Снять блок</>:<><Plus size={16}/>Поставить блок</>}</button>}
            <button className="primary" onClick={check}>{stale?'Собрать заново':'Проверить версию'}<ArrowRight size={16}/></button>
          </>}
        </div>
      </>)}
    </div>}
  </MapWalk>
}
