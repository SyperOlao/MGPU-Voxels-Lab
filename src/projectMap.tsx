import {useLayoutEffect,useState,type RefObject} from 'react'
import {ArrowDown,ArrowLeft,ArrowRight,ChevronRight,ExternalLink,FileCode2,GitFork,Pause,Play,Repeat2,RotateCcw} from 'lucide-react'
import {hashes,icons,repo} from './content'
import {frameStart,mapHash,phases,projectSteps,mapChapters,gpuMapChapters,type MapChapter} from './projectFlow'
import {GpuCourse} from './gpuCourse'
import {CourseDictionary} from './courseDictionary'
import {quizzes,attemptsKey,terms} from './projectPractice'
import {FrameWalk} from './projectFrameWalk'
import {useAutoStep} from './stepMotion'
import {StartWalk} from './startWalk'
import {WorldWalk} from './worldWalk'
import {Dx12Walk} from './dx12Walk'
import {SceneWalk} from './sceneWalk'
import {InputWalk} from './inputWalk'
import {UpdateWalk} from './updateWalk'
import {ChunkWalk} from './chunkWalk'
import type {ChunkReturn} from './chunkWalkModel'
import {SnapshotWalk} from './snapshotWalk'
import type {SnapshotReturn} from './snapshotWalkModel'
import {CpuMeshWalk} from './cpuMeshWalk'
import type {CpuMeshReturn} from './cpuMeshWalkModel'
import {GpuMeshWalk} from './gpuMeshWalk'
import type {GpuMeshReturn} from './gpuMeshWalkModel'
import {UploadWalk} from './uploadWalk'
import type {UploadReturn} from './uploadWalkModel'
import {exampleLibrary,type WalkSaves} from './worldWalkModel'
import {worldSha} from './worldStages'
import './projectMap.css'

function LessonLink({path,label}:{path:string,label:string}){
  const Icon=icons[hashes.indexOf(path.split('/')[0])]
  return <a href={'#'+path}><Icon size={17}/>{label}<ChevronRight size={16}/></a>
}

export type WalkReturn=({kind:'chunks'} & ChunkReturn)|({kind:'prepare'} & SnapshotReturn)
  |({kind:'mesh',gpu:false} & CpuMeshReturn)|({kind:'mesh',gpu:true} & GpuMeshReturn)
  |({kind:'upload'} & UploadReturn)

type MapProps={chapter:MapChapter,onPath:(path:string)=>void,walkReturn:RefObject<WalkReturn|null>}

export function ProjectMap({chapter,onPath,walkReturn}:MapProps){
  const [library,update]=useState(()=>walkReturn.current?.kind===chapter.id?walkReturn.current.library:exampleLibrary())
  const chapters=chapter.gpu?gpuMapChapters:mapChapters
  return <>
    <GpuCourse chapter={chapter} chapters={chapters} quizzes={quizzes} attemptsKey={attemptsKey}
      previous={{path:'overview',title:'Обзор'}}>
      {'step' in chapter&&<MapBoard chapter={chapter} onPath={onPath} walkReturn={walkReturn} library={library} update={update}/>}
      {chapter.id==='terms'&&<div className="sg-lesson">
        <CourseDictionary title="Словарь схемы проекта" placeholder="Например, чанк или Present" entries={terms} chapters={chapters}/>
      </div>}
    </GpuCourse>
    {chapter.id==='test'&&<div className="sg-lesson"><a className="textlink sg-more" href="#architecture">Дальше · Движок по шагам<ArrowRight size={16}/></a></div>}
    <MoreProjects/>
  </>
}

type BoardProps=Omit<MapProps,'chapter'>&WalkSaves&{chapter:Extract<MapChapter,{step:unknown}>}
function MapBoard({chapter,onPath,walkReturn,library,update:updateLibrary}:BoardProps){
  const {id,gpu,index,step}=chapter
  const [resume,clearResume]=useState(()=>id===walkReturn.current?.kind?walkReturn.current:null)
  const steps=projectSteps(gpu)
  const [player,setPlayer]=useState<'map'|'walk'|null>(null)
  const running=player==='map'
  const play=(value:boolean)=>setPlayer(value?'map':null)
  const exit=steps.length-1, present=exit-1
  const exitStep=steps[exit],phase=Math.floor(index/4)
  const jump=(n:number,mode=gpu)=>{
    // Playback replaces the current entry. Chapter links use normal browser history.
    const hash=mapHash(steps[n].id,mode)
    history.replaceState(null,'',hash)
    onPath(hash.slice('#project-map/'.length))
  }
  const pick=(n:number,mode=gpu)=>{play(false);jump(n,mode)}
  const auto=useAutoStep(running,index,present,5400,()=>jump(index+1),()=>play(false))
  const restart=index>=present
  const number=(n:number)=>String(n+1).padStart(2,'0')
  const source=step.source.split('#')[0].split('/').pop()
  const walkPlayer={running:player==='walk',play:(value:boolean)=>setPlayer(value?'walk':null)}
  const walkLabel={
    start:'Разобрать старт по шагам',world:'Создать и загрузить мир',dx12:'Разобрать окно DX12 по шагам',
    scene:'Собрать сцену по шагам',events:'Разобрать ввод по шагам',update:'Разобрать обновление по шагам',
    chunks:'Разобрать чанки по шагам',prepare:'Разобрать снимок по шагам',
    mesh:gpu?'Разобрать меш на GPU по шагам':'Разобрать меш на CPU по шагам',upload:'Разобрать загрузку меша по шагам',
    render:'Разобрать проходы кадра',present:'Проследить показ кадра',exit:'Проверить сохранение при выходе'
  }[step.id]
  useLayoutEffect(()=>{
    // A link or Back must pause playback without discarding the sample worlds.
    const stop=()=>setPlayer(null)
    window.addEventListener('hashchange',stop)
    return ()=>window.removeEventListener('hashchange',stop)
  },[])
  useLayoutEffect(()=>{
    if(resume&&(resume.kind!==id||resume.kind==='mesh'&&resume.gpu!==gpu))clearResume(null)
  },[id,gpu,resume])
  useLayoutEffect(()=>{
    walkReturn.current=null
    if(!resume)return
    const walk=document.getElementById(resume.kind+'-walk')
    walk?.focus({preventScroll:true})
    walk?.scrollIntoView({behavior:'instant'})
  },[])
  function showWalk(){
    play(false)
    const walk=document.getElementById(step.id+'-walk')
    walk?.focus({preventScroll:true})
    walk?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})
  }

  return <div className="projectMap">
    <section className="card pm-board" aria-label="От запуска до выхода">
      <div className="pm-chart" {...auto}>
        <div className="pm-head">
          <h2>{phases[0]}</h2>
          <div className="pm-switch" role="group" aria-label="Где собирать меш">
            Меш
            <div>{['CPU','GPU'].map((device,i)=>
              <button key={device} aria-pressed={gpu===!!i} onClick={()=>pick(index,!!i)}>{device}</button>
            )}</div>
          </div>
        </div>
        {phases.map((title,row)=><div key={title} data-phase={row}>
          {row>0&&<div className="pm-bridge">
            <h3>{title} <code>{row===1?'Update':'Draw'}</code></h3>
          </div>}
          <div className="pm-line">
            {steps.slice(row*4,row*4+4).map(({id,icon:Icon,name,call},i)=>{
              const n=row*4+i
              return <button key={id} className="pm-node" aria-pressed={index===n} onClick={()=>pick(n)}
                aria-controls="map-detail" aria-label={number(n)+'. '+name+' · '+call}>
                <span>{number(n)}<Icon size={22}/></span>
                <b>{name}</b><code>{call}</code>
              </button>
            })}
          </div>
        </div>)}
        <div className="pm-end">
          <button onClick={()=>pick(frameStart)}><Repeat2 size={18}/>Следующий кадр <span>к шагу {number(frameStart)}</span></button>
          <button aria-pressed={index===exit} onClick={()=>pick(exit)}><exitStep.icon size={16}/>{exitStep.name}</button>
        </div>
      </div>
      <div className="pm-detail" id="map-detail" data-phase={phase}>
        <div className="pm-controls">
          <button className="secondary" onClick={()=>{if(restart)jump(0);play(!running)}}>
            {running?<Pause size={15}/>:<Play size={15}/>}{running?'Пауза':'Пуск'}
          </button>
          <button className="icon" aria-label="Предыдущий шаг" disabled={!index} onClick={()=>pick(index-1)}><ArrowLeft/></button>
          <span>{index===exit?'Выход':(index+1)+' из '+(present+1)}</span>
          <button className="icon" aria-label={restart?'С начала':'Следующий шаг'} onClick={()=>pick(restart?0:index+1)}>
            {restart?<RotateCcw/>:<ArrowRight/>}
          </button>
        </div>
        <div className="pm-copy" aria-live="polite" aria-atomic="true">
          <div className="pm-method"><step.icon size={18}/>{step.call}</div>
          <h2>{step.heading}</h2>
          <p>{step.body}</p>
          <p className="pm-result">{step.result}</p>
        </div>
        <div className="pm-links">
          <h3>Разобрать подробнее</h3>
          {walkLabel&&<button className="pm-open-start" aria-controls={step.id+'-walk'} onClick={showWalk}>
            <ArrowDown size={17}/>{walkLabel}
          </button>}
          {step.links.map(([label,path])=><LessonLink key={path} label={label} path={path}/>)}
        </div>
        <a className="pm-source" href={repo+'/blob/'+worldSha+'/'+step.source} target="_blank" rel="noreferrer">
          <FileCode2 size={16}/>{source}<ExternalLink size={14}/>
        </a>
      </div>
    </section>
    <div className="pm-foot">
      <p>Схема показывает обычный запуск MGPU-Voxels на одной видеокарте в версии <a className="textlink" href={repo+'/tree/'+worldSha+'/MGPU-Voxels'} target="_blank" rel="noreferrer">{worldSha.slice(0,7)}</a>. В разделе «Движок по шагам» отдельные вызовы разобраны на примере этапа 6.</p>
    </div>
    {step.id==='start'&&<StartWalk gpu={gpu} setGpu={value=>pick(index,value)} {...walkPlayer}/>}
    {step.id==='world'&&<WorldWalk {...walkPlayer} library={library} update={updateLibrary}/>}
    {step.id==='dx12'&&<Dx12Walk {...walkPlayer}/>}
    {step.id==='scene'&&<SceneWalk {...walkPlayer} library={library} update={updateLibrary}/>}
    {step.id==='events'&&<InputWalk {...walkPlayer} library={library} update={updateLibrary}/>}
    {step.id==='update'&&<UpdateWalk {...walkPlayer} library={library} update={updateLibrary}/>}
    {step.id==='chunks'&&<ChunkWalk {...walkPlayer} library={library} update={updateLibrary}
      resume={resume?.kind==='chunks'?resume:null} remember={value=>{walkReturn.current={kind:'chunks',...value}}}/>}
    {step.id==='prepare'&&<SnapshotWalk {...walkPlayer} library={library} update={updateLibrary}
      resume={resume?.kind==='prepare'?resume:null} remember={value=>{walkReturn.current={kind:'prepare',...value}}}/>}
    {step.id==='mesh'&&!gpu&&<CpuMeshWalk {...walkPlayer} library={library} update={updateLibrary}
      resume={resume?.kind==='mesh'&&!resume.gpu?resume:null} remember={value=>{walkReturn.current={kind:'mesh',gpu:false,...value}}}/>}
    {step.id==='mesh'&&gpu&&<GpuMeshWalk {...walkPlayer} library={library} update={updateLibrary}
      resume={resume?.kind==='mesh'&&resume.gpu?resume:null} remember={value=>{walkReturn.current={kind:'mesh',gpu:true,...value}}}/>}
    {step.id==='upload'&&<UploadWalk {...walkPlayer} library={library} update={updateLibrary}
      gpu={gpu} setGpu={value=>pick(index,value)} resume={resume?.kind==='upload'?resume:null}
      remember={value=>{walkReturn.current={kind:'upload',...value}}}/>}
    {(step.id==='render'||step.id==='present'||step.id==='exit')&&
      <FrameWalk key={step.id} topic={step.id} number={number(index)} {...walkPlayer}/>}
  </div>
}

function MoreProjects(){
  return <div className="projectMap">
    <section className="card pm-more">
      <div><h2><GitFork/>А если видеокарт две?</h2>
        <p>В MGPU-SFR карты делят экран. В учебной модели воксельного мира они делят чанки.</p></div>
      <div className="pm-links">
        <LessonLink path="dual-gpu/cpu" label="CPU и две видеокарты"/>
        <LessonLink path="cpu-render/prepare/devices" label="Как CPU выбирает адаптеры"/>
        <LessonLink path="dual-gpu/split" label="Разделение экрана"/>
        <LessonLink path="dual-gpu/effects" label="Эффекты на двух GPU"/>
        <LessonLink path="dual-buffers" label="Передача буферов"/>
        <LessonLink path="voxel-gpu" label="Чанки на двух GPU"/>
      </div>
    </section>
  </div>
}
