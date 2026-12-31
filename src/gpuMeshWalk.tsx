import {useMemo,useState} from 'react'
import {ArrowRight,Box,Cpu,Gpu,HardDrive,RefreshCw,Save,Triangle} from 'lucide-react'
import {MapWalk,WalkLinks,type WalkPlayer} from './mapWalk'
import {BuildControls} from './worldWalk'
import {freeWorld,type WalkSaves} from './worldWalkModel'
import {faces,rectangles,triangles,withUnit} from './assembly'
import {MeshPreview,MeshWorldChoice,TriangleDetail} from './meshPreview'
import {directions,gpuSample,type GpuSample} from './gpuMeshModel'
import {gpuMeshLinks,gpuMeshMoments,reopenGpuMesh,saveGpuMesh,startGpuMesh,
  type GpuMeshReturn,type GpuMeshState} from './gpuMeshWalkModel'
import './gpuMeshWalk.css'

type Props=WalkPlayer & WalkSaves & {
  resume:GpuMeshReturn|null,remember:(value:GpuMeshReturn)=>void
}

function FrontRow({sample,bits}:{sample:GpuSample,bits?:boolean}){
  const front=bits?sample.front:sample.frontSquares
  const cells=[0,1,2,3].map(x=>front.some(r=>r.u<=x&&x<r.u+r.w))
  return <div className="gm-front">
    <b>Передний ряд</b>
    <div role="img" aria-label={'Передние грани слева направо · '+cells.map(v=>v?'открыта':'скрыта').join(', ')}>
      {cells.map((open,i)=><span key={i} style={{gridColumn:i+1}} data-open={open}>{bits?Number(open):open?'✓':'×'}</span>)}
      {front.map(({u,w})=><i key={u+'-'+w} style={{gridColumn:(u+1)+' / span '+w}}/>)}
    </div>
    <strong>{bits?rectangles(front.length):faces(front.length)}</strong>
  </div>
}

export function GpuMeshWalk({library,update,resume,remember,...player}:Props){
  const [state,setState]=useState(()=>resume?.state??startGpuMesh(freeWorld(library,library.last.seed)))
  const {world,draft,original,cover,direction,merge,part,visit}=state
  const {seed,slot,save}=world
  const model=useMemo(()=>gpuSample(world.seed,draft.blocks,cover,!!merge),[world,draft.blocks,cover,merge])
  const moments=gpuMeshMoments(state,model)
  const change=(patch:Partial<GpuMeshState>)=>setState(s=>({...s,...patch}))
  const stop=()=>player.play(false)
  const load=()=>setState(reopenGpuMesh(library,state))
  const advance=()=>change({part:part===0?1:part===1?2:3,visit:'live'})
  function playback({id}:typeof moments[number]){
    if(id==='build')return {part:direction,ms:5800,manual:true,next:direction===3?()=>change({direction:5}):undefined}
    if(id==='merge')return {part:merge===null?0:1,ms:5300,manual:true,next:merge===null?()=>change({merge:true}):undefined}
    if(id==='finish'&&visit==='away')return {part:4,ms:4800,manual:true,next:load}
    if(id==='finish'&&part<3)return {part,ms:4600,manual:true,next:advance}
  }
  const view={sample:model,turned:draft.turned,neighbor:model.neighbor,rotate:stop}
  const build=<BuildControls label="Башня" draft={draft} modify={draft=>change({draft,visit:'live'})}/>
  const neighborButton=<button className="secondary" aria-pressed={cover}
    onClick={()=>change({cover:!cover,visit:'live'})}>
    <Box size={16}/>{cover?'Убрать камень':'Поставить камень'}</button>
  return <MapWalk {...player} kind="mesh" number="09" title="Как видеокарта собирает меш из блоков?"
    moments={moments} initialIndex={resume?.index} playback={playback} onRestart={()=>setState(startGpuMesh(world))}
    onEnter={(next,previous)=>{
      if(visit==='away')load()
      if(next.id==='finish'&&merge===null)change({merge:previous.id!=='merge'})
      if(original)change({original:false})
    }}
    related={({id},index)=><WalkLinks links={gpuMeshLinks[id]} remember={()=>{
      stop()
      remember({state,index,library})
    }}/>}>
    {({id},pick)=><div className="cm-visual gm-visual" onClick={stop}>
      {id==='world'&&<MeshWorldChoice original={original} compare={original=>change({original})}
        library={library} world={world} choose={target=>{
          if(target.id!==world.id)setState(startGpuMesh(target))
        }} next={()=>{pick(1);setState(startGpuMesh(world))}}/>}
      {id==='neighbors'&&<>
        <div className="gm-input"><span><Cpu/>Чанк 16³</span><ArrowRight/><span><Gpu/>С соседями 18³</span></div>
        <MeshPreview {...view} turned={false} rotate={undefined} direction={5} merge={0}/>
        <FrontRow sample={model}/>
        <div className="cw-controls">
          {neighborButton}
          <button className="primary" onClick={()=>pick(2)}>К потокам<ArrowRight size={16}/></button>
        </div>
      </>}
      {id==='build'&&<>
        <div className="gm-input"><span><Gpu/>96 групп</span>×<span>256 потоков</span></div>
        <MeshPreview {...view} direction={direction} rotate={undefined} merge={0}/>
        <div className="gm-faces" role="group" aria-label="Открытые грани по направлениям">
          {directions.map((label,i)=><button key={i} aria-pressed={direction===i} onClick={()=>change({direction:i})}>
            {label}<b>{model.counts[i]}</b></button>)}
        </div>
        {direction===5&&<div className="gm-thread">
          <span>Вторая ячейка ряда</span><ArrowRight size={15}/>
          <b>{cover?'Камень · 0':'Воздух · 1'}</b>
        </div>}
        <div className="cw-controls"><b role="status">{model.solid*6} − {model.hidden} = {faces(model.squares.length)}</b>
          <button className="primary" onClick={()=>pick(3)}>К склейке<ArrowRight size={16}/></button>
        </div>
      </>}
      {id==='merge'&&<>
        {build}
        <MeshPreview {...view} merge={1} highlight/>
        <FrontRow sample={model} bits/>
        <div className="ww-buttons" role="group" aria-label="Как обрабатывать грани">
          <button aria-pressed={!merge} onClick={()=>change({merge:false,visit:'live'})}>По одной</button>
          <button aria-pressed={!!merge} onClick={()=>change({merge:true,visit:'live'})}>Склеить</button>
        </div>
        <div className="cm-stats" role="status"><span>{faces(model.squares.length)}</span><ArrowRight size={16}/>
          <span className="cm-green">{rectangles(model.quads.length)}</span></div>
        <div className="cw-controls">
          {neighborButton}
          <button className="primary" onClick={()=>pick(4)}>К рисованию<ArrowRight size={16}/></button>
        </div>
      </>}
      {id==='finish'&&(visit==='away'?<>
        <div className="cw-file">
          <HardDrive size={46}/><b>Мир сохранён</b><code>world.vxl</code>
          <span>Seed {seed} · Слот {slot}</span><span>Блоков в башне · {save?.blocks}</span>
        </div>
        <button className="primary" onClick={load}><RefreshCw size={16}/>Открыть снова</button>
      </>:<>
        <div className="ww-buttons" role="group" aria-label="От команды до треугольников">
          {(['Команда','Первый','Второй','Оба'] as const).map((text,i)=><button key={text} aria-pressed={part===i}
            onClick={()=>change({part:i as GpuMeshState['part'],visit:'live'})}>{text}</button>)}
        </div>
        <div className="cm-detail">
          <MeshPreview {...view} merge={1} lines={part>0} triangle={part-1}/>
          {part>0?<TriangleDetail quad={model.top[0]} part={part-1}/>:<div className="gm-draw">
            <b><Gpu size={16}/>Finish</b>
            <span>{rectangles(model.words.length)}</span>
            <span>{withUnit(model.words.length*4,'байт','байта','байтов')} в списке</span>
            <code>6 × {model.draw[1]}</code>
            <span>Вершин для рисования · {model.draw[0]*model.draw[1]}</span>
          </div>}
        </div>
        {visit==='back'&&<div className="cm-verdict" role="status" data-state="ok">Мир загружен · Меш собран заново</div>}
        <div className="cm-stats" role="status"><Triangle size={16}/>{rectangles(model.quads.length)}<ArrowRight size={16}/>
          <span className="cm-green">{triangles(model.triangles)}</span>
        </div>
        {part<3?<button className="primary" onClick={advance}>
          {['Первый треугольник','Второй треугольник','Показать оба'][part]}<ArrowRight size={16}/>
        </button>:<div className="cw-controls">
          <button className="secondary" onClick={()=>pick(3)}>Изменить башню</button>
          <button className="primary" onClick={()=>{
            const {saved,away}=saveGpuMesh(library,state)
            update(saved)
            setState(away)
          }}><Save size={16}/>Сохранить и выйти</button>
        </div>}
      </>)}
    </div>}
  </MapWalk>
}
