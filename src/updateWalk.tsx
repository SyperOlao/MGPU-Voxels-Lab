import {useState} from 'react'
import {ArrowRight,Box,Check,ChevronRight,Clock3,FolderOpen,FolderPlus,Layers,Maximize2,
  Minus,Monitor,Mountain,Pause,Plus,RefreshCw,RotateCw,Save} from 'lucide-react'
import {MapWalk,type WalkPlayer} from './mapWalk'
import {ScenePreview} from './sceneWalk'
import {freeWorld,keepWorld,openWorld,type OpenWorld,type WalkSaves} from './worldWalkModel'
import {cameraMap,completeUpload,editSurface,layers,startUpdate,updateMoments,walk,type UpdateState} from './updateWalkModel'
import './updateWalk.css'

function CameraBoard({state,change}:{state:UpdateState,change:(patch:Partial<UpdateState>)=>void}){
  const {view,turned,world}=state
  const {follow}=view
  const {x,z,left,top}=cameraMap(view)
  const back=walk(view,turned,-1),forward=walk(view,turned,1)
  const beach=world.seed===42
  return <>
    <div className="uw-map">
      <svg viewBox="-3 -3 230 230" role="img"
        aria-label={'Карта сверху. Камера в клетке '+(x+1)+', '+(z+1)+'. '+(follow?'Подгрузка вокруг камеры.':'Область закреплена по центру.')}>
        <path fill="#72bde1" d="M0 0H224V224H0Z"/>
        <path fill="#98dbe8" d="M0 0H224V160H201V185H180V198H148V224H0Z"/>
        <path fill="#ffe1a0" d="M0 0H224V147H193V170H164V181H138V200H105V224H0Z"/>
        <g transform={beach?'translate(-42 -36)':undefined}>
          <path fill="#a5d997" d="M0 0H224V132H175V151H149V163H125V184H92V208H70V224H0Z"/>
          <path fill="#83c699" d="M0 0H224V61H191V96H159V75H123V99H68V130H41V161H0Z"/>
          <path fill="#6fb693" d="M0 0H121V29H91V47H62V83H0Z"/>
        </g>
        {[[14,18],[46,12],[22,47],[42,55],[69,38],[81,72],[149,52],[159,29],[123,19],[38,113],[58,137],[20,155],[32,172],[89,147],[108,122],[143,94],[202,20]].map(([u,v],i)=>
          <g key={i} transform={'translate('+u+' '+v+')'}>
            <path d="M-1 0h3v7h-3z" fill="#795831"/>
            <path d="M-6 3L-2 -3H-5L0 -11L5 -3H2L6 3Z" fill="#257f67"/>
            <path d="M-6 3L-2 -3H-5L0 -11V3Z" fill="#42a578"/>
          </g>)}
        <path stroke="#fff" opacity=".58" strokeWidth="1.5" d="M178 206h15m-4 8h7m14-36h9m-72 37h10"/>
        <path d={Array.from({length:6},(_,i)=>
          'M0 '+(i+1)*32+'h224M'+(i+1)*32+' 0v224').join('')} stroke="#fff" strokeWidth="1.2" opacity=".75"/>
        <rect width="224" height="224" stroke="#1b517e" opacity=".2" fill="none"/>
        <g className="uw-moving" style={{transform:'translate('+left*32+'px,'+top*32+'px)'}}>
          <rect width="96" height="96" fill="#1167df" fillOpacity=".2" stroke="#fff" strokeWidth="5"/>
          <rect width="96" height="96" fill="none" stroke="#1857cd" strokeWidth="3"/>
        </g>
        <g className="uw-moving" style={{transform:'translate('+(x*32+16)+'px,'+(z*32+16)+'px) rotate('+(turned?90:0)+'deg)'}}>
          <path d="M0 0L-14 -36H14Z" fill="white" opacity=".47"/>
          <path d="M0 -13L10 10L0 6L-10 10Z" fill="#153d8b" stroke="white" strokeWidth="2" strokeLinejoin="round"/>
        </g>
      </svg>
      <div>
        <b>Вид сверху</b>
        <span><i/>Камера</span>
        <span><i/>Область подгрузки</span>
        <button className="secondary" aria-pressed={follow} onClick={()=>change({view:{x,z,follow:!follow}})}>
          F9 · {follow?'Вкл':'Выкл'}</button>
      </div>
    </div>
    <div className="uw-controls">
      <button className="secondary" disabled={back===view} onClick={()=>change({view:back})}>S · Назад</button>
      <button className="primary" disabled={forward===view} onClick={()=>change({view:forward})}>W · Вперёд</button>
      <button className="secondary" onClick={()=>change({turned:!turned})}>
        <RotateCw size={15}/>Повернуть</button>
    </div>
  </>
}

function Publication({state,change,save}:{state:UpdateState,change:(patch:Partial<UpdateState>)=>void,save:()=>void}){
  const {surface,turned,world}=state
  const {revision,blocks,visible,upload,discarded}=surface
  const ready=upload===undefined
  const edit=(delta:1|-1)=>change({surface:editSurface(surface,delta)})
  return <>
    <div className="uw-pair">
      {[blocks,visible].map((count,i)=><div key={i}>
        <b>{i?<Monitor size={16}/>:<Box size={16}/>}{i?'В сцене':'В памяти'}</b>
        <ScenePreview seed={world.seed} blocks={count??0} angle={turned?90:0} grid={count===undefined} sky={count!==undefined}/>
        <span>{count===undefined?'Ждём участок':'В башне · '+count}</span>
      </div>)}
    </div>
    <div className="uw-status" data-ready={ready} role="status">
      {ready?<><Check/>Версия {revision} в сцене</>:discarded?<><RefreshCw/>Версия {discarded} отброшена</>:
        <><Clock3/>Загружается v{upload}<ChevronRight/>Нужна v{revision}</>}
    </div>
    {visible!==undefined&&<div className="uw-controls">
      <button className="secondary" disabled={!blocks} onClick={()=>edit(-1)}><Minus size={16}/>Убрать блок</button>
      <button className="secondary" disabled={blocks>=5} onClick={()=>edit(1)}><Plus size={16}/>Поставить блок</button>
    </div>}
    {ready?<button className="primary" onClick={save}><Save size={16}/>Сохранить и открыть</button>:
      <button className="primary" onClick={()=>change({surface:completeUpload(surface)})}>
        Завершить загрузку<ArrowRight size={16}/></button>}
  </>
}

export function UpdateWalk({library,update,...player}:WalkPlayer & WalkSaves){
  const [state,setState]=useState(()=>startUpdate(freeWorld(library,library.last.seed)))
  const {world,minimized,layer,turned,surface,view}=state
  const {seed,slot,save}=world
  const blocks=save?.blocks??0,angle=turned?90:0
  const change=(patch:Partial<UpdateState>)=>setState(s=>({...s,...patch}))
  const moments=updateMoments(state)
  function choose(target:OpenWorld){
    player.play(false)
    if(target.id!==world.id)setState(startUpdate(target))
  }
  function playback({id}:typeof moments[number]){
    if(id==='window'&&minimized)return {part:1,ms:3300,manual:true,next:()=>change({minimized:false})}
    if(id==='camera'){
      const {x,z,follow}=view
      const next=x===3&&z===3?()=>change({view:walk(view,turned,1)}):
        !follow?()=>change({view:{x,z,follow:true}}):undefined
      return {part:(x*7+z)*2+Number(follow),ms:3800,next}
    }
    if(id==='terrain')return {part:layer,ms:3800,manual:true,next:layer<2?()=>change({layer:layer+1}):undefined}
    if(id==='display'&&surface.upload!==undefined)return {part:surface.upload,ms:4100,manual:true,next:()=>change({surface:completeUpload(surface)})}
  }
  return <MapWalk {...player} kind="update" number="06" title="Как игра обновляет мир?"
    moments={moments} onRestart={()=>setState(startUpdate(world))} playback={playback}
    onEnter={next=>{if(next.id!=='window'&&minimized)change({minimized:false})}}>
    {({id},pick)=><div className="uw-visual" onClick={()=>player.play(false)}>
      {id==='world'&&<>
        <div className="ww-buttons" role="group" aria-label="Как открыть мир">
          <button aria-pressed={!save} onClick={()=>choose(freeWorld(library,seed))}><FolderPlus size={16}/>Новый мир</button>
          <button aria-pressed={!!save} onClick={()=>!save&&choose(openWorld(library,'last'))}><FolderOpen size={16}/>Из сохранения</button>
        </div>
        <ScenePreview seed={seed} blocks={blocks} angle={save?.turned?90:0}>
          <span className="scw-label">{state.reopened&&<Check size={15}/>}Слот {slot} · Правок {blocks} · {save?.turned?90:0}°</span>
        </ScenePreview>
        <div className="uw-controls">
          {save?<select aria-label="Сохранение" value={world.id} onChange={e=>choose(openWorld(library,library.files[e.target.value]))}>
            {Object.entries(library.files).map(([id,f])=><option key={id} value={id}>Seed {f.seed} · Слот {f.slot}</option>)}
          </select>:<div className="ww-buttons" role="group" aria-label="Начальное число">
            {[17,42].map(n=><button key={n} aria-pressed={seed===n} onClick={()=>choose(freeWorld(library,n))}>Seed {n}</button>)}
          </div>}
          <button className="primary" onClick={()=>pick(1)}>{save?'Загрузить мир':'Создать мир'}<ArrowRight size={16}/></button>
        </div>
      </>}
      {id==='window'&&<>
        <div className="uw-window" data-minimized={minimized}>
          <div className="uw-title"><Box size={16}/>MGPU-Voxels<Minus size={16}/></div>
          {minimized?<div className="uw-paused"><Pause size={32}/>Кадр пропущен</div>:
            <ScenePreview seed={seed} blocks={blocks} angle={angle}/>}
          <div className="uw-bar" role="status"><Monitor size={16}/>{minimized?'Окно свёрнуто':'Окно открыто'}</div>
        </div>
        <button className="secondary" onClick={()=>change({minimized:!minimized})}>
          {minimized?<><Maximize2 size={16}/>Развернуть окно</>:<><Minus size={16}/>Свернуть окно</>}
        </button>
      </>}
      {id==='camera'&&<CameraBoard state={state} change={change}/>}
      {id==='terrain'&&<>
        <div className="ww-buttons" role="group" aria-label="Сборка участка">
          {layers.map((title,i)=><button key={i} aria-pressed={layer===i} onClick={()=>change({layer:i})}>{title}</button>)}
        </div>
        <ScenePreview seed={seed} blocks={layer===2?blocks:0} angle={angle} grid={!layer} sky={!!layer}>
          <span className="scw-label">{['Seed '+seed+' · Правок '+blocks,'Исходный рельеф','Применено правок · '+blocks][layer]}</span>
        </ScenePreview>
        <button className="primary" onClick={()=>layer<2?change({layer:layer+1}):pick(4)}>
          {layer===0?<><Mountain size={16}/>Построить рельеф</>:layer===1?<><Layers size={16}/>Применить правки</>:
            <>Проверить загрузку<ArrowRight size={16}/></>}
        </button>
      </>}
      {id==='display'&&<Publication state={state} change={change} save={()=>{
        const next=keepWorld(library,world,{blocks:surface.blocks,turned,view})
        update(next)
        setState(startUpdate(openWorld(next,'last'),true))
        pick(0)
      }}/>}
    </div>}
  </MapWalk>
}
