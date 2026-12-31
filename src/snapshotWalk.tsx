import {useState} from 'react'
import {ArrowRight,Box,Camera,Check,Clock3,CloudRain,Eye,HardDrive,Layers,
  MemoryStick,RefreshCw,RotateCw,Save,Sun} from 'lucide-react'
import {MapWalk,WalkLinks,type WalkPlayer} from './mapWalk'
import {BuildControls,WorldChoice} from './worldWalk'
import {ScenePreview} from './sceneWalk'
import {freeWorld,type WalkSaves} from './worldWalkModel'
import {changed,leaveSnapshot,reopenSnapshot,snapshotLinks,snapshotMoments,startSnapshot,takeSnapshot,
  viewGroups,type SnapshotReturn,type SnapshotState} from './snapshotWalkModel'
import './snapshotWalk.css'

function ViewMap({turned,shadows}:{turned:boolean,shadows:boolean}){
  const areas=viewGroups(turned,shadows)
  const labels=(kind:string)=>areas.filter(a=>a.kind===kind).map(a=>a.label).join(', ')
  return <>
    <svg className="sn-map" viewBox="0 0 360 224" role="img"
      aria-label={'Вид сверху. В поле зрения '+labels('visible')+'. '+(shadows?'Для теней '+labels('shadow'):'Пропущены '+labels('skip'))}>
      <rect width="360" height="224" fill="#c6e7bd"/>
      <path d="M0 64H75V42H127V25H224V51H314V94H360V0H0Z" fill="#a0d4ae"/>
      <path d="M0 159H72V180H131V207H215V189H250V162H290V118H360V224H0Z" fill="#ffe2a5"/>
      <path d="M0 177H54V196H94V211H135V224H0ZM221 224V209H264V181H307V143H360V224Z" fill="#76bfeb"/>
      <path d="M12 190h18m2 17h17m233 4h16m27-26h16m-14-23h10" stroke="white" opacity=".8" strokeWidth="2"/>
      <path d="M0 56H360M0 112H360M0 168H360M60 0V224M120 0V224M180 0V224M240 0V224M300 0V224"
        fill="none" stroke="white" opacity=".42"/>
      <g className="sn-direction" style={{transform:'translate(180px,190px) rotate('+(turned?45:-45)+'deg)'}}>
        <path d="M0 0L-120 -165A204 204 0 0 1 120 -165Z" fill="#4a8afa" fillOpacity=".27"
          stroke="#2461bf" strokeWidth="2" strokeDasharray="5 3"/>
        <circle r="19" fill="#fff" stroke="#1b5bca" strokeWidth="2"/>
        <path d="M0 -14L11 10L0 5L-11 10Z" fill="#154cb6"/>
      </g>
      {areas.map(({label,x,y,kind},i)=><g key={label} transform={'translate('+x+' '+y+')'}>
        <rect x="-28" y="-25" width="56" height="51" rx="7" strokeWidth="2.5"
          fill={kind==='visible'?'#dcecff':kind==='shadow'?'#fff5d5':'#e4ebf1'}
          stroke={kind==='visible'?'#1957bd':kind==='shadow'?'#bc741a':'#7b8fa8'}/>
        <g opacity={kind==='skip'?.35:1}>
          {shadows&&<path d="M-19 6H2L19 17H-3Z" fill="#485774" opacity=".34"/>}
          <path fill="#996332" d="M-13 9V-10H-7V9Z"/>
          <path fill="#247454" d="M-10 -25L3 -8H-2L6 2H-26L-18 -8H-23Z"/>
          <path fill="#45ad74" d="M-10 -25V2H-26L-18 -8H-23Z"/>
          {i%2===1&&<path d="M9 10V1H19V12H9Z" fill="#a1adba" stroke="#64788c"/>}
        </g>
        <text x="13" y="-5" textAnchor="middle" fill="#173865" fontSize="16" fontWeight="700">{label}</text>
      </g>)}
    </svg>
    <div className="sn-legend" role="status">
      <span><Eye/>В кадре · {labels('visible')}</span>
      <span data-shadows={shadows}><Sun/>{shadows?'Для теней':'Пропуск'} · {labels(shadows?'shadow':'skip')}</span>
    </div>
  </>
}

function Rain(){
  return <svg className="sn-rain" viewBox="0 0 380 233" aria-hidden="true">
    {Array.from({length:64},(_,i)=><path key={i} d={'M'+((i*73)%408-8)+' '+((i*107)%300-48)+'l-4 12'}
      style={{animationDelay:-i*.137+'s',animationDuration:(.7+(i%5)*.11)+'s'}}/>)}
  </svg>
}

type Props=WalkPlayer & WalkSaves & {
  resume:SnapshotReturn|null,remember:(value:SnapshotReturn)=>void
}
export function SnapshotWalk({library,update,resume,remember,...player}:Props){
  const [state,setState]=useState(()=>resume?.state??startSnapshot(freeWorld(library,library.last.seed)))
  const {world,draft,shot,number,phase,shadows,rain,base,visit,previous}=state
  const {seed,slot,save}=world
  const blocks=save?.blocks??0
  const moments=snapshotMoments(state)
  const change=(patch:Partial<SnapshotState>)=>setState(s=>({...s,...patch}))
  const load=()=>setState(reopenSnapshot(library,state))
  const advance=()=>change({phase:phase===0?1:2})
  const rotate=()=>{
    const pose={...shot,turned:!shot.turned}
    change({draft:pose,shot:pose,number:number+1,visit:'live'})
  }
  function playback({id}:typeof moments[number]){
    if(id==='scene'&&changed(state))return {part:1,ms:3900,manual:true,next:()=>setState(takeSnapshot(state))}
    if(id==='ready')return {part:phase,ms:4100,manual:true,next:phase<2?advance:undefined}
    if(id==='frame'&&visit==='away')return {part:1,ms:4400,manual:true,next:load}
  }
  return <MapWalk {...player} kind="prepare" number="08" title="Как игра готовит снимок сцены?"
    moments={moments} initialIndex={resume?.index} playback={playback} onRestart={()=>setState(startSnapshot(world))}
    onEnter={next=>{
      const current=visit==='away'?reopenSnapshot(library,state):state
      const captured=next.id==='world'||next.id==='scene'?current:takeSnapshot(current)
      setState({...captured,base:false,phase:next.id==='view'||next.id==='frame'?2:captured.phase})
    }}
    related={({id},index)=><WalkLinks links={snapshotLinks[id]} remember={()=>{
      player.play(false)
      remember({state,index,library})
    }}/>}>
    {({id},pick)=><div className="sn-visual" onClick={()=>player.play(false)}>
      {id==='world'&&<WorldChoice world={world} library={library} next={()=>{pick(1);setState(startSnapshot(world))}}
        choose={target=>{if(target.id!==world.id)setState(startSnapshot(target))}}>
        <ScenePreview seed={seed} blocks={base?0:blocks} angle={save?.turned?90:0}>
          <div className="scw-finder" aria-hidden="true"><i/><i/><i/><i/></div>
          <span className="scw-label"><Camera size={15}/>Слот {slot} · {save?.turned?90:0}° · Правок {base?0:blocks}</span>
        </ScenePreview>
        {blocks>0&&<div className="ww-buttons" role="group" aria-label="Сравнить с исходным участком">
          <button aria-pressed={base} onClick={()=>change({base:true})}>До правок</button>
          <button aria-pressed={!base} onClick={()=>change({base:false})}>С правками</button>
        </div>}
      </WorldChoice>}
      {id==='scene'&&<>
        <BuildControls draft={draft} modify={draft=>change({draft,visit:'live'})}/>
        <div className="uw-pair">
          {[draft,shot].map((pose,i)=><div key={i}>
            <b>{i?<><Camera size={16}/>Снимок №{number}</>:<><Box size={16}/>Мир сейчас</>}</b>
            <ScenePreview seed={seed} blocks={pose.blocks} angle={pose.turned?90:0}/>
            <span>Блоков {pose.blocks} · {pose.turned?90:0}°</span>
          </div>)}
        </div>
        <div className="sn-legend"><span><Camera/>Камера</span><span><Sun/>Свет</span><span><Layers/>Объекты</span></div>
        <button className="primary" onClick={()=>changed(state)?setState(takeSnapshot(state)):pick(2)}>
          {changed(state)?<><RefreshCw size={16}/>Обновить снимок</>:<>Проверить память<ArrowRight size={16}/></>}
        </button>
      </>}
      {id==='ready'&&<>
        <div className="sn-progress" role="status">
          <span data-done={phase>0}><MemoryStick/>{phase?'Память свободна':'Память занята'}</span><ArrowRight/>
          <span data-done={phase===2}>{phase===2?<Check/>:<Clock3/>}{['Ожидание','Идёт загрузка','Готово'][phase]}</span>
        </div>
        <ScenePreview seed={seed} blocks={phase===2?shot.blocks:previous??0} angle={shot.turned?90:0}
          grid={phase!==2&&previous===undefined} sky={phase!==0}>
          <span className="scw-label">{phase===2?'Готовая поверхность':previous===undefined?'Ждём первый участок':'Прежняя поверхность'}</span>
        </ScenePreview>
        <div className="cw-controls">
          {phase===2&&<button className="secondary" onClick={()=>change({phase:0})}>Повторить</button>}
          <button className="primary" onClick={()=>phase===2?pick(3):advance()}>
            {['Завершить прошлый кадр','Завершить загрузку','Проверить обзор'][phase]}<ArrowRight size={16}/>
          </button>
        </div>
      </>}
      {id==='view'&&<>
        <ViewMap turned={shot.turned} shadows={shadows}/>
        <div className="cw-controls">
          <button className="secondary" aria-pressed={shadows} onClick={()=>change({shadows:!shadows})}>
            <Sun size={16}/>{shadows?'Отключить тени':'Включить тени'}</button>
          <button className="secondary" onClick={rotate}><RotateCw size={16}/>Повернуть на 90°</button>
          <button className="primary" onClick={()=>pick(4)}>К итогу<ArrowRight size={16}/></button>
        </div>
      </>}
      {id==='frame'&&(visit==='away'?<>
        <div className="cw-file">
          <HardDrive size={46}/><b>Мир сохранён</b><code>world.vxl</code>
          <span>Seed {seed} · Слот {slot}</span><span>Блоков в башне · {blocks} · Камера {save?.turned?90:0}°</span>
        </div>
        <button className="primary" onClick={load}><RefreshCw size={16}/>Открыть снова</button>
      </>:<>
        {visit==='back'?<div className="cw-ok" role="status"><Check size={17}/>Мир загружен · Слот {slot}</div>:
          <div className="ww-buttons" role="group" aria-label="Погода в кадре">
            <button aria-pressed={!rain} onClick={()=>change({rain:false})}><Sun size={16}/>Ясно</button>
            <button aria-pressed={rain} onClick={()=>change({rain:true})}><CloudRain size={16}/>Дождь</button>
          </div>}
        <ScenePreview seed={seed} blocks={shot.blocks} angle={shot.turned?90:0}>
          {rain&&<Rain/>}
          <span className="scw-label"><Camera size={15}/>{shot.turned?90:0}° · Блоков в башне {shot.blocks}</span>
        </ScenePreview>
        <div className="cw-controls">
          <button className="secondary" onClick={()=>pick(1)}><Box size={16}/>Изменить мир</button>
          {visit==='back'?<button className="primary" onClick={()=>pick(0)}>К выбору мира<ArrowRight size={16}/></button>:
            <button className="primary" onClick={()=>{
              const {saved,away}=leaveSnapshot(library,state)
              update(saved)
              setState(away)
            }}><Save size={16}/>Сохранить и выйти</button>}
        </div>
      </>)}
    </div>}
  </MapWalk>
}
