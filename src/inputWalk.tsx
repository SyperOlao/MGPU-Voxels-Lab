import {useState} from 'react'
import {ArrowRight,Check,Clock3,FileCheck2,FileWarning,FolderOpen,FolderPlus,HardDrive,Inbox,Keyboard,
  Monitor,Mouse,MousePointer2,RotateCcw,Save,Settings2} from 'lucide-react'
import {MapWalk,type WalkPlayer} from './mapWalk'
import {ScenePreview} from './sceneWalk'
import {cameraAngle} from './sceneWalkModel'
import {freeWorld,keepWorld,openWorld,unchanged,type Changes,type OpenWorld,type WalkSaves} from './worldWalkModel'
import {clickBlock,inputActions,inputDestinations,inputMoments,switchSteps,switchWorld,type EditAction} from './inputWalkModel'
import './inputWalk.css'

function Queue({event,choose,pick}:{event:number,choose:(n:number)=>void,pick:(n:number)=>void}){
  const Result=[Settings2,MousePointer2,Monitor][event]
  return <>
    <div className="iw-keys" role="group" aria-label="Что произошло в окне">
      {[Keyboard,Mouse,Clock3].map((Icon,i)=><button key={i} aria-pressed={i===event} onClick={()=>choose(i)}>
        <Icon size={28}/>{inputActions[i]}</button>)}
    </div>
    <div className="iw-flow" key={event} role="status">
      <div><Inbox size={29}/><b>Очередь Windows</b><code>{['WM_KEYDOWN','WM_LBUTTONDOWN','Пусто'][event]}</code></div>
      <ArrowRight size={22}/>
      <div><Result size={29}/><b>{['Настройки','Поиск блока','Новый кадр'][event]}</b>
        <code>{['ChangeWorld','EditAt','Update → Draw'][event]}</code></div>
    </div>
    <button className="primary" onClick={()=>pick(inputDestinations[event])}>
      {['Открыть настройки','Попробовать клик','Перейти к кадру'][event]}<ArrowRight size={16}/>
    </button>
  </>
}

function WorldChoice({library,world,current,choose,next}:{library:WalkSaves['library'],world:OpenWorld,current?:OpenWorld,
  choose:(target:OpenWorld)=>void,next:()=>void}){
  const {seed,slot,save}=world
  const fresh=(n:number)=>choose(freeWorld(library,n,current))
  return <>
    <div className="ww-buttons" role="group" aria-label="Мир в настройках F1">
      <button aria-pressed={!save} onClick={()=>save&&fresh(seed)}><FolderPlus size={16}/>Новый мир</button>
      <button aria-pressed={!!save} onClick={()=>!save&&choose(openWorld(library,'last'))}><FolderOpen size={16}/>Из сохранения</button>
    </div>
    <div className="iw-dialog">
      <b><kbd>F1</kbd>Настройки мира</b>
      {save?<label>Сохранение
        <select value={world.id} onChange={e=>choose(openWorld(library,library.files[e.target.value]))}>
          {Object.entries(library.files).map(([id,f])=><option key={id} value={id}>Seed {f.seed} · Слот {f.slot}</option>)}
        </select>
      </label>:<div className="iw-row">Начальное число
        <div className="ww-buttons" role="group" aria-label="Выбрать seed">
          {[17,42].map(n=><button key={n} aria-pressed={seed===n} onClick={()=>fresh(n)}>{n}</button>)}
        </div>
      </div>}
      <div className="iw-row"><span>Слот {slot}</span><strong>{save?'Найден world.vxl':'Свободен'}</strong></div>
      <div className="iw-row"><span>{save?'Правок в файле · '+save.blocks:'Правок · 0'}</span><span>{save?'Камера · '+cameraAngle(save)+'°':'Без построек'}</span></div>
    </div>
    <button className="primary" onClick={next}>{world.id===current?.id?'Продолжить игру':save?'Загрузить мир':'Создать мир'}<ArrowRight size={16}/></button>
  </>
}

function Switching({world,part,show,next}:{world:OpenWorld,part:number,show:(i:number)=>void,next:()=>void}){
  const {seed,slot,save}=world
  const [bare,showTerrain]=useState(false)
  const failed=part===-1
  const Icon=failed?FileWarning:part===1?HardDrive:save?FileCheck2:FolderPlus
  return <>
    <div className="ww-buttons" role="group" aria-label="Действия при смене мира">
      {switchSteps.map((label,i)=><button key={label} disabled={failed&&i>0} aria-pressed={part===i}
        onClick={()=>{showTerrain(false);show(i)}}>{label}</button>)}
    </div>
    {part===2?<ScenePreview seed={seed} blocks={bare?0:save?.blocks??0} angle={cameraAngle(save??unchanged)}>
      <span className="scw-label">{bare?'Только рельеф':'Seed '+seed+' · Слот '+slot}</span>
    </ScenePreview>:<div className="iw-file" key={part} data-error={failed} role="status">
      <Icon size={62} strokeWidth={1.5}/>
      <b>{failed?'Файл повреждён':part===1?'Сохраняем прежний мир':save?'Файл проверен':'Можно создать мир'}</b>
      <span>{failed?'Переход отменён':part===1?'Ждём окончания записи':('Seed '+seed+' · Слот '+slot)}</span>
    </div>}
    <div className="iw-actions">
      {save&&part===0&&<button className="textlink" onClick={()=>show(-1)}>А если ошибка?</button>}
      {failed&&<button className="textlink" onClick={next}>Остаться в мире</button>}
      {part===2&&!!save?.blocks&&<button className="secondary" onClick={()=>showTerrain(!bare)}>
        {bare?'Вернуть правки':'Скрыть правки'}</button>}
      <button className="primary" onClick={()=>part===2?next():show(part+1)}>
        {failed?'Исправный файл':['Сохранить прежний мир','Открыть мир','Изменить блок'][part]}<ArrowRight size={16}/>
      </button>
    </div>
  </>
}

export function InputWalk({library,update,...player}:WalkPlayer & WalkSaves){
  const [event,chooseEvent]=useState(0)
  const [world,setWorld]=useState(()=>freeWorld(library,17))
  const [current,setCurrent]=useState<OpenWorld>()
  const [part,show]=useState(0)
  const [edit,change]=useState<Changes>()
  const [action,report]=useState<EditAction>()
  const [saved,confirm]=useState(false)
  const active=current??openWorld(library,'last')
  const same=current?.id===world.id
  const draft=edit??active.save??unchanged
  const {seed,slot}=active
  function click(place:boolean,auto=false){
    if(!auto)player.play(false)
    const result=clickBlock(draft.blocks,place)
    report(result.action)
    if(result.blocks===draft.blocks)return
    change({...draft,blocks:result.blocks})
    confirm(false)
  }
  function save(){
    const next=keepWorld(library,active,draft)
    const reopened=openWorld(next,'last')
    update(next)
    setCurrent(reopened)
    setWorld(reopened)
    change(undefined)
    report(undefined)
    confirm(true)
  }
  function reset(){
    chooseEvent(0)
    setWorld(freeWorld(library,17,current))
    show(0)
    report(undefined)
  }
  const moments=inputMoments(world,event,part,draft,action,saved,current)
  type Moment=typeof moments[number]
  function enter(next:Moment,previous:Moment){
    if(next.id==='world'){
      show(0)
      if(current&&same)setWorld(current.save?current:freeWorld(library,seed,current))
      return
    }
    if(next.id!=='click'&&next.id!=='frame')return
    if(previous.id==='queue'){
      setCurrent(active)
      return
    }
    if(previous.id!=='world'&&previous.id!=='switch')return
    const result=switchWorld(library,current,edit,world,part===-1)
    if(result.library!==library){
      update(result.library)
      change(result.edit)
      report(undefined)
      confirm(false)
    }
    setCurrent(result.current)
  }
  function playback({id}:Moment){
    if(id==='switch'&&!same)return {part,ms:3600,manual:true,next:part<2?()=>show(part+1):undefined}
    if(id==='click'&&!action&&!edit&&!saved){
      // The mouse shortcut starts with WM_LBUTTONDOWN (remove).
      return {part:0,ms:3400,next:()=>click(event!==1&&draft.blocks<5,true)}
    }
  }
  return <MapWalk {...player} kind="events" number="05" title="Как игра реагирует на ввод?"
    onEnter={enter} nextIndex={m=>m.id==='queue'?inputDestinations[event]:undefined}
    moments={moments} onRestart={reset} playback={playback}>
    {({id},pick)=><div className="iw-visual" onClick={()=>player.play(false)}>
      {id==='queue'&&<Queue event={event} choose={chooseEvent} pick={pick}/>}
      {id==='world'&&<WorldChoice library={library} world={world} current={current}
        choose={target=>{player.play(false);setWorld(target)}} next={()=>pick(2)}/>}
      {id==='switch'&&(same?<><b>Этот мир уже открыт</b>
        <ScenePreview seed={seed} blocks={draft.blocks} angle={cameraAngle(draft)}>
          <span className="scw-label">Seed {seed} · Слот {slot}</span>
        </ScenePreview>
        <button className="primary" onClick={()=>pick(3)}>Изменить блок<ArrowRight size={16}/></button>
      </>:<Switching world={world} part={part} show={show} next={()=>pick(3)}/>)}
      {id==='click'&&<>
        <div className="iw-actions">
          <span role="status">Блоков · {draft.blocks} из 5</span>
          <button className="textlink" aria-label="Вернуть исходную башню" disabled={!edit}
            onClick={()=>{change(undefined);report(undefined)}}><RotateCcw size={15}/>Сбросить</button>
        </div>
        <ScenePreview seed={seed} blocks={draft.blocks} angle={cameraAngle(draft)} onBlock={click}>
          <span className="scw-label">Seed {seed} · Слот {slot}</span>
        </ScenePreview>
        <div className="iw-actions">
          <button className="secondary" disabled={!draft.blocks} onClick={()=>click(false)}><Mouse size={16}/>Левая · Убрать</button>
          <button className="primary" disabled={draft.blocks===5} onClick={()=>click(true)}><Mouse size={16}/>Средняя · Поставить</button>
        </div>
      </>}
      {id==='frame'&&<>
        <div className="iw-cycle"><span>Очередь пуста</span><ArrowRight/><b>Update</b><ArrowRight/><b>Draw</b></div>
        <ScenePreview seed={seed} blocks={draft.blocks} angle={cameraAngle(draft)}>
          <span className="scw-label">Seed {seed} · Слот {slot}</span>
        </ScenePreview>
        <div className="iw-actions">
          <button className="secondary" onClick={()=>pick(1)}><kbd>F1</kbd>Сменить мир</button>
          {saved?<span role="status"><Check size={16}/>Мир загружен</span>:
            <button className="primary" onClick={save}><kbd>F12</kbd>Сохранить<Save size={15}/></button>}
        </div>
      </>}
    </div>}
  </MapWalk>
}
