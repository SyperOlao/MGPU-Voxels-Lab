import {useEffect,useMemo,useRef,useState} from 'react'
import {Activity,ChartNoAxesCombined,ChevronDown,ChevronLeft,ChevronRight,Pause,Play,TableProperties} from 'lucide-react'
import {repo,sha} from './content'
import {ConsoleBlock} from './codeHighlight'
import {SourceLink} from './volumeView'
import {range} from './model'
import {
  batches,captures,complete,drained,f9,fields,firstDraw,formatValue,groups,last,
  modes,moment,offset,peaks,plotData,unit,type Metric
} from './profileModel'

export function useProfilePlayer(){
  const [k,setFrame]=useState(f9)
  const [playing,play]=useState(false)
  useEffect(()=>{
    if(!playing)return
    if(k===last){play(false);return}
    const timer=window.setTimeout(()=>setFrame(k+1),300)
    return ()=>window.clearTimeout(timer)
  },[playing,k])
  function seek(i:number){
    play(false)
    setFrame(i)
  }
  function toggle(){
    if(k===last)setFrame(0)
    play(!playing)
  }
  return {k,seek,playing,toggle}
}
type Player=ReturnType<typeof useProfilePlayer>
const events:[number,string][]=[
  [f9-1,'До F9'],[f9,'F9'],[firstDraw,'Первый показ'],[peaks[0],'Пик CPU Greedy'],
  [peaks[1],'Пик GPU Merge'],[drained,'Очередь пуста'],[complete,'Сетки готовы']
]
const x=(i:number)=>100*i/last
const axisNumber=new Intl.NumberFormat('ru-RU',{notation:'compact',maximumFractionDigits:6})

function ProfileGraph({metric,k,seek}:{metric:Metric,k:number,seek:Player['seek']}){
  const {series,max,ticks}=useMemo(()=>plotData(metric),[metric])
  const [hover,preview]=useState<number|null>(null)
  const y=(v:number)=>100-100*v/max
  function nearest(ev:React.PointerEvent<HTMLDivElement>|React.MouseEvent<HTMLDivElement>){
    const box=ev.currentTarget.getBoundingClientRect()
    return Math.max(0,Math.min(last,Math.round((ev.clientX-box.left)*last/box.width)))
  }
  return <div className="pfChart">
    <div className="pfPlot" role="img" aria-label={fields[metric][0]+'. CPU Greedy и GPU Merge по кадрам относительно F9'}
      onPointerMove={ev=>{if(ev.pointerType==='mouse')preview(nearest(ev))}} onPointerLeave={()=>preview(null)}
      onClick={ev=>{seek(nearest(ev));preview(null)}}>
      {ticks.map(v=><div className="pfGridLine" key={v} style={{top:y(v)+'%'}}>
        <span>{axisNumber.format(v)}</span>
      </div>)}
      {[0,15,f9,45,60,75,90,105,last].map(i=><span key={i} style={{left:x(i)+'%'}}
        className={'pfTick'+(i%30!==0&&i!==last?' pfMinor':'')}>{offset(i)}</span>)}
      <div className="pfSwitch" style={{left:x(f9)+'%'}}><b>F9</b></div>
      <div className="pfCursor" style={{left:x(k)+'%'}}/>
      {series.map((values,m)=>{
        const selected=values[k]
        const d=values.map((v,i)=>v===null?'':(values[i-1]==null?'M':'L')+x(i)+' '+y(v)).join(' ')
        return <div key={m} className={'pfMode'+m}>
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            <path d={d} stroke="currentColor" strokeDasharray={m?'6 4':undefined}
              strokeWidth="2.5" vectorEffect="non-scaling-stroke" fill="none" strokeLinejoin="round"/>
          </svg>
          {values.map((v,i)=>v!==null&&values[i-1]==null&&values[i+1]==null&&
            <i key={i} className="pfPoint" style={{left:x(i)+'%',top:y(v)+'%'}}/>)}
          {selected!==null&&<i className={'pfPoint pfSelected pfMode'+m} style={{left:x(k)+'%',top:y(selected)+'%'}}/>}
        </div>
      })}
      {hover!==null&&<div className="pfHover" style={{left:x(hover)+'%'}} aria-hidden="true">
        <div style={hover>last/2?{right:10}:{left:10}}>
          Кадр {offset(hover)} от F9
          {modes.map((name,m)=><span key={name}>{name} <b>{formatValue(metric,captures[m][hover][metric])}</b></span>)}
        </div>
      </div>}
    </div>
  </div>
}

function ChunkProgress({k,inspect}:{k:number,inspect:(key:Metric)=>void}){
  const [title,body]=moment(k)
  const rows=captures.map(run=>run[k])
  const progress=batches.map(run=>run[k])
  const peak=peaks.includes(k)
  return <div className="pfProgress">
    <div className="pfMoment"><b>Кадр {offset(k)}</b><h3>{title}</h3></div>
    <p>{body}</p>
    <button className="textlink" onClick={()=>inspect(peak?'frame_ms':'main_chunks')}>
      {peak?'Посмотреть время этапов CPU':'Разобрать счётчики чанков'}<ChevronDown size={16}/>
    </button>
    <div className="pfCounts">
      <small>1 клетка = 1 чанк</small>
      {modes.map((name,m)=><strong key={name} className={'pfMode'+m}>{name}</strong>)}
      <small>Порядок условный</small>
      {progress.map(({pending,ready},m)=><div className="pfTiles" aria-hidden="true" key={m}>
        {range(rows[m].resident_chunks).map(i=><i key={i} className={i<ready?'pfReady':i<ready+pending?'pfPending':'pfWaiting'}/>)}
      </div>)}
      <span><i className="pfWaiting"/>Ждут задания</span>{progress.map((r,m)=><b key={m}>{r.waiting}</b>)}
      <span><i className="pfPending"/>В работе</span>{progress.map((r,m)=><b key={m}>{r.pending}</b>)}
      <span><i className="pfReady"/>Сетка готова</span>{progress.map((r,m)=><b key={m}>{r.ready}</b>)}
      <span className="pfDrawn">В кадре</span>{rows.map((r,m)=><b className="pfDrawn" key={m}>{r.main_chunks} из {r.resident_chunks}</b>)}
    </div>
  </div>
}

function Timeline({k,playing,toggle,seek}:Player){
  return <>
    <div className="pfControls">
      <button className="primary" onClick={toggle}>{playing?<Pause size={15}/>:<Play size={15}/>}{playing?'Пауза':k===last?'Повтор':'Пуск'}</button>
      <button className="secondary" aria-label="Предыдущий кадр" disabled={k===0} onClick={()=>seek(k-1)}><ChevronLeft size={17}/></button>
      <input type="range" min={-f9} max={last-f9} value={k-f9} aria-label="Кадр от F9" onChange={ev=>seek(+ev.target.value+f9)}/>
      <button className="secondary" aria-label="Следующий кадр" disabled={k===last} onClick={()=>seek(k+1)}><ChevronRight size={17}/></button>
      <b>Кадр {offset(k)}</b>
    </div>
    <div className="pfEvents" role="group" aria-label="События подгрузки">
      {events.map(([i,name])=><button key={i} onClick={()=>seek(i)} aria-pressed={i===k}>{name} <b>{offset(i)}</b></button>)}
    </div>
  </>
}

function Inspector({k,metric,select,seek,group,pick}:{
  k:number,metric:Metric,select:(key:Metric)=>void,seek:Player['seek'],group:number,pick:(i:number)=>void
}){
  const {keys,hint}=groups[group]
  const rows=captures.map(run=>run[k])
  return <section className="card panel profiler pfInspector" id="profile-inspector" tabIndex={-1}>
    <div className="split">
      <h2><TableProperties/>Разбор кадра {offset(k)}</h2>
      <div className="pfStep">
        <button className="secondary" disabled={!k} onClick={()=>seek(k-1)}><ChevronLeft size={16}/>Кадр назад</button>
        <button className="secondary" disabled={k===last} onClick={()=>seek(k+1)}>Кадр вперёд<ChevronRight size={16}/></button>
      </div>
    </div>
    <div className="pfGroups" role="group" aria-label="Группа показателей">
      {groups.map(({name},i)=><button key={name} aria-pressed={i===group} onClick={()=>pick(i)}>{name}</button>)}
    </div>
    <p>{hint}</p>
    <small>Нажми на строку, чтобы увидеть график. Прочерк означает, что замера нет.</small>
    <div className="pfTable">
      <div className="pfRow pfHeading">
        <span>Показатель</span>
        {modes.map((name,m)=><span className={'pfMode'+m} key={m}>{name}<small>№ {rows[m].frame}</small></span>)}
        <span>Что измеряет</span>
      </div>
      {keys.map(key=><button key={key} className="pfRow" aria-pressed={key===metric} onClick={()=>select(key)}
        title={'Показать на графике · '+fields[key][0]}>
        <span><ChartNoAxesCombined size={16}/><span>{fields[key][0]}<code>{key}</code></span></span>
        {rows.map((row,m)=><b key={m} className={'pfMode'+m}>
          <small>{modes[m]}</small>{formatValue(key,row[key])}
        </b>)}
        <span>{fields[key][1]}</span>
      </button>)}
    </div>
    <div className="pfSources">
      <span>Исходные записи · строка {k+2}</span>
      {['cpu','gpu'].map(mode=><SourceLink key={mode} file={'analysis/sample-'+mode+'.csv'} lines={String(k+2)}/>)}
    </div>
    <details>
      <summary>Как повторить замер и запустить тесты</summary>
      <p>Запусти Release рядом с Data и Shaders. F11 показывает панель. Нажми F10, затем включи подгрузку по F9 и закончи запись повторным нажатием F10. Файл CSV появится в %LOCALAPPDATA%\MGPU-Voxels\Profiles или в MGPU_PROFILE_DIR. Для анализа открой <a className="textlink" href={repo+'/blob/'+sha+'/MGPU-Voxels/analysis/Profiler.ipynb'} target="_blank" rel="noreferrer">Profiler.ipynb</a>.</p>
      <p>Для отдельного бенчмарка запусти из каталога сборки один из вариантов. После каждого запуска перенеси voxel-benchmark.csv, чтобы следующий прогон его не заменил.</p>
      <ConsoleBlock code={['',' --gpu',' --culling',' --gpu --culling']
        .map(flags=>'MGPU-Voxels.exe --benchmark-large'+flags).join('\n')}/>
      <SourceLink file="tests/CompareMeshing.ps1" lines="1-L12" label="Скрипт сравнения режимов"/>
    </details>
  </section>
}

export function Profile({player}:{player:Player}){
  const [metric,setMetric]=useState<Metric>('frame_ms')
  const [group,pick]=useState(0)
  const control=useRef<HTMLSelectElement>(null)
  const {k,seek}=player
  const groupOf=(key:Metric)=>groups.findIndex(g=>g.keys.some(field=>field===key))
  const hasGaps=useMemo(()=>captures.some(run=>run.some(row=>row[metric]===null)),[metric])
  function inspect(key:Metric){
    seek(k)
    pick(groupOf(key))
    const section=document.getElementById('profile-inspector')
    section?.focus({preventScroll:true})
    section?.scrollIntoView({block:'start'})
  }
  function showMetric(key:Metric){
    seek(k)
    setMetric(key)
    control.current?.focus({preventScroll:true})
    control.current?.scrollIntoView({block:'start'})
  }
  return <>
    <section className="card panel profiler">
      <div className="split">
        <h2><Activity/>Профиль подгрузки</h2>
        <label className="pfSelect">На графике
          <select ref={control} aria-label="Метрика" value={metric} onChange={ev=>{
            const key=ev.target.value as Metric
            setMetric(key)
            pick(groupOf(key))
          }}>
            {groups.map(group=><optgroup key={group.name} label={group.name}>
              {group.keys.map(key=><option key={key} value={key}>{fields[key][0]}{unit(key)&&', '+unit(key)}</option>)}
            </optgroup>)}
          </select>
        </label>
      </div>
      <div className="pfLayout">
        <div className="pfMain">
          <p className="pfDefinition"><code>{metric}</code> {fields[metric][1]}{hasGaps&&' Прочерк и пропуск на графике означают, что в этом кадре замера нет.'}</p>
          <div className="pfLegend">
            {modes.map((name,m)=><div key={name} className={'pfMode'+m}>
              <div><b>{name}</b><strong>{formatValue(metric,captures[m][k][metric])}</strong></div>
              <small>{m?'Видеокарта строит сетку из блоков и объединяет грани по строкам.':'Процессор объединяет соседние грани и передаёт видеокарте готовую сетку.'}</small>
            </div>)}
          </div>
          <ProfileGraph k={k} seek={seek} metric={metric}/>
          <Timeline {...player}/>
        </div>
        <ChunkProgress k={k} inspect={inspect}/>
      </div>
      <p className="pfNote">Две записи 1920 × 1080. Ноль на шкале — нажатие F9. Выбери точку или нажми «Пуск» для замедленного просмотра. Для оценки скорости на своём компьютере повтори одинаковый сценарий несколько раз.</p>
    </section>
    <Inspector k={k} metric={metric} select={showMetric} seek={seek} group={group} pick={pick}/>
  </>
}
