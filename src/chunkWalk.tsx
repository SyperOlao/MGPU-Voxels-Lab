import {useState} from 'react'
import {ArrowLeft,ArrowRight,Box,Check,HardDrive,Layers,
  Mountain,RefreshCw,Save} from 'lucide-react'
import {MapWalk,WalkLinks,type WalkPlayer} from './mapWalk'
import {BuildControls,WorldChoice} from './worldWalk'
import {freeWorld,type OpenWorld,type WalkSaves} from './worldWalkModel'
import {ChunkPreview,ChunkWindow} from './chunkPreview'
import {chunkLayers,chunkLinks,chunkMoments,chunkSide,loadChunk,saveChunk,startChunks,
  type ChunkReturn,type ChunkState} from './chunkWalkModel'
import './chunkWalk.css'

type Props=WalkPlayer & WalkSaves & {
  resume:ChunkReturn|null,remember:(value:ChunkReturn)=>void
}

export function ChunkWalk({library,update,resume,remember,...player}:Props){
  const [state,setState]=useState(()=>resume?.state??startChunks(freeWorld(library,library.last.seed)))
  const {world,layers,moved,phase,late,draft,visit}=state
  const {seed,slot,save}=world
  const blocks=save?.blocks??0
  const change=(patch:Partial<ChunkState>)=>setState(s=>({...s,...patch}))
  const moments=chunkMoments(state)
  function choose(target:OpenWorld){
    player.play(false)
    if(target.id!==world.id)setState(startChunks(target))
  }
  function leave(){
    const {saved,away}=saveChunk(library,state)
    update(saved)
    setState(away)
  }
  function playback({id}:typeof moments[number]){
    if(id==='window')return {part:+moved,ms:4100,next:!moved?()=>change({moved:true}):undefined}
    if(id==='build'){
      const next=late?()=>change({phase:0,late:false}):phase<2?()=>change({phase:phase+1}):undefined
      return {part:late?3:phase,ms:4300,manual:true,next}
    }
    if(id==='return'&&visit==='away')return {part:1,ms:4000,manual:true,next:()=>setState(loadChunk(library,state))}
  }
  return <MapWalk {...player} kind="chunks" number="07" title="Как игра собирает мир из чанков?"
    moments={moments} initialIndex={resume?.index} playback={playback} onRestart={()=>setState(startChunks(world))}
    related={({id},index)=><WalkLinks links={chunkLinks[id]} remember={()=>{
      player.play(false)
      remember({state,index,library})
    }}/>}>
    {({id},pick)=><div className="cw-visual" onClick={()=>player.play(false)}>
      {id==='size'&&<>
        <div className="cw-meta"><Box size={17}/>16 × 16 × 16 <span>4 096 ячеек</span></div>
        <ChunkPreview seed={seed} blocks={blocks} layers={layers} turned={save?.turned}/>
        <label className="cw-range">Слои
          <input type="range" min={1} max={chunkSide} value={layers} aria-label="Число видимых слоёв"
            aria-valuetext={layers+' из 16'} onChange={e=>{player.play(false);change({layers:+e.target.value})}}/>
          <b>{layers} из 16</b>
        </label>
      </>}
      {id==='world'&&<WorldChoice world={world} library={library} choose={choose} next={()=>pick(2)}>
        <ChunkPreview seed={seed} blocks={blocks} turned={save?.turned}/>
        <div className="cw-meta">Слот {slot}<span>Правок · {blocks}</span></div>
      </WorldChoice>}
      {id==='window'&&<>
        <div className="cw-meta" role="status">{moved?'Остались · 6':'В рамке · 9'}<span>{moved?'Вошли · 3':'Один этаж'}</span></div>
        <ChunkWindow seed={seed} moved={moved}/>
        <div className="cw-controls">
          <button className="secondary" onClick={()=>change({moved:!moved})}>
            {moved?<><ArrowLeft size={16}/>Вернуться</>:<>Шаг вправо<ArrowRight size={16}/></>}
          </button>
          <button className="primary" onClick={()=>pick(3)}><Layers size={16}/>Собрать чанк</button>
        </div>
      </>}
      {id==='build'&&<>
        <div className="ww-buttons" role="group" aria-label="Этапы сборки чанка">
          {chunkLayers.map((label,i)=><button key={i} aria-pressed={phase===i}
            onClick={()=>change({phase:i,late:false})}>{label}</button>)}
        </div>
        <ChunkPreview seed={seed} blocks={phase?blocks:0} turned={save?.turned}/>
        <div className="cw-meta" role="status" data-error={late}>
          {late?'Запрос отменён':phase===2?<><Check size={17}/>Чанк принят</>:phase?'Применено правок · '+blocks:<><Mountain size={16}/>Исходный рельеф</>}
        </div>
        <div className="cw-controls">
          {phase===1&&<button className="secondary" onClick={()=>change({phase:2,late:true})}>Уйти до ответа</button>}
          <button className="primary" onClick={()=>late?change({late:false,phase:0}):phase===2?pick(4):change({phase:phase+1})}>
            {late?'Запросить заново':['Применить правки','Проверить ответ','К постройке'][phase]}<ArrowRight size={16}/>
          </button>
        </div>
      </>}
      {id==='return'&&(visit==='away'?<>
        <div className="cw-file">
          <HardDrive size={47}/>
          <b>Чанк выгружен</b><code>world.vxl</code>
          <span>Seed {seed} · Слот {slot}</span>
          <span>Правок · {blocks} · Камера {save?.turned?90:0}°</span>
        </div>
        <button className="primary" onClick={()=>setState(loadChunk(library,state))}><RefreshCw size={16}/>Открыть снова</button>
      </>:<>
        <BuildControls draft={draft} modify={value=>change({draft:value,visit:'live'})}/>
        <ChunkPreview seed={seed} blocks={draft.blocks} turned={draft.turned}/>
        <div className="cw-controls">
          {visit==='back'?<>
            <span className="cw-ok" role="status"><Check size={16}/>Мир загружен</span>
            <button className="secondary" onClick={()=>{change({phase:0});pick(3)}}>Сравнить с рельефом</button>
          </>:<button className="primary" onClick={leave}><Save size={16}/>Сохранить и выйти</button>}
        </div>
      </>)}
    </div>}
  </MapWalk>
}
