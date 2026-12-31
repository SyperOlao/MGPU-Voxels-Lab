import {useState,type ReactNode} from 'react'
import {ArrowRight,Box,Camera,Check,FileCheck2,FolderOpen,FolderPlus,Minus,Plus,RotateCw,Save,Settings2} from 'lucide-react'
import {MapWalk,type WalkPlayer} from './mapWalk'
import {WorldPatch} from './worldPatch'
import {freeWorld,openWorld,keepWorld,unchanged,worldMoments,type Changes,type Selection,type OpenWorld,type WalkSaves} from './worldWalkModel'
import './worldWalk.css'

function Disk({world}:{world:OpenWorld}){
  const {seed,slot,save}=world
  const [detail,choose]=useState(0)
  const facts=['Число '+seed+' · слот '+slot+' · генератор v5',
    save?.turned?'Камера повёрнута на четверть оборота':'Исходный ракурс камеры',
    'Изменено блоков — '+(save?.blocks??0)]
  return <div className="ww-disk">
    <div className="ww-folder">
      {save?<FolderOpen size={65}/>:<FolderPlus size={65}/>}
      <div><b>{save?'Папка найдена':'Имя будущей папки'}</b><code>{world.id}</code></div>
    </div>
    {save?<div className="ww-file">
      <b><FileCheck2 size={20}/>world.vxl</b>
      <div className="ww-buttons" role="group" aria-label="Содержимое сохранения">
        {[Settings2,Camera,Box].map((Icon,i)=><button key={i} aria-pressed={i===detail} onClick={()=>choose(i)}>
          <Icon size={17}/>{['Настройки','Камера','Правки'][i]}
        </button>)}
      </div>
      <span role="status">{facts[detail]}</span>
    </div>:<div className="ww-empty">
      <b>Папки и world.vxl ещё нет</b><span>Настройки готовы · 0 правок</span>
    </div>}
  </div>
}

function Terrain({world}:{world:OpenWorld}){
  const {seed,save}=world
  const count=save?.blocks??0
  const [layer,show]=useState(1)
  return <>
    <div className="ww-buttons" role="group" aria-label="Слои участка">
      {['Земля','Природа','С правками'].map((name,i)=><button key={i} aria-pressed={i===layer} onClick={()=>show(i)}>{name}</button>)}
    </div>
    <WorldPatch seed={seed} blocks={layer===2?count:0} turned={!!save?.turned} ground={layer===0}/>
    <span role="status">{['Только земля, без воды и растений',
      count?'Исходный участок. Нажми «С правками», чтобы вернуть башню.':'Исходный участок до изменений игрока',
      count?'Оранжевым выделены блоки игрока · '+count:'Правок нет. Участок остался прежним.'][layer]}</span>
  </>
}

export function WorldChoice({world,library,choose,next,children}:{
  world:OpenWorld,library:WalkSaves['library'],choose:(world:OpenWorld)=>void,next:()=>void,children:ReactNode
}){
  const {seed,save}=world
  return <>
    <div className="ww-buttons" role="group" aria-label="Как открыть мир">
      <button aria-pressed={!save} onClick={()=>save&&choose(freeWorld(library,seed))}><FolderPlus size={16}/>Новый мир</button>
      <button aria-pressed={!!save} onClick={()=>!save&&choose(openWorld(library,'last'))}><FolderOpen size={16}/>Из сохранения</button>
    </div>
    {children}
    <div className="cw-controls">
      {save?<select value={world.id} aria-label="Сохранение" onChange={e=>choose(openWorld(library,library.files[e.target.value]))}>
        {Object.entries(library.files).map(([id,f])=><option key={id} value={id}>Seed {f.seed} · Слот {f.slot}</option>)}
      </select>:<div className="ww-buttons" role="group" aria-label="Начальное число">
        {[17,42].map(n=><button key={n} aria-pressed={seed===n} onClick={()=>choose(freeWorld(library,n))}>Seed {n}</button>)}
      </div>}
      <button className="primary" onClick={next}>{save?'Загрузить мир':'Создать мир'}<ArrowRight size={16}/></button>
    </div>
  </>
}

export function BuildControls({draft,modify,label='Блоков'}:{draft:Changes,modify:(value:Changes)=>void,label?:string}){
  return <div className="ww-build">
    <div className="ww-buttons" role="group" aria-label="Высота башни">
      <button disabled={!draft.blocks} aria-label="Убрать блок" onClick={()=>modify({...draft,blocks:draft.blocks-1})}><Minus size={17}/></button>
      <b aria-live="polite">{label} · {draft.blocks}</b>
      <button disabled={draft.blocks===5} aria-label="Добавить блок" onClick={()=>modify({...draft,blocks:draft.blocks+1})}><Plus size={17}/></button>
    </div>
    <button className="secondary" aria-pressed={draft.turned} onClick={()=>modify({...draft,turned:!draft.turned})}>
      <RotateCw size={16}/>Камера {draft.turned?'90°':'0°'}
    </button>
  </div>
}

export function WorldWalk({library,update,...player}:WalkPlayer & WalkSaves){
  const [selection,select]=useState<Selection>('first')
  const [edit,change]=useState<Changes>()
  const [reopened,confirm]=useState(false)
  const world=openWorld(library,selection)
  const {seed,slot,save}=world
  const stored=save??unchanged
  const draft=edit??stored
  function choose(target:Selection){
    select(target)
    change(undefined)
    confirm(false)
  }
  function modify(data:Changes){
    change(data)
    confirm(false)
  }
  function reopen(){
    update(keepWorld(library,world,draft))
    select('last')
    change(undefined)
    confirm(true)
  }
  const variants=<div className="ww-buttons" role="group" aria-label="Пример запуска">
    <button aria-pressed={selection==='first'} onClick={()=>choose('first')}><FolderPlus size={17}/>Первый запуск</button>
    <button aria-pressed={selection==='last'} onClick={()=>choose('last')}><FolderOpen size={17}/>Продолжить</button>
  </div>
  return <MapWalk {...player} kind="world" number="02" title="Как игра создаёт и загружает мир?"
    moments={worldMoments(world,draft,reopened)}>
    {({id},pick)=><div className="ww-visual" onClick={()=>player.play(false)}>
      {id==='choose'&&<>
        {variants}
        <WorldPatch seed={seed} {...stored}/>
        <div className="ww-summary">
          <b>{save?'Из сохранения':'Новый мир'}</b>
          <button onClick={()=>pick(1)}>Seed {seed} · Слот {slot}<Settings2 size={15}/></button>
        </div>
      </>}
      {id==='folder'&&<>
        <div className="ww-settings">
          <div className="ww-buttons" role="group" aria-label="Начальное число">
            {[17,42].map(n=><button key={n} aria-pressed={seed===n} onClick={()=>choose({seed:n,slot})}>Seed {n}</button>)}
          </div>
          <div className="ww-buttons" role="group" aria-label="Слот сохранения">
            {[1,2].map(n=><button key={n} aria-pressed={slot===n} onClick={()=>choose({seed,slot:n})}>Слот {n}</button>)}
          </div>
        </div>
        <WorldPatch seed={seed} blocks={stored.blocks} turned={false}/>
        <div className="ww-summary"><b>{save?'Есть сохранение':'Пустой слот'}</b><code>{world.id}</code></div>
      </>}
      {id==='file'&&<>{variants}<Disk world={world}/></>}
      {id==='terrain'&&<Terrain world={world}/>}
      {id==='play'&&<>
        <BuildControls draft={draft} modify={modify}/>
        <WorldPatch key={String(reopened)} seed={seed} {...draft}/>
        <div className="ww-summary">
          {reopened?<button onClick={()=>pick(3)}>Сравнить слои</button>:<span>Seed {seed} · Слот {slot}</span>}
          <button className="primary" onClick={reopen} disabled={reopened}>
            {reopened?<><Check size={16}/>Мир загружен</>:<><Save size={16}/>Сохранить и открыть</>}
          </button>
        </div>
      </>}
    </div>}
  </MapWalk>
}
