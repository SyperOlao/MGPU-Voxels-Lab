import {useState} from 'react'
import {ArrowDown,ArrowLeft,ArrowRight,ChevronRight,ExternalLink,FileCode2,GitFork,Pause,Play,Repeat2,RotateCcw} from 'lucide-react'
import {hashes,icons,repo} from './content'
import {frameStart,mapHash,phases,projectSteps} from './projectFlow'
import {useAutoStep} from './stepMotion'
import {StartWalk} from './startWalk'
import {worldSha} from './worldStages'
import './projectMap.css'

function LessonLink({path,label}:{path:string,label:string}){
  const Icon=icons[hashes.indexOf(path.split('/')[0])]
  return <a href={'#'+path}><Icon size={17}/>{label}<ChevronRight size={16}/></a>
}

export function ProjectMap({start}:{start:string}){
  const [id,mode]=start.split('/')
  const [gpu,setGpu]=useState(mode==='gpu')
  const steps=projectSteps(gpu)
  const [index,select]=useState(()=>Math.max(0,steps.findIndex(s=>s.id===id)))
  const [player,setPlayer]=useState<'map'|'start'|null>(null)
  const running=player==='map'
  const play=(value:boolean)=>setPlayer(value?'map':null)
  const exit=steps.length-1, present=exit-1
  const step=steps[index],exitStep=steps[exit],phase=Math.floor(index/4)
  const jump=(n:number,mode=gpu)=>{
    select(n)
    setGpu(mode)
    // Keep Back useful after visiting a lesson, even during automatic playback.
    history.replaceState(null,'',mapHash(steps[n].id,mode))
  }
  const pick=(n:number,mode=gpu)=>{play(false);jump(n,mode)}
  const auto=useAutoStep(running,index,present,5400,()=>jump(index+1),()=>play(false))
  const restart=index>=present
  const number=(n:number)=>String(n+1).padStart(2,'0')
  const source=step.source.split('#')[0].split('/').pop()
  function showStart(){
    play(false)
    const walk=document.getElementById('start-walk')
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
          {step.id==='start'&&<button className="pm-open-start" aria-controls="start-walk" onClick={showStart}>
            <ArrowDown size={17}/>Разобрать старт по шагам
          </button>}
          {step.links.map(([label,path])=><LessonLink key={path} label={label} path={path}/>)}
        </div>
        <a className="pm-source" href={repo+'/blob/'+worldSha+'/'+step.source} target="_blank" rel="noreferrer">
          <FileCode2 size={16}/>{source}<ExternalLink size={14}/>
        </a>
      </div>
    </section>
    <div className="pm-foot">
      <p>Схема показывает обычный запуск MGPU-Voxels на одной видеокарте в версии <a className="textlink" href={repo+'/tree/'+worldSha+'/MGPU-Voxels'} target="_blank" rel="noreferrer">{worldSha.slice(0,7)}</a>. В «Как устроено» отдельные вызовы разобраны на примере этапа 6.</p>
    </div>
    {step.id==='start'&&<StartWalk gpu={gpu} setGpu={value=>pick(index,value)}
      running={player==='start'} play={value=>setPlayer(value?'start':null)}/>}
    <section className="card pm-more">
      <div><h2><GitFork/>А если видеокарт две?</h2>
        <p>В MGPU-SFR карты делят экран. В учебной модели воксельного мира они делят чанки.</p></div>
      <div className="pm-links">
        <LessonLink path="dual-gpu" label="Разделение экрана"/>
        <LessonLink path="dual-buffers" label="Передача буферов"/>
        <LessonLink path="voxel-gpu" label="Чанки на двух GPU"/>
      </div>
    </section>
  </div>
}
